import {
  KID_BUDDY_NAME,
  KidBuddyButton,
  KidCircleButton,
  KidIcon,
  KidProgressBar,
  KidScope,
  KidTopBar,
  Modal,
  ModalBody,
  kidAsset,
  kidColor,
  focusBackdropStyle,
  modalBackdropStyle,
  useKidScale,
} from '@/shared/ui';
import { narrationSpeedGlyph, narrationSpeedLabel } from '@/features/narrate-story';
import { useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import type { OneStoryRuntime } from '../model';
import type { UseDialogue } from '../model/use-dialogue';
import { sceneSpeakerStyle } from '../lib/scene-speaker-style';
import { scaledText, textScaleFactor, textScaleLabel, useReaderTextScale, type ReaderTextScaleKey } from '../lib/reader-text-scale';
import { splitQuestionOutcomesAtClip, timelineClipAt, timelineFraction, type TimelineClip } from '../lib/story-timeline';

/**
 * 아이 플레이어 화면 틀(피그마 1285:1347 진행중 · 1285:1348 홈버튼 누를 경우).
 * - 상단 바: 왼쪽 햄버거(세 줄), 가운데 진행 바, 오른쪽 일시정지. 화면 x90 · y90(1920 기준)에 둔다.
 * - 햄버거를 누르면 낭독을 멈추고 메뉴를 편다. 햄버거 자리가 닫기(회색 X)로 바뀌고 그 둘레에
 *   속도 · 글씨 크기 · 목록(챕터)이 부채꼴로 놓인다.
 *   속도는 토끼·거북이를 오가고, 크기는 보통 → 크게 → 아주 크게를 돈다. 둘은 메뉴를 열어 둔 채 바로 바뀐다.
 *   목록은 책 상세의 챕터 탭으로 이동한다.
 *   진행 바는 숨기고 오른쪽은 홈으로 바뀐다. 홈은 진행을 저장하는 나가기 확인창을 연다.
 * - 메뉴가 열린 동안 배경은 neutral900 25%로 어둡게 덮는다(피그마 삽화 딤 1184:3867).
 * - 오른쪽 일시정지 버튼은 메뉴를 열지 않고 낭독만 멈춘다.
 * - 아래 자막 카드와 큐돌이 버튼. 큐돌이를 누르면 대화를 연다.
 * 치수는 shared/ui/kid 의 useKidScale이 화면에 맞게 줄인다. 아이콘은 public/kid/*.svg 를 그대로 쓴다.
 */

/**
 * 이야기 전체 진행률(0~1). 전체 대사 길이를 막대 전체로 두고 지금 대사 자리 + 대사 안 진행률로 그린다
 * (lib/story-timeline). 대사가 바뀔 때마다 0으로 돌아가는 대사별 진행률을 그대로 쓰지 않는다.
 */
function storyProgress(runtime: OneStoryRuntime) {
  const { storyTimeline, storyPackage, runtimeState, narrationState } = runtime;
  return timelineFraction(storyTimeline, storyPackage.manifest, runtimeState, {
    captionClipId: narrationState.captionRequestId,
    clipProgress: narrationState.progress,
  });
}

/** 막대를 끌어 놓은 자리. 기록이 사라지는 이동이면 확인을 받는 동안 들고 있는다. */
type SeekTarget = { clip: TimelineClip; discardedCount: number };

/** 장면 목록 아이콘 - 시안처럼 흰 줄 세 개를 겹쳐 그린다(줄 하나가 내려받은 자산이다). */
function MenuLines() {
  const { k } = useKidScale();
  return (
    <View style={{ gap: k(7.54), transform: [{ translateX: k(-0.22) }, { translateY: k(0.67) }] }}>
      {[0, 1, 2].map((line) => (
        <Image key={line} source={{ uri: kidAsset('menu-line.svg') }} style={{ width: k(36.83), height: k(4), borderRadius: k(2) }} resizeMode="stretch" />
      ))}
    </View>
  );
}

/**
 * 이야기 중 화면 틀 전체. 메뉴 열림은 OneStoryPage가 갖는다(menuOpen).
 * inert면 상단 바만 그리고 누를 수 없다(대화창이 위를 덮는 동안 배경으로 남는다).
 */
export function PlayerChrome({
  runtime,
  menuOpen,
  onMenuOpenChange,
  onOpenChapters,
  textScaleKey,
  onCycleTextScale,
  inert = false,
}: {
  runtime: OneStoryRuntime;
  menuOpen: boolean;
  onMenuOpenChange: (open: boolean) => void;
  onOpenChapters: () => void;
  textScaleKey: ReaderTextScaleKey;
  onCycleTextScale: () => void;
  inert?: boolean;
}) {
  const { k } = useKidScale();
  const { narrationState, sceneEndActive, sceneEndAutoAdvancing, toggleNarration, showPlaybackControls } = runtime;
  const paused = sceneEndActive ? !sceneEndAutoAdvancing : narrationState.isPaused;
  const progressLabel = `${Math.min(runtime.displayedSceneIndex + 1, runtime.totalScenes)} / ${runtime.totalScenes} 장면`;
  const [seekTarget, setSeekTarget] = useState<SeekTarget | null>(null);
  const [seekConfirmOpen, setSeekConfirmOpen] = useState(false);
  const seekTo = (clip: TimelineClip) => {
    onMenuOpenChange(false);
    void runtime.seekToClip(clip);
  };
  // 막대를 끌어 놓으면 그 자리의 대사 처음부터 읽는다. 그 뒤에서 한 질문 기록이 사라지거나 지금 질문 중이면
  // 장면 고르기와 똑같이 먼저 묻는다(아이가 실수로 끌어 리포트 내용을 날리지 않게).
  const requestSeek = (fraction: number) => {
    const clip = timelineClipAt(runtime.storyTimeline, fraction);
    if (!clip) return;
    const { discarded } = splitQuestionOutcomesAtClip(
      runtime.questionOutcomes,
      runtime.storyPackage.manifest,
      runtime.storyTimeline,
      clip,
    );
    const midInteraction = runtime.runtimeState.status !== 'playing-fixed' && runtime.runtimeState.status !== 'complete';
    if (discarded.length === 0 && !midInteraction) {
      seekTo(clip);
      return;
    }
    setSeekTarget({ clip, discardedCount: discarded.length });
    setSeekConfirmOpen(true);
  };
  const canSeek = !inert && runtime.runtimeState.status !== 'idle' && runtime.storyTimeline.total > 0;
  // 확인을 받는 동안에는 막대를 놓은 자리에 세워 둔다. 취소하면 지금 자리로 돌아온다.
  const shownProgress =
    seekConfirmOpen && seekTarget ? seekTarget.clip.start / runtime.storyTimeline.total : storyProgress(runtime);
  const progress = <KidProgressBar progress={shownProgress} label={progressLabel} onSeek={canSeek ? requestSeek : undefined} seekHandle="dragging" />;

  if (inert) {
    return (
      <KidScope style={chrome.layer} pointerEvents="none" aria-hidden>
        <KidTopBar
          left={
            <KidCircleButton label="메뉴" onPress={noop}>
              <MenuLines />
            </KidCircleButton>
          }
          center={progress}
          right={showPlaybackControls ? <KidCircleButton icon="pause" label="일시정지" onPress={noop} /> : undefined}
        />
      </KidScope>
    );
  }

  const openMenu = () => {
    if (!paused) void toggleNarration();
    onMenuOpenChange(true);
  };
  // 닫기 · 메뉴 바깥은 이야기를 잇는다. 메뉴가 닫힌 일시정지 상태에서는 재생도 같은 동작이다.
  const resume = () => {
    onMenuOpenChange(false);
    if (paused) void toggleNarration();
  };
  // 메뉴에서 고른 일은 메뉴를 닫고 한다. 다음 장면·처음부터는 스스로 재생을 다시 시작한다.
  const run = (action: () => void) => () => {
    onMenuOpenChange(false);
    action();
  };
  const showPausedOverlay = paused && !menuOpen && showPlaybackControls;
  const bigPlay = k(144);

  return (
    <KidScope style={chrome.layer} pointerEvents="box-none">
      {(menuOpen || showPausedOverlay) && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={menuOpen ? '메뉴 닫기' : '이어 듣기'}
          style={[chrome.backdrop, chrome.dim]}
          onPress={resume}
        />
      )}
      {showPausedOverlay && (
        <View style={chrome.centerLayer} pointerEvents="box-none">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="이어 듣기"
            onPress={resume}
            style={({ pressed }) => [
              chrome.bigPlay,
              { width: bigPlay, height: bigPlay, borderRadius: bigPlay / 2, borderWidth: Math.max(1.5, k(3)) },
              pressed && chrome.pressed,
            ]}
          >
            <KidIcon name="play" size={k(64)} />
          </Pressable>
        </View>
      )}

      <KidTopBar
        style={chrome.topBar}
        left={
          menuOpen ? (
            <KidCircleButton icon="close" label="메뉴 닫기" tone="neutral" raised expanded onPress={resume} />
          ) : (
            <KidCircleButton label="메뉴 열기" expanded={false} onPress={openMenu}>
              <MenuLines />
            </KidCircleButton>
          )
        }
        center={menuOpen ? undefined : progress}
        right={
          menuOpen ? (
            <KidCircleButton icon="home" label="홈으로 이동" raised onPress={run(() => void runtime.openHomeMenu())} />
          ) : showPlaybackControls ? (
            paused ? (
              <KidCircleButton icon="play" label="이어 듣기" onPress={resume} />
            ) : (
              <KidCircleButton icon="pause" label="일시정지" onPress={() => void toggleNarration()} />
            )
          ) : undefined
        }
      />

      {menuOpen && (
        // 닫기 버튼(90, 90)을 중심으로 한 부채꼴 - 시안 좌표 그대로(277.5·90 / 217·220 / 90·264).
        // 지금 고른 값은 버튼 그림이 보여 준다(토끼·거북이 얼굴, 가 글자 크기).
        <>
          <KidCircleButton
            label={`${narrationSpeedLabel(runtime.narrationSpeed)}. 눌러서 속도 바꾸기`}
            raised
            onPress={runtime.toggleNarrationSpeed}
            style={[chrome.fan, { left: k(277.5), top: k(90) }]}
          >
            <Text style={[chrome.fanGlyph, { fontSize: k(44), lineHeight: k(52) }]}>{narrationSpeedGlyph(runtime.narrationSpeed)}</Text>
          </KidCircleButton>
          <KidCircleButton
            label={`글씨 크기 ${textScaleLabel(textScaleKey)}. 눌러서 크기 바꾸기`}
            raised
            onPress={onCycleTextScale}
            style={[chrome.fan, { left: k(217), top: k(220) }]}
          >
            <Text style={[chrome.fanGlyph, chrome.sizeGlyph, { fontSize: k(30 * textScaleFactor(textScaleKey)) }]}>가</Text>
          </KidCircleButton>
          <KidCircleButton label="챕터 목록 보기" raised onPress={run(onOpenChapters)} style={[chrome.fan, { left: k(90), top: k(264) }]}>
            <MenuLines />
          </KidCircleButton>
        </>
      )}
      <Modal
        visible={seekConfirmOpen}
        eyebrow="자리 옮기기"
        title="여기부터 다시 들을까요?"
        positiveAction={{
          label: '여기부터 듣기',
          onPress: () => {
            setSeekConfirmOpen(false);
            if (seekTarget) seekTo(seekTarget.clip);
          },
        }}
        negativeAction={{ label: '그냥 계속 듣기', onPress: () => setSeekConfirmOpen(false) }}
        accessibilityLabel="자리 옮기기 확인"
      >
        <ModalBody>
          {seekTarget && seekTarget.discardedCount > 0
            ? `옮긴 자리 뒤에서 한 질문 ${seekTarget.discardedCount}개의 기록은 사라지고, 다시 들으면서 새로 쌓여요.`
            : '지금 하던 질문은 저장되지 않고 사라져요.'}
        </ModalBody>
      </Modal>
    </KidScope>
  );
}

