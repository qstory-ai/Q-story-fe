import { useTrialSession, useTrialCheckpoint } from '@/entities/trial-session';
import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

import { useAuth } from '@/entities/auth';
import { useQaSession, useQaCurrentStep } from '@/shared/qa';
import { reporterQaState } from '../model/qa';
import { readingPlayerPath, useActivityExit, useGoHome } from '@/features/reading-flow';
import { useChildren } from '@/entities/child';
import { credentialTemplate } from '@/entities/credential';
import { activityGuideVoice, generateReporterHints, getReporterTopics, summarizeReporterText, type ReporterTopic } from '@/entities/story-activity';
import { useActivityParticipant } from '@/features/activity-participant';
import { downloadActivityWork, SavedActivities, useActivityWork } from '@/features/activity-work';
import { useGuideVoice, useLoadingGuideVoice } from '@/features/narrate-story';
import { NO_SPEECH_REPROMPT_COPY, useActivityConversation, type ActivityConversationAction } from '@/features/record-question';
import { ActivitySaveError, useSaveStoryActivity } from '@/features/save-story-activity';
import { confirmedTurns, initialWorkshopState, workshopHistory, workshopReducer } from '@/widgets/activity-workshop';
import { CredentialPhoto, CredentialPhotoStatus, useCredentialPhoto } from '@/widgets/credential';
import { KID_BUDDY_NAME, KidScope, kidAsset, kidColor, kidPauseOverlayStyle, useKidScale } from '@/shared/ui';

import {
  guestArt, guestIntro, guestPortrait, licenseCard, topicArt, loadingScript, passCard, pauseScript, photoScript, reporterArt, reporterScripts,
} from '../model/script';
import {
  asInterviewQuestion, interviewNotes, noteKey, notesToSummarize, reporterNotes, reporterPayload, reporterReducer, restoredReporterState, savedPaper, summarizedNotes,
  type ThoughtRecap,
} from '../model/steps';
import { DoneScreen, NewspaperScreen, WritingScreen } from './article-screens';
import { BuddyChoiceCard } from './buddy-card';
import { InterviewStage, type HintState } from './interview-stage';
import { PressCardScreen } from './press-card-screen';
import { PassPhotoScreen } from './press-photo';
import { ReporterScriptsContext } from './reporter-scripts';
import { PhotoBackdrop, ReporterChoiceButton, ReporterShell, kidText } from './reporter-parts';
import { GuestPickScreen, TopicScreen } from './select-screens';
import { ThoughtScreen } from './thought-screen';
import { paperNarration } from '../model/paper-narration';
import { topicVoiceLine } from '../model/topic-voice';

/**
 * 독후활동 「꼬마 기자단」(피그마 수정안 1184:2986).
 * 화면 순서는 reporterReducer, 인터뷰 대화는 공통 workshopReducer가 맡는다.
 * 인물의 첫 인사는 고정 문구(궁금한 건 뭐든 물어봐)이고 힌트 · 신문 글은 서버가 AI로 만들며, 대화와 결과는 같은 sessionId로 서버 원장과 activity_work에 남는다.
 */
export function ActivityReporterPage() {
  const { storyId } = useParams<{ storyId: string }>();
  const { search } = useLocation();
  const { state: auth } = useAuth();
  const { selectedChild } = useChildren();
  const userId = auth.status === 'authenticated' ? auth.user.id : auth.status;
  return <ReporterActivity key={[storyId, search, userId, selectedChild?.id].join(':')} />;
}

const EMPTY_HINT: HintState = { loading: false, hints: [], error: '' };
/** 요약은 기다리지 않아도 되는 덧붙임이라 힌트(20초)보다 짧게 끊는다. */
const SUMMARY_TIMEOUT_MS = 12_000;
/** 취재거리 카드는 서버가 AI로 고르느라 오래 걸릴 수 있다. 한 번에 이만큼 기다리고, 실패하면 한 번 더 받는다. */
const TOPIC_TIMEOUT_MS = 45_000;

