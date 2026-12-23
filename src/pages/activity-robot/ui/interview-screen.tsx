import { useCallback, useRef, type ComponentRef, type Dispatch } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { KidBuddyButton, KidChoiceButton, KidIcon, KidMicButton, KidTag, kidColor, modalBackdropStyle, useKidScale } from '@/shared/ui';
import type { useActivityQuestion } from '@/features/activity-question';
import type { useActivityConversation } from '@/features/record-question';
import { blueprintRobot, blueprintRows, firstEmptyQuestion, canSpeak, isNoteComplete, MAX_ROBOT_TEXT, moreTalkPrompt, noteItems, robotAnswers, type RobotAction, type RobotState } from '../model/flow';
import { COPY } from '../model/script';
import { BlueprintPanel } from './blueprint-panel';
import type { RobotHelp } from '../model/use-robot-help';
import { BuddyBubble, DraftBubble, HelpCard, ListeningBubble, PastAnswerBubble, ThoughtBubble } from './bubbles';
import { NoteCard } from './note-card';
import { CoverBackground } from './parts';
import { useRobotCopy } from './robot-copy';
import { kidType, robotColor, robotIcon } from './tokens';

type Props = {
  question: ReturnType<typeof useActivityQuestion>;
  state: RobotState; dispatch: Dispatch<RobotAction>;
  conversation: ReturnType<typeof useActivityConversation>;
  /** 도와줘 큐돌이 힌트(서버 robot-hints). */
  help: RobotHelp;
  /** 밖에서 도움말을 따로 줄 때. 넘기면 힌트 카드 대신 이것을 부른다. */
  onHelp?: () => void;
};
export function InterviewScreen({ state, dispatch, conversation, onHelp, question, help }: Props) {
  const { k, border } = useKidScale();
  const copy = useRobotCopy();
  const compact = useWindowDimensions().width < 700;
  const step = state.stage;
  const review = step === 'review';
  const listening = step === 'listening';
  const noteVisible = review || state.noteOpen;
  const canInput = canSpeak(state);
  const last = state.turns.at(-1);
  const talkScroll = useRef<ComponentRef<typeof ScrollView>>(null);
  // 새 말풍선이 붙으면 맨 아래(가장 최근 말)로 내린다.
  const followLatest = useCallback(() => talkScroll.current?.scrollToEnd({ animated: true }), []);
  const showDraft = (step === 'heard' && !conversation.autoSubmitting) || (step === 'error' && Boolean(state.draft));
  const noteCount = robotAnswers(state).filter(Boolean).length;
  // 질문을 준비하거나 말을 받아 적고 읽는 동안(로딩 문구가 뜰 때)은 버튼을 누를 수 없다.
  const waiting = conversation.autoSubmitting || (step === 'ask' && !state.prompt && !question.error) || ['requesting', 'transcribing', 'thinking'].includes(step);
  const openNote = () => { conversation.cancel(); help.close(); dispatch({ type: 'openNote' }); };
  // 도와줘 큐돌이는 큐돌이 말이 나와 있고 아이가 말할 차례일 때 쓴다. 듣거나 받아 적는 동안은 쉰다.
  const helpReady = !waiting && !listening && (['ask', 'heard', 'reply', 'error'].includes(step) ? canInput : review);
  const askHelp = () => { conversation.cancel(); if (onHelp) onHelp(); else help.show(); };
  const moreTalk = () => { conversation.cancel(); help.close(); dispatch({ type: 'moreTalk', prompt: moreTalkPrompt(state, copy) }); };
  // 힌트를 고르면 그 말을 생각 칸에 넣는다. 설계 노트를 보던 중이면 더 말할래로 돌아가 지금 질문에 보탠다.
  const pickHint = (text: string) => {
    help.close();
    if (review) dispatch({ type: 'moreTalk', prompt: moreTalkPrompt(state, copy) });
    conversation.type();
    dispatch({ type: 'edit', text });
  };
  const next = () => { conversation.cancel(); dispatch({ type: 'nextQuestion' }); };
  const emptyQuestion = firstEmptyQuestion(state);
  // 아래 줄 버튼. 05 시안 순서대로 더 말할래, 다음 질문이다.
  const main = [
    showDraft ? <KidChoiceButton key="send" label={step === 'error' ? '다시 보내기' : '보내기'} icon={robotIcon('icon-bg-send')} disabled={!state.draft.trim()} onPress={() => void conversation.submit()} /> : null,
    !waiting && ['heard', 'reply', 'error'].includes(step) && canInput ? <KidChoiceButton key="mic" label={step === 'reply' ? COPY.speakMore : '다시 말하기'} icon={robotIcon('icon-bg-mic')} onPress={() => void conversation.startMic()} /> : null,
    step === 'reply' ? <KidChoiceButton key="next" label={isNoteComplete(state) || state.wantsToEnd || (!canInput && !robotAnswers(state)[state.question]) ? '설계 노트 보기' : COPY.nextQuestion} icon={robotIcon('icon-bg-check')} tone="orange" onPress={next} /> : null,
  ].filter(Boolean);
  // 시안에 없는 보조 버튼(말풍선 아래). 「이 생각으로 만들기」는 버튼이 너무 많아 뺐다(QA 12-12). 만들기는 마지막 질문의 설계 노트 보기에서 간다.
  const aux = [
    // 질문을 못 받았을 때는 다시 준비하기, 받았으면 다른 질문 보기. 더 말할래로 돌아온 질문은 정해진 말이라 두지 않는다.
    step === 'ask' && !state.adding ? <KidChoiceButton key="regen" label={question.error ? '질문 다시 준비하기' : '다른 질문 보기'} icon={robotIcon('icon-bg-redo')} tone="white" disabled={question.loading || waiting} onPress={question.regenerate} /> : null,
    ['ask', 'reply', 'error'].includes(step) && canInput ? <KidChoiceButton key="type" label="글로 쓰기" icon={robotIcon('icon-bg-pencil')} tone="white" disabled={waiting} onPress={conversation.type} /> : null,
  ].filter(Boolean);
  // 왼쪽 아래 설계 노트와 오른쪽 아래 도와줘 큐돌이. 08 설계 노트를 보는 중에도 시안처럼 덮개 위에 둔다.
  const corners = compact ? (
    <View style={[styles.row, { position: 'absolute', top: 96, left: 16, right: 16, gap: 8, flexWrap: 'wrap' }]}>
      {!review ? <KidChoiceButton label={COPY.note + (noteCount ? ` (${noteCount})` : '')} tone="orange" disabled={waiting} onPress={openNote} /> : null}
      <KidChoiceButton label={COPY.help} tone="white" disabled={!helpReady} onPress={askHelp} />
    </View>
  ) : (
    <>
      {/* 왼쪽 아래 설계 노트. 채운 답 수를 분홍 배지로 붙인다. 설계 노트를 보는 중에는 눌러도 그대로다. */}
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
        <KidBuddyButton label={COPY.help} disabled={!helpReady} onPress={askHelp} />
        <View pointerEvents="none" style={{ position: 'absolute', bottom: 0, borderRadius: 999, borderWidth: border(3), borderColor: robotColor.purple400 }}>
          <KidTag label={COPY.help} />
        </View>
      </View>
    </>
  );
  const talk = (
      <View style={[styles.talk, { gap: k(20), width: compact ? '100%' : undefined }]}>
        {step === 'ask' ? <BuddyBubble text={state.prompt || question.error || copy.askLoading} /> : null}
        {step === 'requesting' ? <BuddyBubble text="마이크를 준비하고 있어. 권한 안내가 뜨면 허용해 줘." /> : null}
        {listening ? <ListeningBubble /> : null}
        {listening && conversation.partial ? <ThoughtBubble text={conversation.partial} /> : null}
        {listening && conversation.reprompted ? <Text style={styles.hint}>준비되면 편하게 이야기해 줘!</Text> : null}
        {step === 'transcribing' ? <BuddyBubble text="네 말을 받아 적고 있어…" /> : null}
        {step === 'thinking' || conversation.autoSubmitting ? <><ThoughtBubble text={state.draft} /><BuddyBubble text="네 생각을 읽고 있어…" /></> : null}
        {step === 'reply' && last ? <><PastAnswerBubble text={last.child} /><BuddyBubble text={last.buddy} /></> : null}
        {state.error ? <Text accessibilityLiveRegion="assertive" style={{ color: kidColor.neutral900, fontSize: Math.max(16, k(28)), backgroundColor: kidColor.white, padding: 12 }}>{state.error}</Text> : null}
        {showDraft ? (
          <DraftBubble guide={state.inputMode === 'VOICE' ? '보내지 못한 말이야. 고치거나 다시 보내 줘.' : copy.typeGuide}
            value={state.draft} maxLength={MAX_ROBOT_TEXT} onChange={text => dispatch({ type: 'edit', text })} />
        ) : null}
        {/* 시안에 없는 보조 버튼은 말풍선 아래 오른쪽에 둔다. 아래 줄은 시안처럼 마이크나 두 버튼만 남긴다. */}
        {aux.length ? <View style={[styles.row, styles.aux, { flexWrap: 'wrap', gap: Math.max(8, k(18)) }]}>{aux}</View> : null}
      </View>
  );
  return (
    <View style={styles.fill}>
      <CoverBackground image="bg-lab.png" blur={5} />
      {/* 흐름에 두면 내용 높이만큼 화면이 늘어나 아래에 붙인 버튼이 화면 밖으로 밀린다. 그래서 절대 위치로 띄운다. */}
      {/* 큰 화면은 설계도 판을 고정하고 대화 칸만 스크롤한다. 예전엔 둘을 함께 스크롤해 긴 답이 오면 설계도 윗부분과 지난 말이 잘려 보였다(QA 12-02). */}
      {compact ? (
      <ScrollView ref={talkScroll} onContentSizeChange={followLatest} style={{ position: 'absolute', left: 0, right: 0, top: 160, bottom: k(330) }} contentContainerStyle={{ paddingLeft: 20, paddingRight: 20, paddingBottom: k(50) }}>
        <View style={[styles.body, { gap: k(30), flexDirection: 'column' }]}>
          <View style={{ width: '100%' }}><Text style={{ fontSize: 18, fontWeight: '700', color: kidColor.purple500 }}>{state.question + 1} / 3 · {copy.questions[state.question].stepLabel}</Text></View>
          {talk}
        </View>
      </ScrollView>
      ) : (
      <View style={[styles.body, { position: 'absolute', left: k(90), right: k(130), top: k(210), bottom: k(330), gap: k(60) }]}>
        <BlueprintPanel rows={blueprintRows(state, copy.questions)} robot={blueprintRobot(state)} />
        <ScrollView ref={talkScroll} onContentSizeChange={followLatest} style={{ flex: 1, alignSelf: 'stretch' }} contentContainerStyle={{ paddingBottom: k(50) }}>
          {talk}
        </ScrollView>
      </View>
      )}
      <View pointerEvents="box-none" style={[styles.bottomCenter, { bottom: compact ? 16 : k(90), gap: k(18), paddingHorizontal: compact ? 16 : k(380) }]}>
        {step === 'ask' || listening ? (
          <View style={{ alignItems: 'center', gap: k(24) }}>
            <KidMicButton listening={listening} disabled={waiting} onPress={() => void (listening ? conversation.finishMic() : conversation.startMic())} />
            {step === 'ask' ? <Text style={[styles.hint, kidType(k, 26)]}>{COPY.micHint}</Text> : null}
          </View>
        ) : null}
        {main.length ? <View style={[styles.row, { flexWrap: 'wrap', gap: Math.max(8, k(24)) }]}>{main}</View> : null}
      </View>
      {!review ? corners : null}
      {noteVisible ? <>
        <Pressable accessibilityRole="button" accessibilityLabel="설계 노트 닫기" onPress={() => dispatch({ type: 'closeNote' })} style={[StyleSheet.absoluteFill, styles.dim]} />
        <ScrollView style={{ position: 'absolute', top: k(170), bottom: k(180), left: k(90), right: k(90) }} contentContainerStyle={{ alignItems: 'center', paddingTop: k(40), paddingBottom: k(20) }}>
          <NoteCard items={noteItems(state, copy.questions)} complete={isNoteComplete(state)} onEdit={question => { help.close(); dispatch({ type: 'editQuestion', question }); }} />
        </ScrollView>
        <View style={[styles.bottomCenter, styles.row, { bottom: k(90), gap: k(56), flexWrap: 'wrap', paddingHorizontal: compact ? 16 : k(380) }]}>
          {/* 08 아래 줄. 더 말할래는 지금 질문의 답에 이어 말하고, 로봇 만들기는 활동지로 간다. */}
          {review ? <>
            <KidChoiceButton label={COPY.speakMore} icon={robotIcon('icon-bg-mic')} onPress={moreTalk} />
            {/* 빈 칸이 있으면 만들기 대신 그 칸을 말하러 간다. 빈 칸 그대로 만들면 설계도가 비었다(QA 12-23). */}
            {emptyQuestion >= 0 ? (
              <KidChoiceButton label={copy.questions[emptyQuestion].stepLabel + ' 말하기'} icon={robotIcon('icon-bg-mic')} tone="orange" onPress={() => { help.close(); dispatch({ type: 'editQuestion', question: emptyQuestion }); }} />
            ) : (
              <KidChoiceButton label={copy.build} icon={robotIcon('icon-bg-robot')} tone="orange" onPress={() => { help.close(); dispatch({ type: 'build' }); }} />
            )}
          </> : <KidChoiceButton label="닫기" onPress={() => dispatch({ type: 'closeNote' })} />}
        </View>
      </> : null}
      {review ? corners : null}
      {help.open ? <>
        <Pressable accessibilityRole="button" accessibilityLabel="힌트 닫기" onPress={help.close} style={[StyleSheet.absoluteFill, styles.dim]} />
        <View pointerEvents="box-none" style={{ position: 'absolute', top: compact ? 150 : k(240), left: compact ? 16 : k(90), right: compact ? 16 : k(90), alignItems: 'center' }}>
          <HelpCard title={copy.helpTitle} text={copy.helpText} hints={help.hints} loading={help.loading} error={help.error}
            onPick={pickHint} onRetry={help.show} onClose={help.close} />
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
  aux: { justifyContent: 'flex-end' },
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
