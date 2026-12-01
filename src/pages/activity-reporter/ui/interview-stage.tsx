import type { ReactNode } from 'react';
import { Image, StyleSheet, Text, TextInput, View } from 'react-native';

import type { WorkshopState } from '@/widgets/activity-workshop';
import {
  KID_BUDDY_NAME,
  KidBuddyButton,
  KidHintButton,
  KidMicButton,
  KidBubbleTail,
  KidTag,
  kidAsset,
  kidColor,
  useBubbleTail,
  useKidScale,
  type BubbleTailSpec,
} from '@/shared/ui';

import { oneLine, reporterArt, type GuestScene } from '../model/script';
import { useReporterScripts } from './reporter-scripts';
import type { PaperInterview, ReporterOverlay } from '../model/steps';
import { BuddyCard, BuddyCardLayer, BuddyChoiceCard } from './buddy-card';
import { NoteOverlay } from './note-overlay';
import { CoverArt, CroppedArt, DimOverlay, PhotoBackdrop, ReporterChoiceButton, ReporterShell, hardShadow, kidText, reporterColor } from './reporter-parts';

/**
 * 인터뷰 화면. 배치는 하나이고 공통 대화 상태(workshop.stage)에 따라 말풍선과 아래 버튼만 바뀐다.
 * 인물의 첫 인사는 서버가 AI로 만든 질문이고, 아이의 질문과 인물의 답은 모두 서버 대화 원장에 남는다.
 * 피그마 독서 후 07 1193:3100 · 08 1193:3176 · 09 1193:3217 · 10 1193:3577 · 11 1193:3621,
 * 덮개는 독서 후 16 1193:3260 · 독서 후 17 1193:3322 · 취재 노트 1193:3360.
 */

const asset = (name: string) => kidAsset(`activity-reporter/${name}.svg`);

type TailSpec = BubbleTailSpec & { name: string };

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
  tail: TailSpec;
  children: ReactNode;
}) {
  const { k, border } = useKidScale();
  const line = border(lineWidth);
  // 꼬리가 붙는 쪽 모서리는 꼬리가 시작하는 곳까지만 둥글린다(shared/ui bubble-tail).
  const { onLayout, corners, geometry } = useBubbleTail(tail, k, line, k(radius));
  return (
    <View
      onLayout={onLayout}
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
        corners,
        shadow ? hardShadow(k) : null,
        faded ? styles.faded : null,
      ]}
    >
      {children}
      <KidBubbleTail uri={asset(tail.name)} geometry={geometry} background={background} />
    </View>
  );
}

/** 인물이 하는 말(인사 · 답). 답은 연초록 테두리, 인사는 진초록 테두리다. */
function GuestBubble({ name, text, lineColor, faded = false }: { name: string; text: string; lineColor: string; faded?: boolean }) {
  const { k } = useKidScale();
  return (
    <Bubble
      lineColor={lineColor}
      lineWidth={6}
      shadow={!faded}
      faded={faded}
      tail={{ name: 'tail-left-green', side: 'left', offset: 60, reach: 34, depth: 44.94, along: 72.57, tip: 3, gap: 1.94, cross: 2.29 }}
    >
      <Text style={kidText(k, 26, '700', reporterColor.green600)}>{name}</Text>
      <Text accessibilityLiveRegion="polite" style={kidText(k, 44, '800')}>{text}</Text>
    </Bubble>
  );
}

function MintBubble({ text }: { text: string }) {
  const { k } = useKidScale();
  return (
    <Bubble
      width={560}
      lineColor={reporterColor.green300}
      lineWidth={3}
      shadow={false}
      tail={{ name: 'tail-left-mint', side: 'left', offset: 30, reach: 37, depth: 42.47, along: 70.29, tip: 1.5, gap: 0.97, cross: 1.14 }}
    >
      <Text style={kidText(k, 44, '800')}>{text}</Text>
    </Bubble>
  );
}

