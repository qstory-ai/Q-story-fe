import { useRef, type ComponentRef, type ReactNode } from 'react';
import { Image, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import type { WorkshopState } from '@/widgets/activity-workshop';
import {
  KID_BUDDY_NAME,
  KidBuddyButton,
  KidHintButton,
  KidMicButton,
  KidPillButton,
  KidTag,
  kidAsset,
  kidColor,
  useKidScale,
  useKidViewport,
  KidSpeechBubble,
  type SpeechBubbleTail,
} from '@/shared/ui';

import { oneLine, reporterArt, type GuestPortrait } from '../model/script';
import { useReporterScripts } from './reporter-scripts';
import type { NoteLine, ReporterOverlay } from '../model/steps';
import { BuddyCard, BuddyCardLayer, BuddyChoiceCard } from './buddy-card';
import { NoteOverlay } from './note-overlay';
import { CoverArt, DimOverlay, PhotoBackdrop, ReporterChoiceButton, ReporterShell, kidText, reporterColor } from './reporter-parts';

/**
 * 인터뷰 화면. 배치는 하나이고 공통 대화 상태(workshop.stage)에 따라 말풍선과 아래 버튼만 바뀐다.
 * 인물의 첫 인사는 서버가 AI로 만든 질문이고, 아이의 질문과 인물의 답은 모두 서버 대화 원장에 남는다.
 * 피그마 독서 후 07 1193:3100 · 08 1193:3176 · 09 1193:3217 · 10 1193:3577 · 11 1193:3621,
 * 덮개는 독서 후 16 1193:3260 · 독서 후 17 1193:3322 · 취재 노트 1193:3360.
 */

const asset = (name: string) => kidAsset(`activity-reporter/${name}.svg`);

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
  tail: SpeechBubbleTail;
  children: ReactNode;
}) {
  const { k, border } = useKidScale();
  // 몸통과 꼬리를 선 하나로 그린다(shared/ui KidSpeechBubble).
  return (
    <KidSpeechBubble
      tail={tail}
      radius={radius}
      line={border(lineWidth)}
      lineColor={lineColor}
      background={background}
      shadow={shadow}
      style={[
        {
          alignSelf: width ? (alignEnd ? 'flex-end' : 'flex-start') : 'stretch',
          width: width ? k(width) : undefined,
          maxWidth: '100%',
          paddingHorizontal: k(paddingX),
          paddingVertical: k(32),
        },
        faded ? styles.faded : null,
      ]}
    >
      {children}
    </KidSpeechBubble>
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
      tail={{ side: 'left', at: 94, width: 57.8, reach: 34 }}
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
      tail={{ side: 'left', at: 64, width: 62.9, reach: 37 }}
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
      tail={{ side: 'down', at: 330, width: 57.8, reach: 34 }}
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
      tail={{ side: 'right', at: 56, width: 56.8, reach: 33.44 }}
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

/** 왼쪽 인터뷰 화면 칸(476×514). 피그마 인물 그림, 상반신 그림, 책 표지 순서로 쓴다. */
function GuestScreen({ guestName, art, portrait, coverUrl, compact = false }: { guestName: string; art: string | null; portrait: GuestPortrait | null; coverUrl: string | null; compact?: boolean }) {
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
    <View style={{ width: k(compact ? 190 : 476), height: k(compact ? 205 : 514) }}>
      <View style={[styles.screen, { borderWidth: border(3), borderRadius: k(41.14) }]}>
        <CoverArt uri={portrait ? kidAsset(portrait.screen) : art ? kidAsset(art) : coverUrl} width={compact ? 190 : 476} height={compact ? 205 : 514} radius={0} label={guestName} />
      </View>
      {!compact ? <View style={[styles.row, tag, { position: 'absolute', left: k(24), top: k(24), gap: k(8) }]}>
        <View style={{ width: k(12), height: k(12), borderRadius: k(6), backgroundColor: kidColor.white }} />
        <Text style={kidText(k, 24, '800', kidColor.white)}>{interviewScript.liveTag}</Text>
      </View> : null}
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
  guestPortrait: GuestPortrait | null;
  coverUrl: string | null;
  reporter: string;
  /** 아이가 고른 취재 방향. 건너뛴 인터뷰는 빈 문자열이다. */
  angle: string;
  workshop: WorkshopState;
  partial: string;
  notes: NoteLine[];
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
  /** 마이크 아래 "활동 마치기"(시안 TR-A01). 취재 마치기 확인 카드를 띄운다. */
  onAskFinish: () => void;
  onHome: () => void;
  onPause: () => void;
};

export function InterviewStage(props: InterviewStageProps) {
  const { finishScript, hintScript, interviewScript, noteScript } = useReporterScripts();
  const { guestName, guestArt, guestPortrait, coverUrl, reporter, angle, workshop, partial, notes, overlay, hint, onHome, onPause } = props;
  const { k, border } = useKidScale();
  const { width } = useKidViewport();
  const narrow = width < 720;
  const content = useRef<ComponentRef<typeof ScrollView>>(null);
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
      <DimOverlay>
        <BuddyCardLayer top={336}>
          <BuddyCard eyebrow={hintScript.eyebrow} text={hint.error || (hint.loading ? hintScript.loading : hintScript.text)}>
            {hint.hints.map((text) => (
              <KidHintButton key={text} label={text} onPress={() => props.onPickHint(text)} />
            ))}
            {hint.error ? <ReporterChoiceButton label={hintScript.retry.label} icon={hintScript.retry.icon} tone="white" onPress={props.onRetryHint} /> : null}
            <KidHintButton label="힌트 닫기" onPress={props.onCloseOverlay} />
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
    // 답을 들은 뒤에도 활동 마치기를 둔다. 더 물어보기는 마이크를 바로 켜서 마이크 화면에 머무를 일이 드물다.
    center = (
      <>
        {full ? null : <ReporterChoiceButton label={interviewScript.askMore} icon={interviewScript.askMoreIcon} tone="purple" onPress={props.onAskMore} />}
        {count === 0 ? null : <KidPillButton label={interviewScript.finishActivity} size="s" onPress={props.onAskFinish} />}
      </>
    );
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
            <Text style={kidText(k, 26, '700', kidColor.purple500)}>{interviewScript.micGuide}</Text>
            <ReporterChoiceButton label={interviewScript.typeInstead} icon="activity-reporter/icon-write" tone="white" disabled={waiting} onPress={props.onType} />
          </View>
        )}
        {/* 질문을 하나라도 해서 노트가 생기면 활동 마치기를 둔다. 빈 노트로는 신문을 만들 수 없다. */}
        {listening || count === 0 ? null : <KidPillButton label={interviewScript.finishActivity} size="s" disabled={waiting} onPress={props.onAskFinish} />}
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
      <ScrollView ref={content} style={[styles.content, { top: narrow ? 98 : 0, bottom: narrow ? 210 : k(280) }]}
        contentContainerStyle={{ paddingTop: narrow ? 0 : k(angle ? 90 : 210), paddingBottom: 20 }}
        onContentSizeChange={() => { if (narrow && editing) content.current?.scrollToEnd({ animated: false }); }}
        keyboardShouldPersistTaps="handled">
        {angle ? (
          <View style={{ minHeight: k(120), paddingBottom: k(24), paddingLeft: narrow ? 16 : Math.max(k(220), k(90) + 68), paddingRight: narrow ? 16 : k(130) }}>
            <View style={[styles.direction, { borderWidth: border(3), borderRadius: k(24), paddingHorizontal: k(24), paddingVertical: k(12), gap: k(16) }]}>
              <Text style={kidText(k, 26, '800', reporterColor.green600)}>취재 방향</Text>
              <Text style={[kidText(k, 30, '800'), styles.directionText]}>{angle}</Text>
            </View>
          </View>
        ) : null}
        <View style={[styles.stage, { paddingLeft: narrow ? 16 : k(90), paddingRight: narrow ? 16 : k(130), gap: k(64) }, narrow && { flexDirection: 'column' }]}>
          <GuestScreen guestName={guestName} art={guestArt} portrait={guestPortrait} coverUrl={coverUrl} compact={narrow} />
          <View style={[styles.talk, { gap: k(20) }, narrow && { alignSelf: 'stretch', flex: undefined }]}>
            <Bubbles workshop={workshop} guestName={guestName} reporter={reporter} partial={partial} onEdit={props.onEdit} />
          </View>
        </View>
      </ScrollView>

      {noteAdded ? (
        // 답 말풍선에서 취재 노트로 이어지는 점선(독서 후 11).
        <View pointerEvents="none" style={{ position: 'absolute', left: k(200), bottom: k(200) }}>
          <Image source={{ uri: asset('note-path') }} style={{ width: k(460), height: k(300) }} />
        </View>
      ) : null}

      <View style={{ position: 'absolute', left: narrow ? 16 : k(90), bottom: narrow ? 16 : k(90) }}>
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

      <View style={[styles.centerSlot, { bottom: narrow ? 100 : k(listening ? (compactMic ? 60 : 107) : 90), gap: k(24), paddingHorizontal: narrow ? 16 : 0 }]} pointerEvents="box-none">
        {center}
      </View>

      <View style={[styles.buddySlot, { right: narrow ? 16 : k(90), bottom: narrow ? 16 : k(90), width: k(168), height: k(198) }]}>
        <KidBuddyButton label={`${KID_BUDDY_NAME}. ${interviewScript.helpTag}`} disabled={waiting} onPress={props.onOpenHint} />
        <View style={styles.helpTag} pointerEvents="none">
          <KidTag label={interviewScript.helpTag} />
        </View>
      </View>
    </ReporterShell>
  );
}

const styles = StyleSheet.create({
  content: { position: 'absolute', top: 0, left: 0, right: 0 },
  direction: { flexDirection: 'row', alignItems: 'center', backgroundColor: reporterColor.green50, borderColor: reporterColor.green300 },
  directionText: { flex: 1 },
  stage: { flexDirection: 'row', alignItems: 'flex-start' },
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
