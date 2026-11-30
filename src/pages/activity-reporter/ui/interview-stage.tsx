import type { ReactNode } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { KID_BUDDY_NAME, KidBuddyButton, KidHintButton, KidMicButton, KidTag, kidAsset, kidColor, useKidScale } from '@/shared/ui';

import { finishScript, hintScript, interviewScript, noteScript, oneLine, reporterArt } from '../model/script';
import { canAskMore, type ReporterState } from '../model/steps';
import { BuddyCard, BuddyCardLayer, BuddyChoiceCard } from './buddy-card';
import { NoteOverlay } from './note-overlay';
import { CroppedArt, DimOverlay, PhotoBackdrop, ReporterChoiceButton, ReporterShell, hardShadow, kidText, reporterColor } from './reporter-parts';

/**
 * 인터뷰 화면. 배치는 하나이고 단계(state.phase · turn · overlay)에 따라 말풍선과 아래 버튼만 바뀐다.
 * 피그마 독서 후 07 1193:3100 · 08 1193:3176 · 09 1193:3217 · 10 1193:3577 · 11 1193:3621,
 * 덮개는 독서 후 16 1193:3260 · 독서 후 17 1193:3322 · 취재 노트 1193:3360.
 */

const asset = (name: string) => kidAsset(`activity-reporter/${name}.svg`);

type TailSide = 'left' | 'right' | 'down';

/**
 * 말풍선 꼬리. 내려받은 SVG는 선 두께만큼 바깥으로 넉넉한 크기라 그 여유(tip · open · side)를 빼고 놓는다.
 * 시안 좌표는 말풍선 바깥 테두리 기준이라 테두리 두께(line)도 뺀다.
 */
function Tail({ name, side, offset, reach, line, w, h, tip, cross }: { name: string; side: TailSide; offset: number; reach: number; line: number; w: number; h: number; tip: number; cross: number }) {
  const { k } = useKidScale();
  const size = { width: k(w), height: k(h) };
  const out = -k(reach + tip) - line;
  const along = k(offset - cross) - line;
  const place = side === 'left' ? { left: out, top: along } : side === 'right' ? { right: out, top: along } : { bottom: out, left: along };
  return <Image source={{ uri: asset(name) }} style={[{ position: 'absolute' }, size, place]} />;
}

function Bubble({
  width,
  background = kidColor.white,
  lineColor,
  lineWidth,
  radius = 48,
  paddingX = 60,
  shadow = true,
  faded = false,
  alignEnd = false,
  tail,
  children,
}: {
  width?: number;
  background?: string;
  lineColor: string;
  lineWidth: number;
  radius?: number;
  paddingX?: number;
  shadow?: boolean;
  faded?: boolean;
  alignEnd?: boolean;
  tail: (line: number) => ReactNode;
  children: ReactNode;
}) {
  const { k, border } = useKidScale();
  const line = border(lineWidth);
  return (
    <View
      style={[
        {
          alignSelf: width ? (alignEnd ? 'flex-end' : 'flex-start') : 'stretch',
          width: width ? k(width) : undefined,
          maxWidth: '100%',
          backgroundColor: background,
          borderColor: lineColor,
          borderWidth: line,
          borderRadius: k(radius),
          paddingHorizontal: k(paddingX) - line,
          paddingVertical: k(32) - line,
        },
        shadow ? hardShadow(k) : null,
        faded ? styles.faded : null,
      ]}
    >
      {children}
      {tail(line)}
    </View>
  );
}

/** 두두가 하는 말(인사 · 답). 답은 연초록 테두리, 인사는 진초록 테두리다. */
function GuestBubble({ text, lineColor, faded = false }: { text: string; lineColor: string; faded?: boolean }) {
  const { k } = useKidScale();
  return (
    <Bubble
      lineColor={lineColor}
      lineWidth={6}
      shadow={!faded}
      faded={faded}
      tail={(line) => <Tail name="tail-left-green" side="left" offset={60} reach={34} line={line} w={44.94} h={72.57} tip={3} cross={2.29} />}
    >
      <Text style={kidText(k, 26, '700', reporterColor.green600)}>{interviewScript.interviewee}</Text>
      <Text style={kidText(k, 44, '800')}>{text}</Text>
    </Bubble>
  );
}

