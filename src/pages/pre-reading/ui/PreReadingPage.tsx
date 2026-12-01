import { useEffect, useMemo, useReducer, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

import { useAuth } from '@/entities/auth';
import { completedPreReadingNavigation, useActivityExit } from '@/features/reading-flow';
import { useChildren } from '@/entities/child';
import { fetchStoryEntry, type StoryCatalogEntry } from '@/entities/story';
import { useActivityContent } from '@/entities/story-activity';
import { KidChoiceButton, KidCircleButton, KidScope, KidTopBar, kidColor, useKidScale } from '@/shared/ui';

import { useActivityQuestion } from '@/features/activity-question';
import { ActivitySaveError, useSaveStoryActivity } from '@/features/save-story-activity';

import { autoAdvanceMs, chatMessages, initialPreReadingState, isChatStage, MAX_PRE_READING_TEXT, MAX_PRE_READING_TURNS, preReadingPayload, preReadingReducer } from '../model/flow';
import { usePreReadingConversation } from '../model/use-pre-reading-conversation';
import { preReadingCopy, preReadingScript as script } from '../model/script';
import { ChatWindow } from './chat-window';
import { Backdrop, ClosingScene, DoneSparkles, PauseOverlay, TalkScene, TitleScene } from './scenes';

/**
 * 독서 전 활동(피그마 「수정안」 독서 전01~10). 표지를 보며 큐돌이와 한마디 나눈 뒤 책 읽기로 넘어간다.
 * 아이가 실제로 말한 내용을 확인한 뒤 표지와 앞 대화를 아는 큐돌이에게 보낸다.
 */
export function PreReadingPage() {
  const { storyId } = useParams<{ storyId: string }>();
  const { search } = useLocation();
  const { state: auth } = useAuth(); const { selectedChild } = useChildren();
  return <PreReadingActivity key={[storyId, search, auth.status === 'authenticated' ? auth.user.id : auth.status, selectedChild?.id].join(':')} />;
}

function PreReadingActivity() {
  const { storyId } = useParams<{ storyId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { search } = location;
  const exit = useActivityExit(true);
  const { k } = useKidScale();
  const { state: auth } = useAuth();
  const { children, selectedChild } = useChildren();
  const requestedChildId = new URLSearchParams(search).get('childId');
  const activityChild = requestedChildId ? children.find((child) => child.id === requestedChildId) : selectedChild;
  const [state, dispatch] = useReducer(preReadingReducer, initialPreReadingState);
  const [loaded, setLoaded] = useState<StoryCatalogEntry | null>(null);
  const { stage, paused } = state;
  const question = state.question;
  const generatedQuestion = useActivityQuestion({ storyId, activity: 'PRE_READING', topic: '', notes: [], slot: 'cover',
    participantKey: [auth.status === 'authenticated' ? auth.user.id : auth.status, activityChild?.id, search].join(':'),
    enabled: auth.status !== 'loading' && !paused && ['ask', 'prompt'].includes(stage),
    onQuestion: text => dispatch({ type: 'question', text }),
  });
  const opening = question || generatedQuestion.error || '표지를 살펴보며 이야깃거리를 찾고 있어…';
  // 첫 질문을 준비하는 동안(로딩 문구가 뜰 때)은 마이크를 누를 수 없다.
  const waitingQuestion = !question && !generatedQuestion.error;
  const params = new URLSearchParams(search);
  const conversation = usePreReadingConversation({
    storyId, question, state, dispatch,
    attribution: {
      childId: auth.status === 'authenticated' && auth.user.role === 'PARENT' ? activityChild?.id : undefined,
      lessonId: params.get('lessonId') ?? undefined,
      tutorStudentId: params.get('tutorStudentId') ?? undefined,
    },
  });

  const authReady = auth.status !== 'loading';
  useEffect(() => {
    // 이야기 상세와 같이 로그인 확인이 끝난 뒤에 불러온다(이용권 이야기가 익명 요청으로 막히지 않게).
    if (!storyId || !authReady) return;
    let cancelled = false;
    fetchStoryEntry(storyId)
      .then((story) => {
        if (!cancelled) setLoaded(story);
      })
      // 표지를 못 불러와도 활동은 그대로 진행한다. 표지 자리만 비워 둔다.
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [storyId, authReady]);

  // 다른 이야기로 바뀌었는데 앞 이야기 표지가 남아 보이지 않게 한다.
  const story = loaded && loaded.storyId === storyId ? loaded : null;
  // 안내 글은 DB 활동 문구(PRE_READING). 받기 전에는 기본 문구다.
  const content = useActivityContent(storyId);
  const copy = useMemo(() => preReadingCopy(content, { title: story?.title }), [content, story?.title]);

  useEffect(() => {
    const wait = paused ? null : autoAdvanceMs(stage);
    if (wait === null) return;
    const timer = setTimeout(() => dispatch({ type: 'tick' }), wait);
    return () => clearTimeout(timer);
  }, [stage, paused]);

  // 활동이 끝나면 선택한 아이와 나눈 대화를 저장하고 실패 시 다시 시도할 수 있게 한다.
  // 상세에서 고른 아이는 주소의 childId로 실려 온다.
  const activitySave = useSaveStoryActivity(storyId, 'PRE_READING', requestedChildId);
  const { save: saveActivity } = activitySave;
  useEffect(() => {
    if (stage === 'done') saveActivity(preReadingPayload(state, question));
  }, [stage, state, saveActivity, question]);

  const goLibrary = () => { conversation.cancel(); navigate(exit.path); };
  const startReading = () => {
    if (!storyId) return;
    conversation.cancel();
    const next = completedPreReadingNavigation(storyId, search, location.state);
    navigate(next.to, { state: next.state, replace: true });
  };
  const cover ={ coverUrl: story?.coverImageUrl ?? null, title: story?.title ?? null };
  const backdrop = stage === 'intro' ? 'start' : stage === 'done' ? 'done' : 'room';

  return (
    <KidScope style={styles.root}>
      <ActivitySaveError result={activitySave} />
      <Backdrop kind={backdrop} />
      {/* 화면이 시안 비율보다 넓으면 가운데 1920 폭 안에 장면을 둔다. */}
      <View style={[styles.stage, { maxWidth: k(1920) }]}>
        {stage === 'done' ? <DoneSparkles /> : null}

        {stage === 'intro' ? (
          <TitleScene
            title={copy.introTitle}
            guide={copy.introGuide}
            pose="reading"
            poseTop={27}
            ctaLabel={script.startLabel}
            onCta={() => dispatch({ type: 'start' })}
          />
        ) : null}

        {stage === 'ask' ? (
          <TalkScene line={opening} mic="idle" micDisabled={waitingQuestion} onMic={() => void conversation.startMic()} {...cover} />
        ) : null}
        {stage === 'prompt' ? (
          <TalkScene line={opening} mic="idle" micHint={script.micHint} micDisabled={waitingQuestion} onMic={() => void conversation.startMic()} {...cover} />
        ) : null}
        {stage === 'requesting' ? <TalkScene line="마이크를 준비하고 있어. 권한 안내가 뜨면 허용해 줘." {...cover} /> : null}
        {stage === 'listening' ? (
          <TalkScene line={conversation.partial || question || '네 말을 듣고 있어…'} mic="listening"
            micHint={conversation.reprompted ? '준비되면 편하게 이야기해 줘!' : script.listeningHint}
            onMic={() => void conversation.finishMic()} {...cover} />
        ) : null}
        {isChatStage(stage) ? <TalkScene {...cover} /> : null}

        {stage === 'closing1' ? (
          <ClosingScene line={copy.closing1} pose="agree" nextLabel="다음으로" onNext={() => dispatch({ type: 'next' })} />
        ) : null}
        {stage === 'closing2' ? (
          <ClosingScene line={copy.closing2} pose="guide" nextLabel="다음으로" onNext={() => dispatch({ type: 'next' })} />
        ) : null}

        {stage === 'done' ? (
          <TitleScene
            title={copy.doneTitle}
            guide={copy.doneGuide}
            pose="cheer"
            poseTop={71}
            ctaLabel={script.readLabel}
            onCta={startReading}
          />
        ) : null}

        <KidTopBar
          left={<KidCircleButton icon="home" label={exit.label} onPress={goLibrary} />}
          right={<KidCircleButton icon="pause" label="잠깐 멈추기" onPress={conversation.pause} />}
        />
        {['ask', 'prompt', 'requesting', 'listening'].includes(stage) ? (
          <View style={styles.alternatives}>
            {['ask', 'prompt'].includes(stage) ? <KidChoiceButton label={generatedQuestion.error ? '질문 다시 준비하기' : '다른 질문 보기'} disabled={generatedQuestion.loading} glyph="restart" tone="white" onPress={generatedQuestion.regenerate} /> : null}
            {stage === 'ask' || stage === 'prompt' ? <KidChoiceButton label="글로 쓰기" glyph="activity-reporter/icon-write" onPress={conversation.type} /> : null}
            <KidChoiceButton label="책 읽으러 가기" glyph="glyph-book" tone="white" onPress={conversation.stop} />
          </View>
        ) : null}
      </View>

      {isChatStage(stage) ? (
        <ChatWindow
          subtitle={question || '하고 싶은 이야기를 들려줘!'}
          messages={chatMessages(state)}
          footer={
            <View style={styles.chatActions}>
              {state.error ? <Text accessibilityLiveRegion="assertive" style={styles.error}>{state.error}</Text> : null}
              {stage === 'heard' || (stage === 'error' && state.draft) ? (
                <View style={styles.draft}>
                  <Text style={styles.hint}>{state.inputMode === 'VOICE' ? '이렇게 들었어. 맞으면 보내 줘! 틀린 말은 고칠 수 있어.' : '큐돌이에게 하고 싶은 말을 적어 줘.'}</Text>
                  <TextInput accessibilityLabel="큐돌이에게 보낼 말" value={state.draft}
                    onChangeText={text => dispatch({ type: 'edit', text })}
                    multiline maxLength={MAX_PRE_READING_TEXT} style={styles.input} />
                </View>
              ) : null}
              {state.turns.length >= MAX_PRE_READING_TURNS ? <Text style={styles.hint}>이제 책 속 이야기를 만나러 가 볼까?</Text> : null}
              <View style={styles.buttons}>
                {stage === 'heard' || (stage === 'error' && state.draft) ? (
                  <KidChoiceButton label={stage === 'error' ? '다시 보내기' : '보내기'} disabled={!state.draft.trim()} onPress={() => void conversation.submit()} />
                ) : null}
                {['heard', 'reply', 'error'].includes(stage) && !state.wantsToEnd && state.turns.length < MAX_PRE_READING_TURNS ? (
                  <>
                    <KidChoiceButton label={stage === 'reply' ? script.speakLabel : '다시 말하기'} icon="choice-speak" onPress={() => void conversation.startMic()} />
                    {stage !== 'heard' && !state.draft ? <KidChoiceButton label="글로 쓰기" glyph="activity-reporter/icon-write" onPress={conversation.type} /> : null}
                  </>
                ) : null}
                {state.wantsToEnd ? (
                  <KidChoiceButton label="책 읽으러 가기" glyph="glyph-book" tone="orange" onPress={conversation.stop} />
                ) : (
                  <KidChoiceButton label={script.stopLabel} icon="choice-stop" tone="orange" onPress={conversation.stop} />
                )}
              </View>
            </View>
          }
        />
      ) : null}

      {paused ? (
        <PauseOverlay>
          <KidChoiceButton label={script.resumeLabel} icon="choice-continue" onPress={() => dispatch({ type: 'resume' })} />
          <KidChoiceButton label={exit.label} tone="white" onPress={goLibrary} />
        </PauseOverlay>
      ) : null}
    </KidScope>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: kidColor.ivory, overflow: 'hidden' },
  stage: { flex: 1, width: '100%', alignSelf: 'center' },
  alternatives: { position: 'absolute', bottom: 16, left: 16, right: 16, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 16 },
  chatActions: { width: '100%', gap: 12 },
  draft: { gap: 8 },
  hint: { fontSize: 16, lineHeight: 24, fontWeight: '600', color: kidColor.neutral700, textAlign: 'center' },
  error: { fontSize: 16, lineHeight: 24, color: kidColor.neutral900, textAlign: 'center' },
  input: { minHeight: 60, maxHeight: 120, borderWidth: 2, borderColor: kidColor.purple300, borderRadius: 12, padding: 12, fontSize: 18, lineHeight: 26, color: kidColor.neutral900 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 16 },
});