/** 아이가 하는 질문(독서 후 10의 보라 말풍선). editable이면 받아 적은 글을 고치거나 직접 쓴다. */
function QuestionBubble({ label, text, editable, onEdit }: { label: string; text: string; editable: boolean; onEdit: (text: string) => void }) {
  const { interviewScript } = useReporterScripts();
  const { k } = useKidScale();
  return (
    <Bubble
      background={kidColor.purple100}
      lineColor={kidColor.purple500}
      lineWidth={6}
      tail={{ name: 'tail-down-purple', side: 'down', offset: 296, reach: 34, depth: 44.94, along: 72.57, tip: 3, gap: 1.94, cross: 2.29 }}
    >
      <Text style={kidText(k, 26, '700', kidColor.purple500)}>{label}</Text>
      {editable ? (
        <TextInput
          value={text}
          onChangeText={onEdit}
          maxLength={240}
          multiline
          autoFocus={!text}
          placeholder={interviewScript.typePlaceholder}
          placeholderTextColor={kidColor.neutral500}
          accessibilityLabel={label}
          style={[kidText(k, 44, '800'), styles.input]}
        />
      ) : (
        <Text style={kidText(k, 44, '800')}>{text}</Text>
      )}
    </Bubble>
  );
}

/** 지난 질문(독서 후 11의 작은 보라 말풍선). */
function AskedBubble({ text }: { text: string }) {
  const { k } = useKidScale();
  return (
    <Bubble
      width={780}
      alignEnd
      background={kidColor.purple100}
      lineColor={kidColor.purple500}
      lineWidth={3}
      radius={40}
      paddingX={30}
      shadow={false}
      tail={{ name: 'tail-right-purple', side: 'right', offset: 22, reach: 33.44, depth: 42.47, along: 70.29, tip: 1.5, gap: 0.97, cross: 1.14 }}
    >
      <Text style={kidText(k, 28, '700', kidColor.neutral800)}>{oneLine(text)}</Text>
    </Bubble>
  );
}

function Bubbles({ workshop, guestName, reporter, partial, onEdit }: {
  workshop: WorkshopState; guestName: string; reporter: string; partial: string; onEdit: (text: string) => void;
}) {
  const { interviewScript } = useReporterScripts();
  const { stage, turns, draft } = workshop;
  const last = turns.at(-1);
  const label = interviewScript.questionLabel(reporter);

  // 앞의 답은 흐리게 남겨 두고, 아직 대화가 없으면 인물의 첫 인사(궁금한 건 뭐든 물어봐)를 보여 준다.
  const guestLine = last
    ? <GuestBubble name={guestName} text={last.buddy} lineColor={reporterColor.green300} faded />
    : workshop.question
      ? <GuestBubble name={guestName} text={workshop.question} lineColor={reporterColor.green600} />
      : <MintBubble text={interviewScript.waitingLine} />;

  if (stage === 'thinking') {
    return (
      <>
        <AskedBubble text={draft} />
        <MintBubble text={interviewScript.waitingLine} />
      </>
    );
  }
  if (stage === 'reply' && last) {
    return (
      <>
        <AskedBubble text={last.child} />
        <GuestBubble name={guestName} text={last.buddy} lineColor={reporterColor.green300} />
      </>
    );
  }
  if (stage === 'ask') return guestLine;

  const listening = stage === 'listening' || stage === 'requesting';
  // 첫 질문을 듣는 동안은 인사 대신 인물이 「응응, 듣고 있어…」로 맞장구친다(2차 수정안 27).
  // 앞의 답이 있으면 그 답을 흐리게 남긴다(2차 수정안 35).
  if (listening && !last) {
    return (
      <>
        <MintBubble text={interviewScript.listeningLine} />
        {partial ? <QuestionBubble label={label} text={partial} editable={false} onEdit={onEdit} /> : null}
      </>
    );
  }
  const text = stage === 'transcribing' ? interviewScript.transcribingLine
    : listening ? (partial || interviewScript.listeningLine) : draft;
  return (
    <>
      {guestLine}
      <QuestionBubble label={label} text={text} editable={stage === 'heard' || stage === 'error'} onEdit={onEdit} />
      {stage === 'error' && workshop.error ? <Text accessibilityLiveRegion="polite" style={styles.error}>{workshop.error}</Text> : null}
    </>
  );
}

