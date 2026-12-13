import { useTrialSession, useTrialCheckpoint } from '@/entities/trial-session';
import { useEffect, useMemo, useReducer, useState, type ReactNode } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

import { useAuth } from '@/entities/auth';
import { useQaSession, useQaCurrentStep } from '@/shared/qa';
import { preReadingQaState } from '../model/qa';
import { needsTrialGate } from '../model/trial-gate';
import { completedPreReadingNavigation, useActivityExit, useGoHome } from '@/features/reading-flow';
import { LaunchNotificationGate } from '@/features/launch-notification-gate';
import { useChildren } from '@/entities/child';
import { fetchStoryEntry, type StoryCatalogEntry } from '@/entities/story';
import { useActivityContent } from '@/entities/story-activity';
import { KidChoiceButton, KidMicButton, KidPillButton, KidScope, KidWebIconButton, KidWebTopBar, kidColor, useKidScale } from '@/shared/ui';
import { primeResponseAudio } from '@/shared/lib';

import { useActivityQuestion } from '@/features/activity-question';
import { ActivitySaveError, useSaveStoryActivity } from '@/features/save-story-activity';

import { autoAdvanceMs, canAskPreReadingHelp, chatMessages, PRE_READING_HELP_FALLBACK, PRE_READING_HELP_LABEL, preReadingHelpStep, guideLine, guideLineKey, guideSpeakerFor, MAX_PRE_READING_TEXT, MAX_PRE_READING_TURNS, preReadingPayload, preReadingReducer, shouldAutoSubmit, showsChatWindow } from '../model/flow';
import { useGuideVoice } from '@/features/narrate-story';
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
  const qa = useQaSession();
  const activity = <PreReadingActivity key={[storyId, search, auth.status === 'authenticated' ? auth.user.id : auth.status, selectedChild?.id].join(':')} />;
  if (!needsTrialGate(auth.status, Boolean(qa))) return activity;
  return <TrialGate storyId={storyId}>{activity}</TrialGate>;
}