function ReporterActivity() {
  const qa = useQaSession();
  const trial = useTrialSession();
  const [initial] = useState(() => reporterQaState(qa, initialWorkshopState));
  const { storyId } = useParams<{ storyId: string }>();
  const navigate = useNavigate();
  const { search } = useLocation();
  const { state: auth } = useAuth();
  const { children, selectedChild } = useChildren();
  const participant = useActivityParticipant(search);
  const name = participant.name?.trim() || (participant.isGroup ? '우리' : '꼬마');
  const reporter = `${name} 기자`;

  const params = useMemo(() => new URLSearchParams(search), [search]);
  const requestedChildId = params.get('childId');
  const child = requestedChildId ? children.find(value => value.id === requestedChildId) : selectedChild;
  const attribution = useMemo(() => ({
    childId: auth.status === 'authenticated' && auth.user.role === 'PARENT' ? child?.id : undefined,
    tutorStudentId: params.get('tutorStudentId') ?? undefined,
    lessonId: params.get('lessonId') ?? undefined,
  }), [auth, child?.id, params]);

  const [state, dispatch] = useReducer(reporterReducer, restoredReporterState(trial?.read('REPORTER', 'state', initial.state) ?? initial.state));
  const photoStorage = useCredentialPhoto({ child: attribution.childId ? child : null,
    tutorStudentId: attribution.tutorStudentId, lessonId: attribution.lessonId });
  const autoPhoto = state.screen === 'pass' && !state.passIssued && !state.photo ? photoStorage.photo : null;
  const waitingProfilePhoto = state.screen === 'pass' && !state.passIssued
    && (photoStorage.loading || photoStorage.status === 'load-error' || Boolean(autoPhoto));
  useEffect(() => {
    if (autoPhoto) dispatch({ type: 'photo', uri: autoPhoto });
  }, [autoPhoto]);
  const [workshop, dispatchWorkshop] = useReducer(workshopReducer, trial?.read('REPORTER', 'workshop', initial.workshop) ?? initial.workshop);
  useQaCurrentStep('reporter', state.screen, 0, `${state.screen}:${workshop.stage}`);
  useTrialCheckpoint('REPORTER', { state, workshop });
  const work = useActivityWork(storyId, 'REPORTER', initial.work);
  const { context, sessionId } = work;
  // 화면 글은 activity-context로 받은 DB 활동 문구(REPORTER). 받기 전에는 기본 문구다.
  const scripts = useMemo(() => reporterScripts(context?.content), [context?.content]);
  const { doneScript, interviewScript, paperScript, requestScript } = scripts;
  // 안내자 큐돌이는 책 속 인물이 아니라 인터뷰 대상에서 뺀다. 서버도 거르지만 예전 서버 응답을 위해 한 번 더 거른다.
  const people = useMemo(
    () => (context?.characters ?? []).filter(person => person.name !== KID_BUDDY_NAME && !person.id.endsWith('-GUIDE')),
    [context?.characters],
  );
  const guestName = people.find(person => person.id === state.guest)?.name ?? work.work?.paper?.guestName ?? '';
  const title = context?.title ?? '';
  const coverUrl = context?.coverImageUrl ?? null;
  const interviews = useMemo(() => interviewNotes(workshop.turns), [workshop.turns]);

  // 취재 노트 한 줄 요약(2차 수정안 31). 답을 들을 때마다 뒤에서 서버에 줄여 달라고 하고, 오기 전이나 실패하면 답 그대로 보인다.
  const [noteSummaries, setNoteSummaries] = useState<Record<string, string>>({});
  const requestedNotes = useRef(new Set<string>());
  const summaryRequests = useRef(new Set<AbortController>());
  useEffect(() => {
    if (!storyId || !state.guest) return;
    for (const note of notesToSummarize(interviews, requestedNotes.current)) {
      const key = noteKey(note);
      requestedNotes.current.add(key);
      const controller = new AbortController();
      summaryRequests.current.add(controller);
      const timer = setTimeout(() => controller.abort(), SUMMARY_TIMEOUT_MS);
      summarizeReporterText(storyId, { selection: state.guest, kind: 'NOTE', question: note.question, text: note.answer, sessionId }, controller.signal)
        .then(summary => { if (summary) setNoteSummaries(current => ({ ...current, [key]: summary })); })
        .catch(() => undefined)
        .finally(() => { clearTimeout(timer); summaryRequests.current.delete(controller); });
    }
  }, [interviews, storyId, state.guest, sessionId]);
  useEffect(() => {
    const requests = summaryRequests.current;
    return () => requests.forEach(controller => controller.abort());
  }, []);
  const notes = useMemo(() => summarizedNotes(interviews, noteSummaries), [interviews, noteSummaries]);

  // 기자의 생각 되짚기(2차 수정안 32). 말로 들려준 생각을 받아 적으면 서버가 큐돌이 말로 줄인다.
  // 받아 적은 화면에 들어올 때 한 번만 묻고, 다시 말하거나 화면을 떠나면 지운다. 실패하면 고쳐 쓰는 칸이 그대로 나온다.
  const heardThought = state.screen === 'thought' && workshop.stage === 'heard' && workshop.inputMode === 'VOICE' ? workshop.draft.trim() : '';
  const [recap, setRecap] = useState<ThoughtRecap | null>(null);
  if (heardThought && !recap) setRecap({ source: heardThought, status: 'loading', text: '' });
  if (!heardThought && recap) setRecap(null);
  const recapSource = recap?.status === 'loading' ? recap.source : '';
  useEffect(() => {
    if (!recapSource || !storyId || !state.guest) return;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), SUMMARY_TIMEOUT_MS);
    const settle = (text: string | null) => setRecap(current => current?.source !== recapSource || current.status !== 'loading' ? current
      : { ...current, status: text ? 'ready' : 'manual', text: text ?? '' });
    summarizeReporterText(storyId, { selection: state.guest, kind: 'THOUGHT', text: recapSource, sessionId }, controller.signal)
      .then(settle, () => settle(null))
      .finally(() => clearTimeout(timer));
    return () => { clearTimeout(timer); controller.abort(); };
  }, [recapSource, storyId, state.guest, sessionId]);

  // 첫 인사는 고른 취재거리로 연다(QA 12-03). 기획이 정한 카드 문구가 있으면 그대로 쓰고, 없으면 주제 이름을 넣은 기본 인사다.
  // 예시 질문은 도와줘(힌트)에서만 받는다(2026-12-01 피드백). 그다음은 인물의 답이 이어서 말을 건다.
  const needsGreeting = state.screen === 'interview' && workshop.stage === 'ask' && workshop.turns.length === 0 && !workshop.question && Boolean(guestName);
  useEffect(() => {
    if (!needsGreeting) return;
    const text = state.opening || (state.angle ? interviewScript.topicGreeting(state.angle, reporter) : interviewScript.greeting(guestName, reporter));
    dispatchWorkshop({ type: 'question', text });
  }, [needsGreeting, guestName, reporter, interviewScript, state.opening, state.angle]);

  // 인터뷰 화면에서 받아 적은 말은 질문 꼴로 다듬는다(QA 12-02, 마침표가 이상하게 찍히고 물음표가 없었다).
  const interviewing = state.screen === 'interview';
  const dispatchConversation = useCallback((action: ActivityConversationAction) => dispatchWorkshop(
    interviewing && action.type === 'transcribed' ? { ...action, text: asInterviewQuestion(action.text) } : action,
  ), [interviewing]);
  const conversation = useActivityConversation({
    storyId, activity: 'REPORTER', speakerId: state.guest || undefined,
    voiceSpeakerId: state.guest || activityGuideVoice(context),
    workshop: { topic: workshop.topic, notes: confirmedTurns(workshop).map(turn => turn.child) },
    history: workshopHistory(workshop),
    state: workshop, dispatch: dispatchConversation,
    canSpeak: state.screen === 'thought' || workshop.turns.length < 8,
    attribution, sessionId, autoSubmitVoice: interviewing && !state.overlay,
  });

  const save = useSaveStoryActivity(storyId, 'REPORTER', requestedChildId);
  const { save: saveActivity } = save;
  const savedWork = useRef(false);
  useEffect(() => {
    if (state.screen !== 'done' || state.savedView || !work.work || savedWork.current) return;
    savedWork.current = true;
    saveActivity(reporterPayload(state, work.work, sessionId));
  }, [state, work.work, sessionId, saveActivity]);

  // 마지막 화면에 오면 세션을 마친다. 서버가 이때 기사 PDF를 보호자 메일로 보낸다. 다시 보기(savedView)는 보내지 않는다.
  const { finish } = work;
  const hasWork = Boolean(work.work);
  useEffect(() => {
    if (state.screen === 'done' && !state.savedView && hasWork && !initial.work) void finish();
  }, [state.screen, state.savedView, hasWork, finish, initial.work]);

  // 기사 만들기. 화면에 들어올 때 한 번 요청하고, 실패하면 다시 만들기로만 또 보낸다.
  const { generate } = work;
  const startWriting = useCallback(() => {
    void generate(reporterNotes(workshop.turns), { selection: state.guest, thought: state.thought, owner: reporter, ...attribution });
  }, [generate, workshop.turns, state.guest, state.thought, reporter, attribution]);
  const writingStarted = useRef(false);
  useEffect(() => {
    if (state.screen !== 'writing') { writingStarted.current = false; return; }
    if (writingStarted.current) return;
    writingStarted.current = true;
    startWriting();
  }, [state.screen, startWriting]);

  // 힌트. 덮개를 열 때마다 이 세션의 인터뷰를 보고 서버가 새로 만든다.
  const [hint, setHint] = useState<HintState>(EMPTY_HINT);
  const hintRequest = useRef<AbortController | null>(null);
  const loadHints = useCallback(() => {
    if (!storyId || !state.guest) return;
    hintRequest.current?.abort();
    const controller = new AbortController();
    hintRequest.current = controller;
    setHint({ loading: true, hints: [], error: '' });
    const timer = setTimeout(() => controller.abort(), 20_000);
    generateReporterHints(storyId, state.guest, sessionId, controller.signal, state.angle)
      .then(hints => { if (hintRequest.current === controller) setHint({ loading: false, hints, error: '' }); })
      .catch((failure: unknown) => {
        if (hintRequest.current === controller) setHint({ loading: false, hints: [], error: failure instanceof Error && !controller.signal.aborted ? failure.message : '힌트를 준비하지 못했어. 다시 받아 볼까?' });
      })
      .finally(() => clearTimeout(timer));
  }, [storyId, state.guest, state.angle, sessionId]);
  useEffect(() => () => hintRequest.current?.abort(), []);

  // 취재거리(2차 수정안 23-2). 고르기 화면에 들어오면 서버에 카드 세 장을 요청한다.
  // 기획 카드가 있는 이야기도 서버가 20초 넘게 걸릴 때가 있어, 예전처럼 화면이 인물 기본 카드(「두두의 이야기」)로 바꾸면
  // 기획 카드를 영영 못 본다(QA 12-15). 그래서 한 번에 넉넉히 기다리고, 실패하면 한 번 더 받은 뒤, 그래도 안 되면 다시 받기 버튼을 보인다.
  // 서버가 답은 했는데 쓸 카드가 하나도 없을 때만 인물 기본 카드를 만든다.
  // 받은 카드는 요청 키(이야기 · 인물 목록 · 다시 받기 횟수)와 함께 둔다. 키가 다르면 아직 받는 중이다.
  const peopleKey = people.map(person => person.id).join(',');
  const [topicRetry, setTopicRetry] = useState(0);
  const topicKey = state.screen === 'who' && storyId && context ? `${storyId}:${peopleKey}:${topicRetry}` : '';
  const [topics, setTopics] = useState<{ key: string; list: ReporterTopic[]; failed?: boolean }>({ key: '', list: [] });
  const [pick, setPick] = useState<{ key: string; index: number }>({ key: '', index: -1 });
  const topicReady = Boolean(topicKey) && topics.key === topicKey;
  const topicList = topicReady ? topics.list : [];
  const topicFailed = topicReady && Boolean(topics.failed);
  const topicPick = pick.key === topicKey ? pick.index : -1;
  // 인물이 둘인 카드(헨젤과 그레텔)를 고르면 누구를 인터뷰할지 한 번 더 묻는다(피그마 03). topic은 고른 카드, index는 고른 인물이다.
  const [pair, setPair] = useState<{ key: string; topic: number; index: number } | null>(null);
  const pairTopic = pair && pair.key === topicKey ? topicList[pair.topic] : undefined;
  const pairGuests = pairTopic?.guests ?? [];
  useEffect(() => {
    if (!topicKey || !storyId) return;
    let cancelled = false;
    let controller: AbortController | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const fallback = (): ReporterTopic[] => people.slice(0, 3).map(person => ({
      guestId: person.id, guestName: person.name, title: scripts.topicScript.fallbackTitle(person.name),
      description: guestIntro(person, scripts.whoScript.description(title)),
    }));
    const usable = (list: ReporterTopic[]) => list.flatMap((topic): ReporterTopic[] => {
      // 인터뷰할 수 없는 인물은 뺀다. 둘인 카드에서 하나만 남으면 그 인물 카드로 쓴다.
      const guests = topic.guests?.filter(guest => people.some(person => person.id === guest.id));
      if (guests && guests.length > 1) return [{ ...topic, guestId: guests[0].id, guests }];
      if (guests?.length === 1) return [{ ...topic, guestId: guests[0].id, guestName: guests[0].name, guests: undefined }];
      return people.some(person => person.id === topic.guestId) ? [{ ...topic, guests: undefined }] : [];
    });
    const attempt = (left: number) => {
      controller = new AbortController();
      const current = controller;
      timer = setTimeout(() => current.abort(), TOPIC_TIMEOUT_MS);
      getReporterTopics(storyId, current.signal)
        .then(list => {
          if (cancelled) return;
          const cards = usable(list);
          setTopics({ key: topicKey, list: cards.length ? cards : fallback() });
        }, () => {
          if (cancelled) return;
          if (left > 0) attempt(left - 1);
          else setTopics({ key: topicKey, list: [], failed: true });
        })
        .finally(() => clearTimeout(timer));
    };
    attempt(1);
    return () => { cancelled = true; clearTimeout(timer); controller?.abort(); };
    // 카드는 topicKey가 바뀔 때만 다시 받는다(people 배열과 문구는 매번 새로 만들어진다).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topicKey]);

  const exit = useActivityExit();
  const goHome = useGoHome(exit.home);
  const location = useLocation();
  const goLibrary = () => { conversation.cancel(); work.cancel(); hintRequest.current?.abort(); navigate(exit.path); };
  /** 홈 버튼·덮개의 나가기. 비로그인 체험은 홈페이지로, 그 밖에는 goLibrary와 같은 곳으로 간다. */
  const leaveHome = () => { conversation.cancel(); work.cancel(); hintRequest.current?.abort(); goHome(); };
  const pause = () => { work.pause(); conversation.pause(); };
  const chrome = { onHome: leaveHome, onPause: pause };
  // 듣는 중 말풍선 글. 받아 적은 말이 있으면 그것을, 한참 말이 없으면 다시 묻는 말을 보인다.
  const heard = conversation.partial || (conversation.reprompted ? NO_SPEECH_REPROMPT_COPY : '');
  const mic = () => { if (workshop.stage === 'listening') void conversation.finishMic(); else void conversation.startMic(); };
  const editDraft = (text: string) => dispatchWorkshop({ type: 'edit', text });
  const guideVoice = activityGuideVoice(context);
  const pass = passCard(credentialTemplate(work.context?.credentials, 'REPORTER', 'PASS'), reporter, title, guestName, participant.name?.trim() ?? '');
  const license = work.work?.paper ? licenseCard(work.work.credential, reporter, { title: work.work.title, ...work.work.paper }) : null;
  // 안내는 큐돌이, 인터뷰 첫 인사는 고른 인물 목소리다. 사진·생각 확인은 각 화면의 실제 문구를 읽는다.
  // 주제 카드를 누르면 그 카드의 인물·제목·설명을 읽는다. 로봇 활동 고르기와 같다(QA 12-13).
  const pickedTopic = topicList[topicPick];
  const pickedGuest = pickedTopic ? pickedTopic.guestName || people.find(person => person.id === pickedTopic.guestId)?.name || '' : '';
  const pickedPair = pairGuests[pair?.index ?? -1];
  const pickedTopicLine = pairTopic
    ? pickedPair ? topicVoiceLine({ title: pickedPair.name, description: guestIntro(pickedPair, '') }, '') : scripts.whoScript.title
    : topicVoiceLine(pickedTopic, pickedGuest ? scripts.topicScript.tag(pickedGuest) : '');
  const greeting = state.screen === 'interview' && workshop.stage === 'ask' && workshop.turns.length === 0 ? workshop.question : '';
  const voiceLine = state.overlay ? state.overlay === 'finish' ? scripts.finishScript.text : ''
    : state.screen === 'request' ? requestScript(title).text
    : state.screen === 'who' ? pickedTopicLine || scripts.topicScript.title
    : greeting ? greeting
    : state.screen === 'writing' ? work.status === 'error' ? work.error || scripts.writingScript.failed : ''
    : state.screen === 'license' && license ? `${license.screenTitle} ${license.guide}`
    : state.screen === 'done' ? `${doneScript.title} ${doneScript.guide(reporter, save.status)}` : '';
  // 신문을 만드는 동안의 안내는 따로 읽는다. 신문이 일찍 와도 안내를 다 들려준 뒤(최대 10초) 넘어간다(QA 12-07).
  const writingVoice = useLoadingGuideVoice({
    storyId, speakerId: guideVoice, text: scripts.writingScript.guide(reporter).replaceAll('\n', ' '),
    loading: state.screen === 'writing' && work.status !== 'ready' && work.status !== 'error',
    active: !state.overlay && !state.savedView && !workshop.paused && !work.reading,
  });
  const writingHolding = writingVoice.holding;
  // 신문이 오면 단계 표시가 다 찬 것을 잠깐 보여 주고 넘어간다.
  useEffect(() => {
    if (state.screen !== 'writing' || work.status !== 'ready' || writingHolding) return;
    const timer = setTimeout(() => dispatch({ type: 'generated' }), 700);
    return () => clearTimeout(timer);
  }, [state.screen, work.status, writingHolding]);
  useGuideVoice({
    storyId, speakerId: greeting && !state.overlay ? state.guest || guideVoice : guideVoice,
    text: voiceLine.replaceAll('\n', ' '), lineKey: `${state.screen}:${state.overlay}:${voiceLine}`,
    active: Boolean(voiceLine) && !state.savedView && !workshop.paused && !work.reading
      && !['listening', 'requesting', 'transcribing', 'thinking'].includes(workshop.stage),
  });

  let screen: ReactNode = null;
  if (!context && state.screen !== 'paper') {
    screen = (
      <ReporterShell label={loadingScript.context} background={kidColor.neutral900} backdrop={<PhotoBackdrop uri={kidAsset(reporterArt.requestBackdrop)} blur={10} />} onHome={leaveHome}>
        <LoadingCard text={work.contextError || loadingScript.context} onRetry={work.contextError ? work.retryContext : undefined} />
      </ReporterShell>
    );
  } else if (state.screen === 'request') {
    screen = (
      <ReporterShell label={requestScript(title).eyebrow} background={kidColor.neutral900} backdrop={<PhotoBackdrop uri={kidAsset(reporterArt.requestBackdrop)} />} {...chrome}>
        <BuddyChoiceCard script={requestScript(title)} onPrimary={() => dispatch({ type: 'next' })}
          onSecondary={() => { if (storyId) navigate(readingPlayerPath(storyId, search, location.state), { state: location.state }); else goLibrary(); }} />
        <View style={styles.saved} pointerEvents="box-none">
          <SavedActivities storyId={storyId} activity="REPORTER" onOpen={(value, payload) => {
            if (!savedPaper(value)) return;
            work.open(value);
            dispatch({ type: 'openSaved', guest: typeof payload.selection === 'string' ? payload.selection : '', thought: typeof payload.thought === 'string' ? payload.thought : '' });
          }} />
        </View>
      </ReporterShell>
    );
  } else if (waitingProfilePhoto) {
    screen = (
      <ReporterShell label={loadingScript.photo} background={kidColor.neutral900} backdrop={<PhotoBackdrop uri={kidAsset(reporterArt.requestBackdrop)} blur={10} />} {...chrome}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: kidColor.ivory, padding: 24 }}><CredentialPhotoStatus value={photoStorage} /></View>
      </ReporterShell>
    );
  } else if (state.screen === 'pass') {
    screen = <PassPhotoScreen storyId={storyId} speakerId={guideVoice} paused={workshop.paused} script={pass} owner={reporter} photo={state.photo}
      issued={state.passIssued} retaking={state.retaking} storage={photoStorage}
      onPhoto={uri => { dispatch({ type: 'photo', uri }); void photoStorage.save(uri); }} onIssueWithoutPhoto={() => dispatch({ type: 'issuePass' })}
      onRetake={() => dispatch({ type: 'retakePhoto' })} onNext={() => dispatch({ type: 'next' })} {...chrome} />;
  } else if (state.screen === 'who' && pairTopic && pair) {
    screen = <GuestPickScreen guests={pairGuests.map(guest => ({ id: guest.id, name: guest.name, intro: guestIntro(guest, scripts.whoScript.description(title)),
      portrait: guestPortrait(guest.id), art: guestArt(guest.id) }))} selected={pair.index} coverUrl={coverUrl}
      onSelect={index => setPair({ ...pair, index })}
      onNext={() => {
        const guest = pairGuests[pair.index];
        if (!guest) return;
        setPair(null);
        dispatchWorkshop({ type: 'topic', topic: `${guest.name} 인터뷰 · 취재 방향: ${pairTopic.title}` });
        dispatch({ type: 'pickTopic', guest: guest.id, angle: pairTopic.title, opening: undefined });
      }} {...chrome} />;
  } else if (state.screen === 'who') {
    // 고른 카드의 제목은 인터뷰 주제로 넘겨 인물의 답이 그 이야기에 맞춰지게 한다.
    screen = <TopicScreen topics={topicList.map(topic => ({ ...topic, guestName: topic.guestName || people.find(person => person.id === topic.guestId)?.name || '',
      art: guestArt(topic.guestId), portrait: guestPortrait(topic.guestId), cardArt: topicArt(topic.key) }))} loading={!topicReady} failed={topicFailed} onRetry={() => setTopicRetry(value => value + 1)} selected={topicPick} coverUrl={coverUrl}
      onSelect={index => setPick({ key: topicKey, index })}
      onNext={() => {
        const topic = topicList[topicPick];
        const name = topic ? topic.guestName || people.find(person => person.id === topic.guestId)?.name : '';
        if (!topic || !name) return;
        if (topic.guests && topic.guests.length > 1) { setPair({ key: topicKey, topic: topicPick, index: -1 }); return; }
        dispatchWorkshop({ type: 'topic', topic: `${name} 인터뷰 · 취재 방향: ${topic.title}` });
        dispatch({ type: 'pickTopic', guest: topic.guestId, angle: topic.title, opening: topic.opening });
      }} {...chrome} />;
  } else if (state.screen === 'interview') {
    screen = (
      <InterviewStage
        guestName={guestName} guestArt={guestArt(state.guest)} guestPortrait={guestPortrait(state.guest)} coverUrl={coverUrl} reporter={reporter} angle={state.angle}
        workshop={conversation.autoSubmitting ? { ...workshop, stage: 'thinking' } : workshop} partial={heard}
        notes={notes} overlay={state.overlay} hint={hint}
        onMic={mic} onSubmit={() => void conversation.submit()} onType={conversation.type} onEdit={editDraft}
        onAskMore={() => {
          // 더 물어보기를 누르면 마이크를 바로 켠다(QA 12-02). 예전에는 마이크 버튼을 한 번 더 눌러야 했다.
          dispatchWorkshop({ type: 'more' });
          void conversation.startMic();
        }}
        onOpenHint={() => { conversation.cancel(); dispatch({ type: 'openHint' }); loadHints(); }}
        onRetryHint={loadHints}
        onPickHint={text => { dispatch({ type: 'closeOverlay' }); conversation.type(); dispatchWorkshop({ type: 'edit', text }); }}
        onOpenNote={() => { conversation.cancel(); dispatch({ type: 'openNote' }); }}
        onCloseOverlay={() => dispatch({ type: 'closeOverlay' })}
        onWriteArticle={() => { conversation.cancel(); dispatch({ type: 'writeArticle' }); }}
        onFinish={() => { conversation.cancel(); dispatchWorkshop({ type: 'more' }); dispatch({ type: 'finishInterview' }); }}
        {...chrome}
      />
    );
  } else if (state.screen === 'thought') {
    const keep = (text: string) => { conversation.cancel(); dispatchWorkshop({ type: 'more' }); dispatch({ type: 'keepThought', text }); };
    screen = <ThoughtScreen storyId={storyId} speakerId={guideVoice} guestName={guestName} workshop={workshop} partial={heard} recap={recap}
      onMic={mic} onType={conversation.type} onEdit={editDraft}
      onRewrite={() => setRecap(current => current && { ...current, status: 'manual' })}
      onKeep={() => keep(workshop.draft)} onSkip={() => keep('')} {...chrome} />;
  } else if (state.screen === 'writing') {
    screen = <WritingScreen reporter={reporter} status={work.status}
      failed={work.status === 'error' ? (work.error || '신문을 만들지 못했어. 다시 만들어 볼까?') : ''}
      onRetry={startWriting} onBack={() => dispatch({ type: 'backToInterview' })} {...chrome} />;
  } else if (state.screen === 'paper' && work.work?.paper) {
    const paper = work.work.paper;
    screen = <NewspaperScreen paper={paper} title={work.work.title} body={work.work.body} bookTitle={title} coverUrl={work.work.imageUrl ?? null}
      imageNotice={work.imageStatus || (!work.work.imageUrl ? '이 신문에는 아직 그림이 없어. 기사와 인터뷰를 먼저 읽어 봐!' : '')}
      onRetryImage={work.work.imageJobId && !work.work.imageUrl && !work.imageWaiting ? work.retryImage : undefined}
      owner={name} date={new Date()} reading={work.reading} notice={work.status === 'ready' ? work.error : ''}
      nextLabel={state.savedView ? exit.label : paperScript.next}
      onRead={() => void work.read(paperNarration(work.work?.title ?? '', work.work?.body ?? '', paper))}
      onDownload={() => { if (work.work) downloadActivityWork(work.work, name); }}
      onNext={() => { if (work.reading) void work.read(''); if (state.savedView) goLibrary(); else dispatch({ type: 'next' }); }} {...chrome} />;
  } else if (state.screen === 'license' && license) {
    screen = <PressCardScreen script={license} look="license"
      photo={state.photo ? <CredentialPhoto uri={state.photo} label={photoScript.photoLabel(reporter)} /> : null}
      onNext={() => dispatch({ type: 'next' })} {...chrome} />;
  } else if (state.screen === 'done') {
    screen = <DoneScreen guide={doneScript.guide(reporter, save.status)} onBack={goLibrary} onHome={leaveHome} />;
  }

  return (
    <ReporterScriptsContext.Provider value={scripts}>
    <KidScope style={styles.root}>
      {screen}
      <ActivitySaveError result={save} />
      {workshop.paused ? <PauseOverlay onResume={() => dispatchWorkshop({ type: 'resume' })} onLibrary={leaveHome} /> : null}
    </KidScope>
    </ReporterScriptsContext.Provider>
  );
}

