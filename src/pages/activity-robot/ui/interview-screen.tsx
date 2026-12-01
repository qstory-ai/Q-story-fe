import type { Dispatch } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { KidBuddyButton, KidChoiceButton, KidIcon, KidMicButton, KidTag, kidColor, modalBackdropStyle, useKidScale } from '@/shared/ui';
import type { useActivityQuestion } from '@/features/activity-question';
import type { useActivityConversation } from '@/features/record-question';
import { blueprintRobot, blueprintRows, hasRobotIdeas, canSpeak, isNoteComplete, MAX_ROBOT_TEXT, noteItems, robotAnswers, type RobotAction, type RobotState } from '../model/flow';
import { COPY } from '../model/script';
import { BlueprintPanel } from './blueprint-panel';
import { BuddyBubble, ListeningBubble, PastAnswerBubble, ThoughtBubble } from './bubbles';
import { NoteCard } from './note-card';
import { CoverBackground } from './parts';
import { useRobotCopy } from './robot-copy';
import { kidType, robotColor, robotIcon } from './tokens';

type Props = {
  question: ReturnType<typeof useActivityQuestion>;
  state: RobotState; dispatch: Dispatch<RobotAction>;
  conversation: ReturnType<typeof useActivityConversation>; onHelp?: () => void;
};
export function InterviewScreen({ state, dispatch, conversation, onHelp, question }: Props) {
  const { k, border } = useKidScale();
  const copy = useRobotCopy();
  const compact = useWindowDimensions().width < 700;
  const step = state.stage;
  const review = step === 'review';
  const listening = step === 'listening';
  const noteVisible = review || state.noteOpen;
  const canInput = canSpeak(state);
  const last = state.turns.at(-1);
  const showDraft = step === 'heard' || (step === 'error' && Boolean(state.draft));
  const noteCount = robotAnswers(state).filter(Boolean).length;
  // 질문을 준비하거나 말을 받아 적고 읽는 동안(로딩 문구가 뜰 때)은 버튼을 누를 수 없다.
  const waiting = (step === 'ask' && !state.prompt && !question.error) || ['requesting', 'transcribing', 'thinking'].includes(step);
  const openNote = () => { conversation.cancel(); dispatch({ type: 'openNote' }); };
  const next = () => { conversation.cancel(); dispatch({ type: 'nextQuestion' }); };
  return (
    <View style={styles.fill}>
      <CoverBackground image="bg-lab.png" blur={5} />
      <ScrollView style={{ flex: 1, marginTop: compact ? 160 : k(205), marginBottom: k(330) }} contentContainerStyle={{ paddingHorizontal: compact ? 20 : k(90), paddingBottom: k(50) }}>
        <View style={[styles.body, { gap: k(30), flexDirection: compact ? 'column' : 'row' }]}>
          <View style={compact ? { width: '100%' } : undefined}>{compact ? <Text style={{ fontSize: 18, fontWeight: '700', color: kidColor.purple500 }}>{state.question + 1} / 3 · {copy.questions[state.question].stepLabel}</Text> : <BlueprintPanel rows={blueprintRows(state, copy.questions)} robot={blueprintRobot(state)} />}</View>
          <View style={[styles.talk, { gap: k(20), width: compact ? '100%' : undefined }]}>
            {step === 'ask' ? <BuddyBubble text={state.prompt || question.error || '네 로봇을 함께 상상할 이야깃거리를 찾고 있어…'} /> : null}
            {step === 'requesting' ? <BuddyBubble text="마이크를 준비하고 있어. 권한 안내가 뜨면 허용해 줘." /> : null}
            {listening ? <ListeningBubble /> : null}
            {listening && conversation.partial ? <ThoughtBubble text={conversation.partial} /> : null}
            {listening && conversation.reprompted ? <Text style={styles.hint}>준비되면 편하게 이야기해 줘!</Text> : null}
            {step === 'transcribing' ? <BuddyBubble text="네 말을 받아 적고 있어…" /> : null}
            {step === 'thinking' ? <><ThoughtBubble text={state.draft} /><BuddyBubble text="네 생각을 읽고 있어…" /></> : null}
            {step === 'reply' && last ? <><PastAnswerBubble text={last.child} /><BuddyBubble text={last.buddy} /></> : null}
            {state.error ? <Text accessibilityLiveRegion="assertive" style={{ color: kidColor.neutral900, fontSize: Math.max(16, k(28)), backgroundColor: kidColor.white, padding: 12 }}>{state.error}</Text> : null}
            {showDraft ? (
              <View style={{ gap: 10, backgroundColor: kidColor.white, borderRadius: 18, padding: Math.max(16, k(30)) }}>
                <Text style={{ color: kidColor.purple500, fontWeight: '700', fontSize: Math.max(16, k(26)) }}>{copy.thoughtLabel}</Text>
                <Text style={{ fontSize: Math.max(14, k(24)) }}>{state.inputMode === 'VOICE' ? '이렇게 들었어. 맞으면 보내 줘! 틀린 말은 고칠 수 있어.' : '네 로봇에 대한 생각을 적어 줘.'}</Text>
                <TextInput accessibilityLabel="큐돌이에게 보낼 말" multiline maxLength={MAX_ROBOT_TEXT} value={state.draft}
                  onChangeText={text => dispatch({ type: 'edit', text })}
                  style={{ minHeight: 85, maxHeight: 160, borderWidth: 1, borderColor: kidColor.purple500, borderRadius: 10, padding: 12, fontSize: Math.max(16, k(28)), color: kidColor.neutral900 }} />
              </View>
            ) : null}
          </View>
        </View>
      </ScrollView>
      <View pointerEvents="box-none" style={[styles.bottomCenter, { bottom: compact ? 16 : k(90), gap: k(18), paddingHorizontal: compact ? 16 : k(380) }]}>
        {step === 'ask' || listening ? (
          <View style={{ alignItems: 'center', gap: k(8) }}>
            <KidMicButton listening={listening} disabled={waiting} onPress={() => void (listening ? conversation.finishMic() : conversation.startMic())} />
            {step === 'ask' ? <Text style={[styles.hint, kidType(k, 26)]}>{COPY.micHint}</Text> : null}
          </View>
        ) : null}
        <View style={[styles.row, { flexWrap: 'wrap', gap: Math.max(8, k(18)) }]}>
          {/* 도와줘 큐돌이가 따로 없을 때는 큐돌이가 다른 질문을 꺼내 준다. 질문을 못 받았을 때만 이 버튼을 둔다. */}
          {step === 'ask' && (question.error || onHelp) ? <KidChoiceButton label={question.error ? '질문 다시 준비하기' : '다른 질문 보기'} tone="white" disabled={question.loading || waiting} onPress={question.regenerate} /> : null}
          {showDraft ? <KidChoiceButton label={step === 'error' ? '다시 보내기' : '보내기'} disabled={!state.draft.trim()} onPress={() => void conversation.submit()} /> : null}
          {['heard', 'reply', 'error'].includes(step) && canInput ? <KidChoiceButton label={step === 'reply' ? COPY.speakMore : '다시 말하기'} icon={robotIcon('icon-bg-mic')} onPress={() => void conversation.startMic()} /> : null}
          {['ask', 'reply', 'error'].includes(step) && canInput ? <KidChoiceButton label="글로 쓰기" tone="white" disabled={waiting} onPress={conversation.type} /> : null}
          {step === 'reply' && hasRobotIdeas(state) ? <KidChoiceButton label="이 생각으로 만들기" tone="white" onPress={conversation.stop} /> : null}
          {step === 'reply' ? <KidChoiceButton label={isNoteComplete(state) || state.wantsToEnd || (!canInput && !robotAnswers(state)[state.question]) ? '설계 노트 보기' : COPY.nextQuestion} icon={robotIcon('icon-bg-check')} tone="orange" onPress={next} /> : null}
        </View>
      </View>
      {!review && !compact ? (
        <>
          {/* 왼쪽 아래 설계 노트. 채운 답 수를 분홍 배지로 붙인다. */}
          <View style={{ position: 'absolute', left: k(90), bottom: k(90) }}>
            <KidChoiceButton label={COPY.note} accessibilityLabel={`${COPY.note} ${noteCount}개`} icon={robotIcon('icon-bg-note')} tone="orange" disabled={waiting} onPress={openNote} />
            {noteCount ? (
              <View pointerEvents="none" style={[styles.badge, { right: k(-14), top: k(-18), width: k(48), height: k(48), borderRadius: k(24), borderWidth: border(2) }]}>
                <Text style={[styles.badgeText, kidType(k, 25.6, 1.2)]}>{noteCount}</Text>
              </View>
            ) : null}
          </View>
          {/* 오른쪽 아래 도와줘 큐돌이 */}
          <View style={[styles.buddy, { right: k(90), bottom: k(90), paddingBottom: k(30) }]}>
            <KidBuddyButton label={COPY.help} disabled={waiting || (!onHelp && step !== 'ask')} onPress={onHelp ?? question.regenerate} />
            <View pointerEvents="none" style={{ position: 'absolute', bottom: 0, borderRadius: 999, borderWidth: border(3), borderColor: robotColor.purple400 }}>
              <KidTag label={COPY.help} />
            </View>
          </View>
        </>
      ) : null}
      {!review && compact ? (
        <View style={[styles.row, { position: 'absolute', top: 96, left: 16, right: 16, gap: 8, flexWrap: 'wrap' }]}>
          <KidChoiceButton label={COPY.note + (noteCount ? ` (${noteCount})` : '')} tone="orange" disabled={waiting} onPress={openNote} />
          <KidChoiceButton label={COPY.help} tone="white" disabled={waiting || (!onHelp && step !== 'ask')} onPress={onHelp ?? question.regenerate} />
        </View>
      ) : null}
      {noteVisible ? <>
        <Pressable accessibilityRole="button" accessibilityLabel="설계 노트 닫기" onPress={() => dispatch({ type: 'closeNote' })} style={[StyleSheet.absoluteFill, styles.dim]} />
        <ScrollView style={{ position: 'absolute', top: k(210), bottom: k(200), left: k(90), right: k(90) }} contentContainerStyle={{ alignItems: 'center', paddingTop: k(40), paddingBottom: k(20) }}>
          <NoteCard items={noteItems(state, copy.questions)} complete={isNoteComplete(state)} onEdit={question => dispatch({ type: 'editQuestion', question })} />
        </ScrollView>
        <View style={[styles.bottomCenter, styles.row, { bottom: k(70), gap: k(24) }]}>
          {review ? <KidChoiceButton label={COPY.build} icon={robotIcon('icon-bg-robot')} disabled={!hasRobotIdeas(state)} tone="orange" onPress={() => dispatch({ type: 'build' })} />
            : <KidChoiceButton label="닫기" onPress={() => dispatch({ type: 'closeNote' })} />}
        </View>
      </> : null}
    </View>
  );
}