/** 비로그인 무료 체험 앞 신청 양식. 뒤에는 이 책 표지를 흐리게 깐다. */
function TrialGate({ storyId, children }: { storyId?: string; children: ReactNode }) {
  const [story, setStory] = useState<{ coverUrl: string | null; title: string | null }>({ coverUrl: null, title: null });
  useEffect(() => {
    if (!storyId) return;
    let cancelled = false;
    fetchStoryEntry(storyId)
      .then((entry) => { if (!cancelled) setStory({ coverUrl: entry.coverImageUrl ?? null, title: entry.title ?? null }); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [storyId]);
  return (
    <LaunchNotificationGate backdrop={story.coverUrl ? { uri: story.coverUrl } : undefined} eyebrow={story.title ? `무료 체험 · ${story.title}` : '무료 체험'}>
      {children}
    </LaunchNotificationGate>
  );
}

function PreReadingActivity() {
  const trial = useTrialSession();
  const qa = useQaSession();
  const { storyId } = useParams<{ storyId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { search } = location;
  const exit = useActivityExit(true);
  const goHome = useGoHome(exit.home);
  const { k } = useKidScale();
  const { state: auth } = useAuth();
  const { children, selectedChild } = useChildren();
  const requestedChildId = new URLSearchParams(search).get('childId');
  const activityChild = requestedChildId ? children.find((child) => child.id === requestedChildId) : selectedChild;
  const [state, dispatch] = useReducer(preReadingReducer, trial?.read('PRE_READING', 'state', preReadingQaState(qa)) ?? preReadingQaState(qa));
  useTrialCheckpoint('PRE_READING', { state });
  const [loaded, setLoaded] = useState<StoryCatalogEntry | null>(null);
  const { stage, paused } = state;
  useQaCurrentStep('before', stage);
  const question = state.question;
  // 표지 질문을 읽어 줄 큐돌이 목소리. 서버가 질문과 함께 알려 준다(예전 서버는 없어서 글만 보인다).
  const [voice, setVoice] = useState<string | null>(null);
  const generatedQuestion = useActivityQuestion({ record: { sessionId: trial?.sessionId('PRE_READING') }, storyId, activity: 'PRE_READING', topic: '', notes: [], slot: 'cover',
    participantKey: [auth.status === 'authenticated' ? auth.user.id : auth.status, activityChild?.id, search].join(':'),
    enabled: auth.status !== 'loading' && !paused && ['ask', 'prompt'].includes(stage),
    onQuestion: (text, speakerId) => {
      dispatch({ type: 'question', text });
      if (speakerId) setVoice(speakerId);
    },
  });
  const opening = question || generatedQuestion.error || '표지를 살펴보며 이야깃거리를 찾고 있어…';
  // 첫 질문을 준비하는 동안(로딩 문구가 뜰 때)은 마이크를 누를 수 없다.
  const waitingQuestion = !question && !generatedQuestion.error;
  const params = new URLSearchParams(search);
  const conversation = usePreReadingConversation({
    storyId, question, state, dispatch, voiceSpeakerId: voice,
    attribution: {
      childId: auth.status === 'authenticated' && auth.user.role === 'PARENT' ? activityChild?.id : undefined,
      lessonId: params.get('lessonId') ?? undefined,
      tutorStudentId: params.get('tutorStudentId') ?? undefined,
    },
  });

  // 말로 한 대답은 받아 적은 그대로 바로 보낸다. 예전의 "이렇게 들었어, 맞으면 보내 줘" 확인 단계는 뺐다.
  const { submit } = conversation;
  // 도와줘(QA 12-11). 아이 말풍선에 '도와줘'를 띄우고 큐돌이가 지금 질문을 쉽게 바꿔 묻거나 질문 예시를 들려준다.
  const askHelp = () => {
    if (!canAskPreReadingHelp(state)) return;
    const step = preReadingHelpStep(state);
    dispatch({ type: 'help' });
    void conversation.help(step, PRE_READING_HELP_FALLBACK, PRE_READING_HELP_LABEL);
  };
  const autoSubmit = shouldAutoSubmit(state);
  useEffect(() => {
    if (autoSubmit) void submit();
  }, [autoSubmit, submit]);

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

  // 큐돌이가 화면의 안내 한 줄을 소리 내 읽는다. 시작 안내, 표지 질문, 마무리 두 줄, 완료 안내다.
  // 장면이 바뀌거나 마이크를 켜거나 멈추면 읽기도 멈춘다. 마무리 장면은 읽는 동안 넘어가지 않고 다 읽으면 짧게 쉬고 넘어간다.
  // 목소리는 질문과 함께 온 서버 값이 먼저고, 아직 없으면(시작 안내, 옛 서버) 이야기의 큐돌이 캐스트를 쓴다.
  const guide = guideLine(stage, copy, question);
  const { speaking: guideSpeaking, finished: guideFinished } = useGuideVoice({
    storyId, speakerId: voice ?? guideSpeakerFor(storyId), text: guide, lineKey: guideLineKey(stage, guide), active: !paused && !!guide,
  });

  useEffect(() => {
    const wait = paused ? null : autoAdvanceMs(stage, { speaking: guideSpeaking, finished: guideFinished });
    if (wait === null) return;
    const timer = setTimeout(() => dispatch({ type: 'tick' }), wait);
    return () => clearTimeout(timer);
  }, [stage, paused, guideSpeaking, guideFinished]);

  // 활동이 끝나면 선택한 아이와 나눈 대화를 저장하고 실패 시 다시 시도할 수 있게 한다.
  // 상세에서 고른 아이는 주소의 childId로 실려 온다.
  const activitySave = useSaveStoryActivity(storyId, 'PRE_READING', requestedChildId);
  const { save: saveActivity } = activitySave;
  useEffect(() => {
    if (stage === 'done') saveActivity(preReadingPayload(state, question));
  }, [stage, state, saveActivity, question]);

  const leave = () => { conversation.cancel(); goHome(); };
  const startReading = () => {
    if (!storyId) return;
    conversation.cancel();
    const next = completedPreReadingNavigation(storyId, search, location.state);
    navigate(next.to, { state: next.state, replace: true });
  };
  // 글로 쓰는 중이거나 보내기에 실패해서 아이가 직접 고쳐 보낼 수 있을 때만 입력칸을 보인다.
  const editingDraft = (stage === 'heard' && state.inputMode === 'TEXT') || (stage === 'error' && Boolean(state.draft));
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
            guideOnDesk
            ctaLabel={script.startLabel}
            onCta={() => {
              // 이 누름으로 소리를 열어 둔다. 질문 음성은 몇 초 뒤 도착해서 그때는 사용자 동작이 아니다.
              primeResponseAudio();
              dispatch({ type: 'start' });
            }}
          />
        ) : null}

        {stage === 'ask' ? (
          <TalkScene line={opening} mic="idle" micDisabled={waitingQuestion} onMic={() => void conversation.startMic()} {...cover} />
        ) : null}
        {stage === 'prompt' ? (
          <TalkScene line={opening} mic="idle" micHint={script.micHint} micDisabled={waitingQuestion} onMic={() => void conversation.startMic()} {...cover} />
        ) : null}
        {stage === 'requesting' && !state.chatOpen ? <TalkScene line="마이크를 준비하고 있어. 권한 안내가 뜨면 허용해 줘." {...cover} /> : null}
        {stage === 'listening' && !state.chatOpen ? (
          <TalkScene line={conversation.partial || question || '네 말을 듣고 있어…'} mic="listening"
            micHint={conversation.reprompted ? '준비되면 편하게 이야기해 줘!' : script.listeningHint}
            onMic={() => void conversation.finishMic()} {...cover} />
        ) : null}
        {showsChatWindow(state) ? <TalkScene {...cover} /> : null}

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

        <KidWebTopBar
          // 홈 버튼 하나만 둔다. 누르면 바로 나가지 않고 이어 하기 / 나가기 덮개를 띄운다.
          // 예전엔 홈(바로 나감)과 일시정지(덮개)가 따로 있어 차이를 알기 어려웠다(QA 12-02).
          left={<KidWebIconButton icon="home" label={exit.home.label} onPress={conversation.pause} />}
        />
        {['ask', 'prompt', 'requesting', 'listening'].includes(stage) && !state.chatOpen ? (
          <View style={styles.alternatives}>
            {['ask', 'prompt'].includes(stage) ? <KidChoiceButton label={generatedQuestion.error ? '질문 다시 준비하기' : '다른 질문 보기'} disabled={generatedQuestion.loading} glyph="restart" tone="white" onPress={generatedQuestion.regenerate} /> : null}
            {stage === 'ask' || stage === 'prompt' ? <KidChoiceButton label="글로 쓰기" glyph="activity-reporter/icon-write" onPress={conversation.type} /> : null}
            {canAskPreReadingHelp(state) ? <KidChoiceButton label="도와줘!" tone="white" onPress={askHelp} /> : null}
            <KidChoiceButton label="책 읽으러 가기" glyph="glyph-book" tone="white" onPress={conversation.stop} />
          </View>
        ) : null}
      </View>

      {showsChatWindow(state) ? (
        <ChatWindow
          subtitle={question || '하고 싶은 이야기를 들려줘!'}
          messages={stage === 'listening' && conversation.partial
            ? [...chatMessages(state), { key: 'partial', role: 'me', text: conversation.partial, pending: true }]
            : chatMessages(state)}
          footer={
            <View style={styles.chatActions}>
              {state.error ? <Text accessibilityLiveRegion="assertive" style={styles.error}>{state.error}</Text> : null}
              {stage === 'requesting' ? <Text style={styles.hint}>마이크를 준비하고 있어. 권한 안내가 뜨면 허용해 줘.</Text> : null}
              {stage === 'listening' ? (
                <View style={styles.listening}>
                  <KidMicButton listening onPress={() => void conversation.finishMic()} />
                  <Text style={styles.hint}>{conversation.reprompted ? '준비되면 편하게 이야기해 줘!' : script.listeningHint}</Text>
                </View>
              ) : null}
              {editingDraft ? (
                <View style={styles.draft}>
                  <Text style={styles.hint}>{state.inputMode === 'VOICE' ? '보내지 못했어. 고칠 말이 있으면 고쳐서 다시 보내 줘.' : '큐돌이에게 하고 싶은 말을 적어 줘.'}</Text>
                  <TextInput accessibilityLabel="큐돌이에게 보낼 말" value={state.draft}
                    onChangeText={text => dispatch({ type: 'edit', text })}
                    multiline maxLength={MAX_PRE_READING_TEXT} style={styles.input} />
                </View>
              ) : null}
              {state.turns.length >= MAX_PRE_READING_TURNS ? <Text style={styles.hint}>이제 책 속 이야기를 만나러 가 볼까?</Text> : null}
              <View style={styles.buttons}>
                {editingDraft ? (
                  <KidChoiceButton label={stage === 'error' ? '다시 보내기' : '보내기'} disabled={!state.draft.trim()} onPress={() => void conversation.submit()} />
                ) : null}
                {(stage === 'reply' || stage === 'error' || (stage === 'heard' && state.inputMode === 'TEXT')) && !state.wantsToEnd && state.turns.length < MAX_PRE_READING_TURNS ? (
                  <>
                    <KidChoiceButton label={stage === 'reply' ? script.speakLabel : '다시 말하기'} icon="choice-speak" onPress={() => void conversation.startMic()} />
                    {stage !== 'heard' && !state.draft ? <KidChoiceButton label="글로 쓰기" glyph="activity-reporter/icon-write" onPress={conversation.type} /> : null}
                    {canAskPreReadingHelp(state) ? <KidChoiceButton label="도와줘!" tone="white" onPress={askHelp} /> : null}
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
          <KidPillButton label={script.resumeLabel} tone="purple" arrow onPress={() => dispatch({ type: 'resume' })} />
          <KidPillButton label={exit.home.label} tone="white" onPress={leave} />
        </PauseOverlay>
      ) : null}
    </KidScope>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, minHeight: 0, backgroundColor: kidColor.ivory, overflow: 'hidden' },
  stage: { flex: 1, minHeight: 0, width: '100%', alignSelf: 'center' },
  alternatives: { position: 'absolute', bottom: 16, left: 16, right: 16, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 16 },
  chatActions: { width: '100%', gap: 12 },
  draft: { gap: 8 },
  listening: { alignItems: 'center', gap: 8 },
  hint: { fontSize: 16, lineHeight: 24, fontWeight: '600', color: kidColor.neutral700, textAlign: 'center' },
  error: { fontSize: 16, lineHeight: 24, color: kidColor.neutral900, textAlign: 'center' },
  input: { minHeight: 60, maxHeight: 120, borderWidth: 2, borderColor: kidColor.purple300, borderRadius: 12, padding: 12, fontSize: 18, lineHeight: 26, color: kidColor.neutral900 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 16 },
});