function LoadingCard({ text, onRetry }: { text: string; onRetry?: () => void }) {
  const { k } = useKidScale();
  return (
    <View style={[styles.center, { gap: k(32) }]}>
      <Text accessibilityLiveRegion="polite" style={[kidText(k, 36, '800', kidColor.white), styles.centerText]}>{text}</Text>
      {onRetry ? <ReporterChoiceButton label={loadingScript.retry.label} icon={loadingScript.retry.icon} tone="white" onPress={onRetry} /> : null}
    </View>
  );
}

/** 일시정지 덮개. 시안에 따로 없어 두 버튼만 둔다. 다른 화면의 선택 버튼과 같은 모양에 이어 하기 · 서재 아이콘을 붙였다. */
function PauseOverlay({ onResume, onLibrary }: { onResume: () => void; onLibrary: () => void }) {
  const exit = useActivityExit();
  const { k } = useKidScale();
  return (
    <View accessibilityViewIsModal style={[StyleSheet.absoluteFill, kidPauseOverlayStyle, { gap: k(32), padding: k(40) }]}>
      <ReporterChoiceButton label={pauseScript.resume.label} icon={pauseScript.resume.icon} tone="purple" onPress={onResume} />
      <ReporterChoiceButton label={exit.home.label} icon={pauseScript.toLibrary.icon} tone="white" onPress={onLibrary} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  saved: { position: 'absolute', left: 0, right: 0, bottom: 40, alignItems: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  centerText: { textAlign: 'center' },
});