/** 왼쪽 인터뷰 화면 칸(476×514). 인물 그림이 있으면 그 그림, 없으면 책 표지를 쓴다. */
function GuestScreen({ guestName, art, scene, coverUrl }: { guestName: string; art: string | null; scene: GuestScene | null; coverUrl: string | null }) {
  const { interviewScript } = useReporterScripts();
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
        {scene
          ? <CroppedArt uri={kidAsset(scene.uri)} width={476} height={514} radius={0} label={guestName} crop={scene.screen} />
          : <CoverArt uri={art ? kidAsset(art) : coverUrl} width={476} height={514} radius={0} label={guestName} />}
      </View>
      <View style={[styles.row, tag, { position: 'absolute', left: k(24), top: k(24), gap: k(8) }]}>
        <View style={{ width: k(12), height: k(12), borderRadius: k(6), backgroundColor: kidColor.white }} />
        <Text style={kidText(k, 24, '800', kidColor.white)}>{interviewScript.liveTag}</Text>
      </View>
      <View style={[styles.nameSlot, { bottom: -k(35) }]} pointerEvents="none">
        <View style={tag}>
          <Text style={kidText(k, 32, '800', kidColor.white)}>{guestName}</Text>
        </View>
      </View>
    </View>
  );
}

export type HintState = { loading: boolean; hints: string[]; error: string };

export type InterviewStageProps = {
  guestName: string;
  /** 인물 그림(public/kid 기준). 없으면 책 표지. */
  guestArt: string | null;
  guestScene: GuestScene | null;
  coverUrl: string | null;
  reporter: string;
  workshop: WorkshopState;
  partial: string;
  notes: PaperInterview[];
  overlay: ReporterOverlay;
  hint: HintState;
  onMic: () => void;
  onSubmit: () => void;
  onType: () => void;
  onEdit: (text: string) => void;
  onAskMore: () => void;
  onOpenHint: () => void;
  onRetryHint: () => void;
  onPickHint: (text: string) => void;
  onOpenNote: () => void;
  onCloseOverlay: () => void;
  onWriteArticle: () => void;
  onFinish: () => void;
  onHome: () => void;
  onPause: () => void;
};