function Bubbles({ state }: { state: ReporterState }) {
  const { k } = useKidScale();
  const turn = interviewScript.turns[state.turn];
  const previous = state.turn > 0 ? interviewScript.turns[state.turn - 1] : null;

  if (state.phase === 'greet' || !turn) return <GuestBubble text={interviewScript.greeting} lineColor={reporterColor.green600} />;

  if (state.phase === 'listening') {
    return (
      <>
        {previous?.answer ? (
          // 둘째 질문부터는 앞의 답을 흐리게 남겨 둔다(독서 후 10).
          <GuestBubble text={previous.answer} lineColor={reporterColor.green300} faded />
        ) : (
          <Bubble
            width={560}
            lineColor={reporterColor.green300}
            lineWidth={3}
            shadow={false}
            tail={(line) => <Tail name="tail-left-mint" side="left" offset={30} reach={37} line={line} w={42.47} h={70.29} tip={1.5} cross={1.14} />}
          >
            <Text style={kidText(k, 44, '800')}>{interviewScript.listeningLine}</Text>
          </Bubble>
        )}
        <Bubble
          background={kidColor.purple100}
          lineColor={kidColor.purple500}
          lineWidth={6}
          tail={(line) => <Tail name="tail-down-purple" side="down" offset={296} reach={34} line={line} w={72.57} h={44.94} tip={3} cross={2.29} />}
        >
          <Text style={kidText(k, 26, '700', kidColor.purple500)}>{interviewScript.questionLabel}</Text>
          <Text style={kidText(k, 44, '800')}>{turn.question}</Text>
        </Bubble>
      </>
    );
  }

  return (
    <>
      <Bubble
        width={780}
        alignEnd
        background={kidColor.purple100}
        lineColor={kidColor.purple500}
        lineWidth={3}
        radius={40}
        paddingX={30}
        shadow={false}
        tail={(line) => <Tail name="tail-right-purple" side="right" offset={22} reach={33.44} line={line} w={42.47} h={70.29} tip={1.5} cross={1.14} />}
      >
        <Text style={kidText(k, 28, '700', kidColor.neutral800)}>{oneLine(turn.question)}</Text>
      </Bubble>
      {turn.answer ? <GuestBubble text={turn.answer} lineColor={reporterColor.green300} /> : null}
    </>
  );
}

/** 왼쪽 인터뷰 화면 칸(476×514). 이야기 삽화에서 인물만 잘라 보여 준다. */
function GuestScreen() {
  const { k, border } = useKidScale();
  const tag = {
    borderRadius: 999,
    borderWidth: border(3),
    borderColor: kidColor.white,
    backgroundColor: reporterColor.green600,
    paddingHorizontal: k(24) - border(3),
    paddingVertical: k(8) - border(3),
  };
  return (
    <View style={{ width: k(476), height: k(514) }}>
      <View style={[styles.screen, { borderWidth: border(3), borderRadius: k(41.14) }]}>
        <CroppedArt uri={kidAsset(reporterArt.storyScene)} width={476} height={514} radius={0} crop={interviewScript.screenCrop} label={interviewScript.interviewee} />
      </View>
      <View style={[styles.row, tag, { position: 'absolute', left: k(24), top: k(24), gap: k(8) }]}>
        <View style={{ width: k(12), height: k(12), borderRadius: k(6), backgroundColor: kidColor.white }} />
        <Text style={kidText(k, 24, '800', kidColor.white)}>{interviewScript.liveTag}</Text>
      </View>
      <View style={[styles.nameSlot, { bottom: -k(35) }]} pointerEvents="none">
        <View style={tag}>
          <Text style={kidText(k, 32, '800', kidColor.white)}>{interviewScript.interviewee}</Text>
        </View>
      </View>
    </View>
  );
}

