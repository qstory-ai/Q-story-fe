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
import { activityGuideVoice, generateReporterHints, getReporterAngles, summarizeReporterText } from '@/entities/story-activity';
import { useActivityParticipant } from '@/features/activity-participant';
import { downloadActivityWork, SavedActivities, useActivityWork } from '@/features/activity-work';
import { useGuideVoice } from '@/features/narrate-story';
import { NO_SPEECH_REPROMPT_COPY, useActivityConversation, type ActivityConversationAction } from '@/features/record-question';
import { ActivitySaveError, useSaveStoryActivity } from '@/features/save-story-activity';
import { confirmedTurns, initialWorkshopState, shouldAutoSubmitTurn, workshopHistory, workshopReducer } from '@/widgets/activity-workshop';
import { CredentialPhoto, CredentialPhotoStatus, useCredentialPhoto } from '@/widgets/credential';
import { KID_BUDDY_NAME, KidScope, kidAsset, kidColor, kidPauseOverlayStyle, useKidScale } from '@/shared/ui';

import {
  guestArt, guestPortrait, licenseCard, loadingScript, passCard, pauseScript, photoScript, reporterArt, reporterScripts,
} from '../model/script';
import {
  asInterviewQuestion, interviewNotes, noteKey, notesToSummarize, reporterNotes, reporterPayload, reporterReducer, savedPaper, summarizedNotes,
  type ThoughtRecap,
} from '../model/steps';
import { DoneScreen, NewspaperScreen, WritingScreen } from './article-screens';
import { BuddyChoiceCard } from './buddy-card';
import { InterviewStage, type HintState } from './interview-stage';
import { PressCardScreen } from './press-card-screen';
import { PassPhotoScreen } from './press-photo';
import { ReporterScriptsContext } from './reporter-scripts';
import { PhotoBackdrop, ReporterChoiceButton, ReporterShell, kidText } from './reporter-parts';
import { AngleScreen, IntervieweeScreen } from './select-screens';
import { ThoughtScreen } from './thought-screen';
import { paperNarration } from '../model/paper-narration';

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

  const [state, dispatch] = useReducer(reporterReducer, trial?.read('REPORTER', 'state', initial.state) ?? initial.state);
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
  const { doneScript, interviewScript, paperScript, requestScript, whoScript } = scripts;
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

  // 첫 인사는 물어볼 거리를 미리 주지 않는 고정 문구다. 예시 질문은 도와줘(힌트)에서만 받는다(2026-12-01 피드백).
  // 그다음은 인물의 답이 이어서 말을 건다.
  const needsGreeting = state.screen === 'interview' && workshop.stage === 'ask' && workshop.turns.length === 0 && !workshop.question && Boolean(guestName);
  useEffect(() => {
    if (needsGreeting) dispatchWorkshop({ type: 'question', text: interviewScript.greeting(guestName, reporter) });
  }, [needsGreeting, guestName, reporter, interviewScript]);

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
    attribution, sessionId,
  });

  // 인터뷰 질문은 말하면 바로 보낸다(QA 12-02). 생각 되짚기 화면은 받아 적은 말을 큐돌이가 다시 정리하므로 그대로 둔다.
  const autoSubmit = state.screen === 'interview' && shouldAutoSubmitTurn(workshop);
  const { submit: submitQuestion } = conversation;
  useEffect(() => {
    if (autoSubmit) void submitQuestion();
  }, [autoSubmit, submitQuestion]);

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

  // 신문이 오면 단계 표시가 다 찬 것을 잠깐 보여 주고 넘어간다.
  useEffect(() => {
    if (state.screen !== 'writing' || work.status !== 'ready') return;
    const timer = setTimeout(() => dispatch({ type: 'generated' }), 700);
    return () => clearTimeout(timer);
  }, [state.screen, work.status]);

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
    generateReporterHints(storyId, state.guest, sessionId, controller.signal)
      .then(hints => { if (hintRequest.current === controller) setHint({ loading: false, hints, error: '' }); })
      .catch((failure: unknown) => {
        if (hintRequest.current === controller) setHint({ loading: false, hints: [], error: failure instanceof Error && !controller.signal.aborted ? failure.message : '힌트를 준비하지 못했어. 다시 받아 볼까?' });
      })
      .finally(() => clearTimeout(timer));
  }, [storyId, state.guest, sessionId]);
  useEffect(() => () => hintRequest.current?.abort(), []);

  // 취재 방향(QA 12-02). 인물 고르기에서 다음을 누를 때 서버에 세 방향을 요청한다.
  // 이어하기로 방향 화면에 바로 들어오면 받은 방향이 없어서 다시 받기 버튼을 보여 준다.
  const [angles, setAngles] = useState<{ guest: string; loading: boolean; list: string[]; error: string }>(() => ({
    guest: qa?.step === 'angle' ? initial.state.guest : '', loading: false, error: '',
    list: qa?.step === 'angle' ? ['친구에게 도움을 준 이야기', '어려움을 이겨 낸 이야기', '앞으로 하고 싶은 일'] : [],
  }));
  const [anglePick, setAnglePick] = useState('');
  const angleRequest = useRef<AbortController | null>(null);
  const loadAngles = useCallback(() => {
    if (!storyId || !state.guest) return;
    angleRequest.current?.abort();
    const controller = new AbortController();
    angleRequest.current = controller;
    const guest = state.guest;
    setAnglePick('');
    setAngles({ guest, loading: true, list: [], error: '' });
    const timer = setTimeout(() => controller.abort(), 20_000);
    getReporterAngles(storyId, guest, controller.signal)
      .then(list => { if (angleRequest.current === controller) setAngles({ guest, loading: false, list, error: '' }); })
      .catch((failure: unknown) => {
        if (angleRequest.current === controller) setAngles({ guest, loading: false, list: [], error: failure instanceof Error && !controller.signal.aborted ? failure.message : '취재 방향을 준비하지 못했어.' });
      })
      .finally(() => clearTimeout(timer));
  }, [storyId, state.guest, setAnglePick]);
  useEffect(() => () => angleRequest.current?.abort(), []);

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
  const greeting = state.screen === 'interview' && workshop.stage === 'ask' && workshop.turns.length === 0 ? workshop.question : '';
  const voiceLine = state.overlay ? state.overlay === 'finish' ? scripts.finishScript.text : ''
    : state.screen === 'request' ? requestScript(title).text
    : state.screen === 'who' ? whoScript.title
    : state.screen === 'angle' && guestName ? `${guestName}에게 무엇을 취재할까?`
    : greeting ? greeting
    : state.screen === 'writing' ? work.status === 'error' ? work.error || scripts.writingScript.failed : scripts.writingScript.guide(reporter)
    : state.screen === 'license' && license ? `${license.screenTitle} ${license.guide}`
    : state.screen === 'done' ? `${doneScript.title} ${doneScript.guide(reporter, save.status)}` : '';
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
  } else if (state.screen === 'who') {
    screen = <IntervieweeScreen people={people.map(person => ({ ...person, art: guestArt(person.id), portrait: guestPortrait(person.id) }))} selected={state.guest} title={title} coverUrl={coverUrl}
      onSelect={guest => dispatch({ type: 'pick', guest })}
      onNext={() => { if (!guestName) return; dispatchWorkshop({ type: 'topic', topic: `${guestName} 인터뷰` }); loadAngles(); dispatch({ type: 'next' }); }} {...chrome} />;
  } else if (state.screen === 'angle') {
    // 고른 방향은 인터뷰 주제로 넘겨 인물의 답이 그 방향에 맞춰지게 한다.
    screen = <AngleScreen guestName={guestName} angles={angles.guest === state.guest ? angles.list : []} loading={angles.guest === state.guest && angles.loading}
      error={angles.guest === state.guest ? angles.error : '취재 방향을 다시 받아 볼까?'} selected={anglePick} onSelect={setAnglePick} onRetry={loadAngles}
      onNext={() => { if (!anglePick) return; dispatchWorkshop({ type: 'topic', topic: `${guestName} 인터뷰 · 취재 방향: ${anglePick}` }); dispatch({ type: 'pickAngle', angle: anglePick }); }}
      onSkip={() => dispatch({ type: 'next' })} {...chrome} />;
  } else if (state.screen === 'interview') {
    screen = (
      <InterviewStage
        guestName={guestName} guestArt={guestArt(state.guest)} guestPortrait={guestPortrait(state.guest)} coverUrl={coverUrl} reporter={reporter} angle={state.angle} workshop={workshop} partial={heard}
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