const noop = () => undefined;


/** 낱말 단위로 자른 지금 줄 - 읽은 낱말 · 지금 낱말 · 아직 안 읽은 낱말. */
function splitByProgress(text: string, cueProgress: number) {
  const words = text.split(/(\s+)/).filter((part) => part.length > 0);
  const wordCount = words.filter((part) => !/^\s+$/.test(part)).length;
  if (wordCount === 0) return { read: text, current: '', rest: '' };
  const currentWord = Math.min(wordCount - 1, Math.floor(cueProgress * wordCount));
  let seen = -1;
  let read = '';
  let current = '';
  let rest = '';
  for (const part of words) {
    const isSpace = /^\s+$/.test(part);
    if (!isSpace) seen += 1;
    if (seen < currentWord || (isSpace && seen === currentWord && current === '')) read += part;
    else if (seen === currentWord && !isSpace) current = part;
    else rest += part;
  }
  return { read, current, rest };
}

/**
 * 아래 자막 바(1480×144, 아이보리 85%)와 큐돌이 버튼(168).
 * 자막 바를 누르면 지금 문장을 다시 듣는다(시안에 다시 듣기 버튼이 따로 없어 카드 전체가 그 일을 맡는다).
 * 등장인물이 말할 때는 「스토리 낭독자 구분」 시안(피그마 2365:6578)대로 바를 바꾼다.
 * - 바 테두리를 그 인물 색으로 칠하고, 바 위 왼쪽에 이름표(높이 52, 좌우 26)를 띄운다.
 * - 얼굴 그림이 있는 인물은 바 왼쪽 196 칸에 얼굴을 넣는다.
 * - 해설·큐돌이가 말할 때는 흰 바 그대로다. 큐돌이 버튼 그림은 화자와 상관없이 늘 큐돌이다.
 */