export function InterviewStage({
  state,
  onMic,
  onAskMore,
  onOpenHint,
  onOpenNote,
  onCloseOverlay,
  onWriteArticle,
  onFinish,
  onHome,
  onPause,
}: {
  state: ReporterState;
  onMic: () => void;
  onAskMore: () => void;
  onOpenHint: () => void;
  onOpenNote: () => void;
  onCloseOverlay: () => void;
  onWriteArticle: () => void;
  onFinish: () => void;
  onHome: () => void;
  onPause: () => void;
}) {
  const { k } = useKidScale();
  const turn = interviewScript.turns[state.turn];
  const listening = state.phase === 'listening';
  // 앞의 답이 남아 있으면 자리가 좁아 마이크를 작게 쓴다(독서 후 10의 122.4).
  const compactMic = listening && state.turn > 0;
  const noteAdded = state.phase === 'answer' && Boolean(turn?.highlightNote);
  const centerBottom = listening ? (compactMic ? 60 : 107) : 90;

  const overlay =
    state.overlay === 'hint' ? (
      <DimOverlay onClose={onCloseOverlay} closeLabel="힌트 닫기">
        <BuddyCardLayer top={336}>
          <BuddyCard eyebrow={hintScript.eyebrow} text={hintScript.text}>
            {hintScript.hints.map((hint) => (
              <KidHintButton key={hint} label={hint} onPress={onCloseOverlay} />
            ))}
          </BuddyCard>
        </BuddyCardLayer>
      </DimOverlay>
    ) : state.overlay === 'note' ? (
      <NoteOverlay count={state.notes} onMore={onCloseOverlay} onWrite={onWriteArticle} />
    ) : state.overlay === 'finish' ? (
      <DimOverlay>
        <BuddyChoiceCard script={finishScript} onPrimary={onFinish} onSecondary={onCloseOverlay} />
      </DimOverlay>
    ) : null;

  return (
    <ReporterShell
      label={`${interviewScript.interviewee} ${interviewScript.liveTag}`}
      background={kidColor.neutral900}
      backdrop={<PhotoBackdrop uri={kidAsset(reporterArt.roomBackdrop)} blur={10} />}
      overlay={overlay}
      onHome={onHome}
      onPause={onPause}
    >
      <View style={[styles.stage, { paddingTop: k(210), paddingLeft: k(90), paddingRight: k(130), gap: k(64) }]} pointerEvents="box-none">
        <GuestScreen />
        <View style={[styles.talk, { gap: k(20) }]}>
          <Bubbles state={state} />
        </View>
      </View>

      {noteAdded ? (
        // 답 말풍선에서 취재 노트로 이어지는 점선(독서 후 11).
        <Image source={{ uri: asset('note-path') }} style={{ position: 'absolute', left: k(200), bottom: k(200), width: k(460), height: k(300) }} />
      ) : null}

      <View style={{ position: 'absolute', left: k(90), bottom: k(90) }}>
        <ReporterChoiceButton
          label={interviewScript.noteButton}
          accessibilityLabel={`${interviewScript.noteButton} ${state.notes}${noteScript.countSuffix}`}
          icon="activity-reporter/icon-note"
          tone="white"
          emphasized={noteAdded}
          onPress={onOpenNote}
        />
        {state.notes > 0 ? (
          <View style={[styles.badge, { right: -k(14), top: -k(16), width: k(48), height: k(48), borderRadius: k(24) }]} pointerEvents="none">
            <Text style={kidText(k, 25.6, '800', kidColor.white)}>{state.notes}</Text>
          </View>
        ) : null}
      </View>

      <View style={[styles.centerSlot, { bottom: k(centerBottom), gap: k(24) }]} pointerEvents="box-none">
        {state.phase === 'answer' ? (
          canAskMore(state) ? (
            <ReporterChoiceButton label={interviewScript.askMore} icon={interviewScript.askMoreIcon} tone="purple" onPress={onAskMore} />
          ) : null
        ) : (
          <>
            <KidMicButton listening={listening} size={compactMic ? 122.4 : 144} onPress={onMic} label={listening ? '다 물어봤어요' : interviewScript.micGuide} />
            {listening ? null : <Text style={kidText(k, 26, '700', kidColor.white)}>{interviewScript.micGuide}</Text>}
          </>
        )}
      </View>

      <View style={[styles.buddySlot, { right: k(90), bottom: k(90), width: k(168), height: k(198) }]}>
        <KidBuddyButton label={`${KID_BUDDY_NAME}. ${interviewScript.helpTag}`} onPress={onOpenHint} />
        <View style={styles.helpTag} pointerEvents="none">
          <KidTag label={interviewScript.helpTag} />
        </View>
      </View>
    </ReporterShell>
  );
}

const styles = StyleSheet.create({
  stage: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'flex-start' },
  talk: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  faded: { opacity: 0.45 },
  screen: { flex: 1, overflow: 'hidden', borderColor: kidColor.white, backgroundColor: kidColor.white },
  nameSlot: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  badge: { position: 'absolute', alignItems: 'center', justifyContent: 'center', backgroundColor: reporterColor.pink500 },
  centerSlot: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  buddySlot: { position: 'absolute', alignItems: 'center' },
  helpTag: { position: 'absolute', bottom: 0 },
});