/** 설계 노트가 다 찼을 때 위에 뜨는 질문 띠(08, 상단 바 가운데 자리) */
export function ReviewChip() {
  const { k, border } = useKidScale();
  const copy = useRobotCopy();
  return (
    <View pointerEvents="none" style={styles.chipSlot}>
      <View
        style={[
          styles.chip,
          { height: k(72), gap: k(12), paddingLeft: k(12), paddingRight: k(32), borderRadius: k(36), borderWidth: border(3) },
        ]}
      >
        <View style={[styles.chipIcon, { width: k(48), height: k(48), borderRadius: k(24) }]}>
          <KidIcon name={robotIcon('icon-heart')} size={k(30)} />
        </View>
        <Text numberOfLines={1} style={[styles.chipLabel, kidType(k, 28)]}>
          {COPY.reviewChipLabel}
        </Text>
        <Text numberOfLines={1} style={[styles.chipText, kidType(k, 28)]}>
          {copy.reviewChipText}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: robotColor.skyblue50 },
  body: { flex: 1, flexDirection: 'row', alignItems: 'flex-start' },
  talk: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', justifyContent: 'center' },
  bottomCenter: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  hint: { fontWeight: '700', color: kidColor.neutral900, textAlign: 'center' },
  buddy: { position: 'absolute', alignItems: 'center' },
  badge: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: robotColor.pink500,
    borderColor: kidColor.white,
  },
  badgeText: { fontWeight: '800', color: kidColor.white },
  dim: modalBackdropStyle,
  noteLayer: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center' },
  chipSlot: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', backgroundColor: kidColor.white, borderColor: kidColor.purple500 },
  chipIcon: { alignItems: 'center', justifyContent: 'center', backgroundColor: kidColor.purple500 },
  chipLabel: { fontWeight: '800', color: kidColor.purple500 },
  chipText: { fontWeight: '700', color: kidColor.neutral900 },
});