export function InterviewStage(props: InterviewStageProps) {
  const { finishScript, hintScript, interviewScript, noteScript } = useReporterScripts();
  const { guestName, guestArt, guestScene, coverUrl, reporter, workshop, partial, notes, overlay, hint, onHome, onPause } = props;
  const { k } = useKidScale();
  const { stage, turns, draft } = workshop;
  const listening = stage === 'listening' || stage === 'requesting';
  const editing = stage === 'heard' || stage === 'error';
  // 공통 대화 상태는 질문을 8개까지 받는다.
  const full = turns.length >= 8;
  // 앞의 답이 남아 있으면 자리가 좁아 마이크를 작게 쓴다(독서 후 10의 122.4).
  const compactMic = turns.length > 0;
  const lastTurn = turns.at(-1);
  const noteAdded = stage === 'reply' && Boolean(lastTurn && !lastTurn.ignored);
  const count = notes.length;
  // 첫 인사를 기다리거나 말을 받아 적고 답을 생각하는 동안(로딩 문구가 뜰 때)은 버튼을 누를 수 없다.
  const waiting = (stage === 'ask' && !workshop.question && turns.length === 0) || stage === 'transcribing' || stage === 'thinking';

  const overlayNode =
    overlay === 'hint' ? (
      <DimOverlay onClose={props.onCloseOverlay} closeLabel="힌트 닫기">
        <BuddyCardLayer top={336}>
          <BuddyCard eyebrow={hintScript.eyebrow} text={hint.error || (hint.loading ? hintScript.loading : hintScript.text)}>
            {hint.hints.map((text) => (
              <KidHintButton key={text} label={text} onPress={() => props.onPickHint(text)} />
            ))}
            {hint.error ? <KidHintButton label={hintScript.retry} onPress={props.onRetryHint} /> : null}
          </BuddyCard>
        </BuddyCardLayer>
      </DimOverlay>
    ) : overlay === 'note' ? (
      <NoteOverlay reporter={reporter} notes={notes} onMore={props.onCloseOverlay} onWrite={props.onWriteArticle} />
    ) : overlay === 'finish' ? (
      <DimOverlay>
        <BuddyChoiceCard script={finishScript} onPrimary={props.onFinish} onSecondary={props.onCloseOverlay} />
      </DimOverlay>
    ) : null;

  // 덮개가 떠 있으면 아래 버튼을 감춘다. 노트 덮개 버튼과 같은 줄에 겹쳐 보인다.
  let center: ReactNode = null;
  if (overlay) {
    center = null;
  } else if (stage === 'reply') {
    center = full ? null : <ReporterChoiceButton label={interviewScript.askMore} icon={interviewScript.askMoreIcon} tone="purple" onPress={props.onAskMore} />;
  } else if (editing) {
    center = (
      <View style={[styles.row, styles.wrap, { gap: k(24) }]}>
        <ReporterChoiceButton label={stage === 'error' ? interviewScript.resend : interviewScript.send} icon="activity-reporter/icon-ask" tone="purple" disabled={!draft.trim()} onPress={props.onSubmit} />
        <ReporterChoiceButton label={interviewScript.speakAgain} icon="activity-reporter/icon-redo" tone="white" onPress={props.onMic} />
      </View>
    );
  } else if (stage === 'ask' || listening) {
    center = (
      <>
        <KidMicButton listening={listening} disabled={stage === 'requesting' || waiting} size={compactMic ? 122.4 : 144} onPress={props.onMic} label={listening ? '다 물어봤어요' : interviewScript.micGuide} />
        {listening ? null : (
          <View style={[styles.row, { gap: k(24) }]}>
            <Text style={kidText(k, 26, '700', kidColor.white)}>{interviewScript.micGuide}</Text>
            <ReporterChoiceButton label={interviewScript.typeInstead} icon="activity-reporter/icon-write" tone="white" disabled={waiting} onPress={props.onType} />
          </View>
        )}
      </>
    );
  }

  return (
    <ReporterShell
      label={`${guestName} ${interviewScript.liveTag}`}
      background={kidColor.neutral900}
      backdrop={<PhotoBackdrop uri={kidAsset(reporterArt.roomBackdrop)} blur={5} />}
      overlay={overlayNode}
      onHome={onHome}
      onPause={onPause}
    >
      <View style={[styles.stage, { paddingTop: k(210), paddingLeft: k(90), paddingRight: k(130), gap: k(64) }]} pointerEvents="box-none">
        <GuestScreen guestName={guestName} art={guestArt} scene={guestScene} coverUrl={coverUrl} />
        <View style={[styles.talk, { gap: k(20) }]}>
          <Bubbles workshop={workshop} guestName={guestName} reporter={reporter} partial={partial} onEdit={props.onEdit} />
        </View>
      </View>

      {noteAdded ? (
        // 답 말풍선에서 취재 노트로 이어지는 점선(독서 후 11).
        <View pointerEvents="none" style={{ position: 'absolute', left: k(200), bottom: k(200) }}>
          <Image source={{ uri: asset('note-path') }} style={{ width: k(460), height: k(300) }} />
        </View>
      ) : null}

      <View style={{ position: 'absolute', left: k(90), bottom: k(90) }}>
        <ReporterChoiceButton
          label={interviewScript.noteButton}
          accessibilityLabel={`${interviewScript.noteButton} ${count}${noteScript.countSuffix}`}
          icon="activity-reporter/icon-note"
          tone="orange"
          disabled={waiting}
          onPress={props.onOpenNote}
        />
        {count > 0 ? (
          <View style={[styles.badge, { right: -k(14), top: -k(16), width: k(48), height: k(48), borderRadius: k(24) }]} pointerEvents="none">
            <Text style={kidText(k, 25.6, '800', kidColor.white)}>{count}</Text>
          </View>
        ) : null}
      </View>

      <View style={[styles.centerSlot, { bottom: k(listening ? (compactMic ? 60 : 107) : 90), gap: k(24) }]} pointerEvents="box-none">
        {center}
      </View>

      <View style={[styles.buddySlot, { right: k(90), bottom: k(90), width: k(168), height: k(198) }]}>
        <KidBuddyButton label={`${KID_BUDDY_NAME}. ${interviewScript.helpTag}`} disabled={waiting} onPress={props.onOpenHint} />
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
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  wrap: { flexWrap: 'wrap' },
  faded: { opacity: 0.45 },
  input: { padding: 0, minHeight: 60 },
  error: { color: kidColor.white, fontSize: 20, fontWeight: '700', textAlign: 'center' },
  screen: { flex: 1, overflow: 'hidden', borderColor: kidColor.white, backgroundColor: kidColor.white },
  nameSlot: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  badge: { position: 'absolute', alignItems: 'center', justifyContent: 'center', backgroundColor: reporterColor.pink500 },
  centerSlot: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  buddySlot: { position: 'absolute', alignItems: 'center' },
  helpTag: { position: 'absolute', bottom: 0 },
});