export function PlayerCaption({ runtime, dialogue }: { runtime: OneStoryRuntime; dialogue: UseDialogue }) {
  const textScale = useReaderTextScale();
  const { k, border } = useKidScale();
  const { isPlaybackDockState, inviteBeckonActive, currentClip, isBranchPlaybackState, sceneEndActive, captionVisible, subtitleWindow, replayCurrent } = runtime;
  const captionSpeaker = isBranchPlaybackState ? runtime.branchCaptionSpeaker : runtime.captionSpeaker;
  const speaker = sceneSpeakerStyle(
    isBranchPlaybackState ? captionSpeaker?.id : (captionSpeaker?.id ?? currentClip?.speakerId),
    captionSpeaker?.displayName,
    runtime.scene?.id,
  );

  if (!isPlaybackDockState || !(currentClip || isBranchPlaybackState) || sceneEndActive) return null;

  const { read, current, rest } = splitByProgress(subtitleWindow.text, subtitleWindow.cueProgress);
  const lineStyle = { fontSize: k(45), lineHeight: k(58) };
  // 큐돌이 버튼 빛(피그마 「수정화면 3」 2413:2691, 「3-1」 2580:2839).
  // 질문 초대 직전은 빛 강함 고정, 대사를 읽는 동안은 빛 약함 고정, 읽기가 멈추거나 끝나면 바깥 빛이 숨 쉰다.
  const { narrationState } = runtime;
  const buddyGlow = inviteBeckonActive ? 'strong' : narrationState.isSpeaking && !narrationState.isPaused ? 'soft' : 'breathe';
  const buddy = (
    <KidBuddyButton
      label={`${KID_BUDDY_NAME}에게 말하기`}
      // 질문 초대 직전에 반짝일 때 누르면 질문으로 넘어간다(QA 12-02). 그 밖에는 큐돌이와 대화를 연다.
      onPress={inviteBeckonActive ? runtime.advanceFromInviteBeckon : () => void dialogue.openChat()}
      glow={buddyGlow}
    />
  );

  return (
    <>
      <KidScope
        style={[chrome.captionRow, { left: k(90), right: k(90), bottom: k(113), gap: k(92), minHeight: k(168) }]}
        pointerEvents="box-none"
      >
        {captionVisible ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${speaker ? `${speaker.displayName}의 말. ` : ''}${isBranchPlaybackState ? '선택한 전개 처음부터 다시 듣기' : '현재 문장 다시 듣기'}`}
            onPress={() => void replayCurrent()}
            style={[
              chrome.captionCard,
              {
                minHeight: k(144),
                borderRadius: k(48),
                borderWidth: border(6),
                paddingHorizontal: k(61),
                paddingVertical: k(20),
                boxShadow: `0px ${k(10)}px 0px ${kidColor.hardShadow}`,
              } as never,
              speaker
                ? {
                    borderColor: speaker.color,
                    opacity: 1,
                    flexDirection: 'row',
                    alignItems: 'stretch',
                    paddingLeft: speaker.face ? 0 : k(61),
                    paddingRight: k(60),
                    paddingVertical: 0,
                  }
                : null,
            ]}
          >
            {speaker?.face ? (
              // 얼굴 칸(196)은 인물 바탕색만 깐다. 얼굴 그림은 아래 따로 올린다.
              <View
                style={[
                  chrome.speakerFaceCell,
                  {
                    width: k(196) - border(6),
                    backgroundColor: speaker.tint,
                    borderTopLeftRadius: k(48) - border(6),
                    borderBottomLeftRadius: k(48) - border(6),
                  },
                ]}
              />
            ) : null}
            <Text
              accessibilityLiveRegion="polite"
              numberOfLines={2}
              style={[
                chrome.captionLine,
                lineStyle,
                scaledText(lineStyle, textScale),
                speaker ? { flex: 1, alignSelf: 'center', paddingLeft: speaker.face ? k(40) : 0, paddingVertical: k(20) } : null,
              ]}
            >
              {read}
              {current ? <Text style={chrome.captionCurrent}>{current}</Text> : null}
              {rest ? <Text style={chrome.captionRest}>{rest}</Text> : null}
            </Text>
            {speaker?.face ? (
              // 얼굴. 칸(frame)은 바 바깥 왼쪽 아래 모서리에서 재서 바 위로 튀어나오고, 왼쪽 아래만 바처럼 둥글게 자른다.
              // 얼굴 그림은 바탕이 투명해서 바 위로 나온 부분도 삽화 위에 얼굴만 보인다.
              <View
                pointerEvents="none"
                style={[
                  chrome.speakerFaceFrame,
                  {
                    left: k(speaker.face.frame.left) - border(6),
                    bottom: k(speaker.face.frame.bottom) - border(6),
                    width: k(speaker.face.frame.width),
                    height: k(speaker.face.frame.height),
                    borderBottomLeftRadius: k(speaker.face.frame.bottomLeftRadius),
                  },
                ]}
              >
                <Image
                  source={{ uri: 'kidImage' in speaker.face ? kidAsset(speaker.face.kidImage) : speaker.face.uri }}
                  accessibilityIgnoresInvertColors
                  style={[
                    chrome.speakerFace,
                    speaker.face.image
                      ? {
                          left: k(speaker.face.image.left),
                          bottom: k(speaker.face.image.bottom),
                          width: k(speaker.face.image.width),
                          height: k(speaker.face.image.height),
                          transform: speaker.face.image.flip ? [{ scaleX: -1 }] : undefined,
                        }
                      : { left: 0, bottom: 0, width: k(speaker.face.frame.width), height: k(speaker.face.frame.height) },
                  ]}
                />
              </View>
            ) : null}
            {speaker ? (
              // 이름표. 시안 위치는 바 왼쪽에서 196+32이고, 윗변이 바 윗변보다 26 위라 바 테두리에 반쯤 걸친다. 얼굴이 없으면 바 왼쪽에서 32.
              <View
                pointerEvents="none"
                style={[
                  chrome.speakerTab,
                  {
                    left: (speaker.face ? k(196) : 0) + k(32) - border(6),
                    top: -k(26) - border(6),
                    height: k(52),
                    minWidth: k(108),
                    paddingHorizontal: k(26),
                    borderRadius: k(999),
                    backgroundColor: speaker.color,
                  },
                ]}
              >
                <Text style={[chrome.speakerTabText, { fontSize: k(30), lineHeight: k(36), letterSpacing: -k(0.6) }]}>{speaker.displayName}</Text>
              </View>
            ) : null}
          </Pressable>
        ) : (
          <View style={chrome.captionSpacer} />
        )}
        {inviteBeckonActive ? <View style={{ width: k(168), height: k(168) }} /> : buddy}
      </KidScope>
      {inviteBeckonActive ? (
        // 질문 초대 직전(큐돌이 14, 1333:3693) - 앞 대사가 끝나면 상단 바·자막까지 50%로 어둡게 덮고(2580:2839 개입 02) 빛 강한 큐돌이 버튼만 그 위에 밝게 둔다.
        // 어두운 바탕은 터치를 막지 않아 일시정지·다시 듣기는 그대로 눌린다.
        <KidScope style={chrome.beckonLayer} pointerEvents="box-none">
          <View style={[chrome.focusDim, chrome.beckonDim]} pointerEvents="none" />
          <View style={[chrome.beckonBuddy, { right: k(90), bottom: k(113) }]}>{buddy}</View>
        </KidScope>
      ) : null}
    </>
  );
}

const fill = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;

const chrome = StyleSheet.create({
  layer: { ...fill, zIndex: 30 },
  pressed: { opacity: 0.9, transform: [{ scale: 0.97 }] },
  topBar: { zIndex: 3 },
  fan: { position: 'absolute', zIndex: 3 },
  fanGlyph: { textAlign: 'center' },
  sizeGlyph: { fontWeight: '800', color: kidColor.white },
  backdrop: { ...fill, zIndex: 1 },
  dim: modalBackdropStyle,
  focusDim: focusBackdropStyle,
  centerLayer: { ...fill, zIndex: 2, alignItems: 'center', justifyContent: 'center' },
  bigPlay: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: kidColor.purple500,
    borderColor: kidColor.white,
  },
  captionRow: {
    position: 'absolute',
    zIndex: 20,
    flexDirection: 'row',
    alignItems: 'center',
  },
  captionCard: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: kidColor.ivory,
    borderColor: kidColor.white,
    opacity: 0.85,
  },
  captionSpacer: { flex: 1 },
  speakerFaceCell: { alignSelf: 'stretch' },
  speakerFaceFrame: { position: 'absolute', overflow: 'hidden' },
  speakerFace: { position: 'absolute' },
  speakerTab: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  speakerTabText: { fontWeight: '800', color: kidColor.white, textAlign: 'center' },
  beckonLayer: { ...fill, zIndex: 35 },
  beckonDim: {
    ...fill,
    ...(Platform.OS === 'web'
      ? {
          animationKeyframes: [{ from: { opacity: 0 }, to: { opacity: 1 } }],
          animationDuration: '700ms',
          animationTimingFunction: 'ease-out',
        }
      : {}),
  } as object,
  beckonBuddy: { position: 'absolute' },
  captionLine: { fontWeight: '700', color: kidColor.neutral800 },
  captionCurrent: {
    fontWeight: '800',
    color: kidColor.purple500,
    textDecorationLine: 'underline',
    textDecorationColor: kidColor.purple500,
  } as never,
  captionRest: { color: kidColor.neutral500 },
});
