import { useTrialSession, useTrialCheckpoint } from '@/entities/trial-session';
import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import { Image, ScrollView, View } from 'react-native';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

import { getBetaSessionId } from '@/entities/analytics';
import { useAuth } from '@/entities/auth';
import { useQaSession, useQaCurrentStep } from '@/shared/qa';
import { authorQaState, type AuthorPhase as Phase } from '../model/qa';
import { ActivityDoneButtons, useActivityExit, useGoHome } from '@/features/reading-flow';
import { useChildren } from '@/entities/child';
import type { CredentialContent } from '@/entities/credential';
import { activityCardPayload, activityGuideVoice, getAuthorPlan, getAuthorRecap, type AuthorPlan, type AuthorRecap } from '@/entities/story-activity';
import { useActivityParticipant } from '@/features/activity-participant';
import { useActivityQuestion } from '@/features/activity-question';
import { downloadActivityWork, SavedActivities, useActivityWork } from '@/features/activity-work';
import { useGuideVoice, useLoadingGuideVoice } from '@/features/narrate-story';
import { NO_SPEECH_REPROMPT_COPY, useActivityConversation } from '@/features/record-question';
import { ActivitySaveError, useSaveStoryActivity } from '@/features/save-story-activity';
import {
  authorBookPages, authorCopy, authorStageTopic, confirmedTurns, initialWorkshopState, savedBookPages, useTurnImages,
  workshopHistory, workshopNotes, workshopReducer, type BookPage,
} from '@/widgets/activity-workshop';
import { CredentialCard, CredentialPhoto, useCredentialPhoto } from '@/widgets/credential';
import { KidCtaButton, KidTag, useKidScale } from '@/shared/ui';

import { groupPicture, pageQuote, sceneGroups, sceneIdea, sceneNotes, sceneOfTurn, scenePages, scenePicture, sceneTurnCount, sceneWords, type SceneNo } from '../model/scenes';
import { useAuthorHelp } from '../model/use-author-help';
import { mapLayoutOf } from './map-layouts';
import { MAP_BACKGROUND, MAP_GROUND, ScenePopup, StoryMap, type MapStop } from './scene-map';
import {
  AuthorShell, BuddyFigure, CardIcon, PatternBackdrop, PauseOverlay, PhotoBackdrop, PillButton, PinkCard, authorArt, authorAsset, authorColor,
} from './author-parts';
import {
  BuddyCard, ChangeButton, CardRow, CompletionScreen, IngredientsScreen, FigureBlock, HelpOverlay, MicBlock, NotesOverlay, OverviewCards, PillRow, StepPills, WorkScreen, type ThoughtView,
} from './author-screens';

export type ActivityAuthorPageProps = { childName?: string; sceneImages?: { scene1?: string; scene2?: string } };

/**
 * 독서 후 「오늘은 내가 동화작가」(2차 수정안 1333:4788).
 * 장면 두 개를 만든다. 장면 1은 책 읽을 때 한 생각(서버 시작 계획)으로 가볍게, 장면 2는 아이가 고른 모험으로 마음껏 상상한다.
 * 대화 · 질문 · 그림 · 저장 흐름은 예전 PostReadingWorkshop과 같은 훅과 상태 기계를 쓰고 화면만 시안대로 나눴다.
 */
export function ActivityAuthorPage(props: ActivityAuthorPageProps) {
  const { storyId } = useParams();
  const { search } = useLocation();
  const { state: auth } = useAuth();
  const { selectedChild } = useChildren();
  // 책 · 아이 · 계정이 바뀌면 진행 중이던 활동을 버리고 처음부터 시작한다.
  return <AuthorActivity key={[storyId, search, auth.status === 'authenticated' ? auth.user.id : auth.status, selectedChild?.id].join(':')} {...props} />;
}

function AuthorActivity({ childName }: ActivityAuthorPageProps) {
  const qa = useQaSession();
  const trial = useTrialSession();
  const [initial] = useState(() => authorQaState(qa, initialWorkshopState));
  const exit = useActivityExit();
  const goHome = useGoHome(exit.home);
  const { k } = useKidScale();
  const { storyId } = useParams();
  const { search } = useLocation();
  const navigate = useNavigate();
  const { state: auth } = useAuth();
  const { children, selectedChild } = useChildren();
  const participant = useActivityParticipant(search);
  // 이름을 모르면(체험 · 아이 미선택) "꼬마 작가", 모둠이면 "우리 작가"로 부른다.
  const named = childName?.trim() || participant.name?.trim();
  const params = new URLSearchParams(search);
  const childId = params.get('childId');
  const child = childId ? children.find((value) => value.id === childId) : selectedChild;
  const parentChildId = auth.status === 'authenticated' && auth.user.role === 'PARENT' ? child?.id : undefined;
  const lessonId = params.get('lessonId') ?? undefined;
  const tutorStudentId = params.get('tutorStudentId') ?? undefined;
  // 방금 읽은 회차. 시작 계획이 이 회차 대화로 이어 갈 장면과 첫 질문을 고른다.
  const readingSessionId = trial?.local.id ?? params.get('readingSessionId') ?? undefined;
  const attribution = useMemo(() => ({ childId: parentChildId, lessonId, tutorStudentId }), [parentChildId, lessonId, tutorStudentId]);
  const photoStorage = useCredentialPhoto({ child: parentChildId ? child : null, tutorStudentId, lessonId });
  const credentialPhoto = photoStorage.photo;


  const [state, dispatch] = useReducer(workshopReducer, trial?.read('AUTHOR', 'state', initial.state) ?? initial.state);
  const [phase, setPhase] = useState<Phase>(trial?.read('AUTHOR', 'phase', initial.phase) ?? (initial.phase));
  const [plan, setPlan] = useState<{ status: 'loading' | 'ready' | 'error'; value?: AuthorPlan }>({ status: 'loading' });
  const [fromPlan, setFromPlan] = useState(trial?.read('AUTHOR', 'fromPlan', false) ?? (false));
  // 서버가 질문과 함께 알려 준 큐돌이 목소리. 받기 전에는 활동 정보의 안내자 화자로 읽는다.
  const [questionVoice, setQuestionVoice] = useState<string | null>(null);
  // 06-2 "다시 말할래". 계획 질문 대신 다시 말해 달라는 질문으로 시작한다.
  const [retell, setRetell] = useState(trial?.read('AUTHOR', 'retell', false) ?? (false));
  const [selection, setSelection] = useState(trial?.read('AUTHOR', 'selection', qa ? 'ENDING' : '') ?? (qa ? 'ENDING' : ''));
  const [themeChoice, setTheme] = useState(trial?.read('AUTHOR', 'themeChoice', '') ?? (''));
  // 장면 2를 시작할 때의 턴 개수. 그 앞 턴은 장면 1이다.
  const [boundary, setBoundary] = useState<number | null>(trial?.read('AUTHOR', 'boundary', initial.boundary) ?? (initial.boundary));
  const [scene, setScene] = useState<SceneNo>(trial?.read('AUTHOR', 'scene', initial.scene) ?? (initial.scene));
  useQaCurrentStep('author', phase, scene, `${phase}:${scene}:${state.stage}`);
  // 26 "고칠래"로 들어온 고치기. 다 말하면 그림을 다시 그린다.
  const [fixing, setFixing] = useState(false);
  // "고칠래"를 누른 쪽. 고친 말을 보내면 바로 다시 그리고, 다 그리면 장면 목록(25)을 건너뛰고 이 쪽으로 돌아온다(QA 12-02 2차).
  const fixFromRef = useRef<{ turn: number; group: number; page: number } | null>(null);
  // 고칠래를 누르면 지난 말을 보여 주는 대신 바로 마이크를 켠다.
  const fixMicRef = useRef(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [view, setView] = useState(trial?.read('AUTHOR', 'view', { group: 0, page: 0 }) ?? { group: 0, page: 0 });
  const [viewed, setViewed] = useState<number[]>(trial?.read('AUTHOR', 'viewed', []) ?? []);
  /** 지도에서 고른 장면(groups 순서). 고르기만 하고 [장면 보기]로 연다. -1이면 고르지 않았다. */
  const [mapPick, setMapPick] = useState(-1);
  const [savedView, setSavedView] = useState(trial?.read('AUTHOR', 'savedView', false) ?? false);
  const [savedPages, setSavedPages] = useState<BookPage[]>(trial?.read('AUTHOR', 'savedPages', []) ?? []);
  useTrialCheckpoint('AUTHOR', { state, phase, fromPlan, retell, selection, themeChoice, boundary, scene, view, viewed, savedView, savedPages });
  const needsPlan = !qa || ['intro', 'map', 'overview', 'plan'].includes(initial.phase);

  useEffect(() => {
    if (!storyId || !needsPlan) return;
    const controller = new AbortController();
    let active = true;
    const timer = setTimeout(() => controller.abort(), 40_000);
    getAuthorPlan(storyId, { readingSessionId, betaSessionId: getBetaSessionId(), childId: parentChildId, tutorStudentId }, controller.signal)
      .then((value) => { if (active) setPlan({ status: 'ready', value }); })
      .catch(() => { if (active) setPlan({ status: 'error' }); })
      .finally(() => clearTimeout(timer));
    return () => { active = false; clearTimeout(timer); controller.abort(); };
  }, [storyId, readingSessionId, parentChildId, tutorStudentId, needsPlan]);

  const work = useActivityWork(storyId, 'AUTHOR', initial.work);
  // 안내 글은 activity-context로 받은 DB 활동 문구(AUTHOR). 받기 전에는 기본 문구다.
  const content = work.context?.content;
  const author = useMemo(() => authorCopy(content, { name: named, isGroup: participant.isGroup }), [content, named, participant.isGroup]);
  const owner = author.owner;
  // 고른 적이 없거나 DB 문구가 바뀌어 목록에 없으면 첫 번째 이야기 종류다. "내 마음대로 말할래"(freeTheme)는 카드 목록 밖이라 따로 받는다.
  // 장면 2 질문이 정해진 책(HG 마녀 뒷이야기)은 카드를 고르지 않고 sceneTwoTitle이 이야기 종류다.
  const fixedSceneTwo = Boolean(author.sceneTwoQuestion);
  const theme = author.themes.includes(themeChoice) || (themeChoice && (themeChoice === author.freeTheme || (fixedSceneTwo && themeChoice === author.sceneTwoTitle)))
    ? themeChoice : fixedSceneTwo ? author.sceneTwoTitle : author.themes[0];
  const canSpeak = !state.wantsToEnd || state.replacing !== null;
  useTurnImages(state.turns, dispatch);
  const conversation = useActivityConversation({
    storyId, activity: 'AUTHOR', state, dispatch, canSpeak, sessionId: work.sessionId, autoSubmitVoice: phase === 'talk' && !notesOpen,
    voiceSpeakerId: activityGuideVoice(work.context),
    workshop: { topic: state.topic, notes: confirmedTurns(state).slice(-8).map((turn) => turn.child), sceneId: selection },
    history: workshopHistory(state),
    attribution,
  });
  const save = useSaveStoryActivity(storyId, 'AUTHOR', childId);
  const { update: saveActivity } = save;
  const completed = confirmedTurns(state);
  const last = state.replacing === null ? state.turns[state.lastReply] : state.turns[state.replacing];
  const busy = conversation.autoSubmitting || ['requesting', 'listening', 'transcribing', 'thinking'].includes(state.stage);
  const goLibrary = () => { conversation.cancel(); work.cancel(); navigate(exit.path); };
  /** 홈 덮개의 나가기. 비로그인 체험은 홈페이지로, 그 밖에는 goLibrary와 같은 곳으로 간다. */
  const leaveHome = () => { conversation.cancel(); work.cancel(); goHome(); };
  const stop = () => { conversation.cancel(); work.pause(); };
  const pause = () => { work.pause(); conversation.pause(); };
  const context = work.context;
  const selected = context?.scenes.find((item) => item.id === selection);
  const sceneTitle = selection === 'ENDING' || !selected ? author.endingLabel : selected.title;
  // 그림을 기다리는 동안 깔아 둘 그림. 고른 장면의 원래 삽화, 없으면 표지.
  const sceneImage = (selection === 'ENDING' ? context?.scenes.at(-1)?.imageUrl : selected?.imageUrl) || plan.value?.imageUrl || context?.coverImageUrl || null;
  const bookPages = savedView ? savedPages : authorBookPages(work.work?.panels, completed, sceneImage);
  const groups = sceneGroups(savedView ? scenePages(savedPages, undefined, [], null) : scenePages(bookPages, work.work?.panels, state.turns, boundary));
  const intro = author.intro(context?.title ?? '');
  // 고친 뒤 다시 그려 쪽 수가 줄었을 수 있어 보고 있는 쪽을 그 장면 안으로 맞춘다.
  const viewPage = Math.max(0, Math.min(view.page, (groups[view.group]?.pages.length ?? 1) - 1));

  // 장면 1은 계획 질문부터, 장면 2는 고른 모험으로 시작 → 자세히 → 끝 순서로 묻는다.
  const sceneCount = sceneTurnCount(state.turns, boundary, scene);
  // 장면 2를 책이 정한 질문으로 열었으면 첫 질문은 AI에게 다시 받지 않는다.
  const planQuestion = (fromPlan && state.round === 0)
    || (scene === 2 && fixedSceneTwo && sceneCount === 0 && state.question === author.sceneTwoQuestion);
  const sceneOneTopic = author.sceneOneTopic || '이어지는 이야기';
  const sceneTwoTopic = fixedSceneTwo && author.sceneTwoTopic ? author.sceneTwoTopic : theme;
  const question = useActivityQuestion({
    storyId, activity: 'AUTHOR', topic: authorStageTopic(sceneCount, scene === 1 ? sceneOneTopic : sceneTwoTopic), selection,
    notes: sceneNotes(state.turns, boundary, scene), slot: `${selection}:${state.round}`,
    participantKey: [auth.status === 'authenticated' ? auth.user.id : auth.status, child?.id, search].join(':'),
    enabled: phase === 'talk' && state.stage === 'ask' && !state.paused && !planQuestion,
    onQuestion: (text, speakerId) => {
      dispatch({ type: 'question', text });
      if (speakerId) setQuestionVoice(speakerId);
    },
  });
  const prompt = state.question || question.error || '네 생각과 이어지는 이야깃거리를 찾고 있어…';
  const planLine = phase !== 'plan' || plan.status === 'loading' ? ''
    : !plan.value ? author.sceneOneRecap || '이야기의 마지막 뒤에서 이어 가 보자!' : retell ? author.retellQuestion : plan.value.recap;
  // 질문을 준비하는 동안은 말하기 · 글쓰기 버튼을 누를 수 없다.
  const waitingQuestion = state.stage === 'ask' && !state.question && !question.error;

  // 활동을 마치면(28 · 29) 작품을 서재에 저장하고 서버에 알린다.
  const finished = phase === 'done' || phase === 'credential';
  // 그림이 다 나와 지도(25 · 26)에 오면 미리 저장한다. "다 봤어!"를 누르지 않고 나가도 리포트에 남는다.
  // 고칠래로 다시 그려 내용이 바뀌면 다시 저장하고, 같은 내용이면 보내지 않는다.
  // 그림을 아직 받는 중이면 다 받은 뒤(또는 받기를 멈춘 뒤) 저장해 기록이 두 번 쌓이지 않게 한다.
  const drawn = (phase === 'scenes' || phase === 'view') && !(work.imageWaiting && bookPages.some((page) => page.drawing));
  useEffect(() => {
    if ((finished || drawn) && !savedView && work.work) {
      saveActivity(activityCardPayload({
        version: 2, scripted: false, owner, selection, theme, notes: completed, work: work.work, sessionId: work.sessionId,
        pages: savedBookPages(authorBookPages(work.work.panels, completed, sceneImage)),
      }), finished);
    }
  }, [finished, drawn, savedView, owner, selection, theme, completed, work.work, work.sessionId, saveActivity, sceneImage]);
  const { finish } = work;
  const hasWork = Boolean(work.work);
  useEffect(() => {
    if (finished && !savedView && hasWork && !initial.work) void finish();
  }, [finished, savedView, hasWork, finish, initial.work]);

  const startPlan = (value: AuthorPlan, again: boolean) => {
    stop();
    // 책이 장면 1을 정해 두었으면(HG 2장) 서버가 다른 장면을 주더라도 그 장면에 붙인다.
    const sceneId = author.sceneOneId || value.sceneId;
    setSelection(sceneId);
    setFromPlan(true);
    setScene(1);
    dispatch({ type: 'topic', topic: author.sceneOneTopic || author.topic(sceneId === 'ENDING' ? author.endingLabel : value.sceneTitle, '이어지는 이야기') });
    dispatch({ type: 'question', text: again ? author.retellQuestion : value.fromReading ? value.question : author.sceneOneQuestion || value.question });
    setPhase('talk');
  };
  // 시작 계획을 못 받았으면 이야기의 마지막 뒤(책이 정한 장면 1이 있으면 그 장면)에서 질문을 새로 받아 시작한다.
  const startEnding = () => {
    stop();
    setSelection(author.sceneOneId || 'ENDING');
    // 책이 장면 1 첫 질문을 정해 두었으면 AI 질문 대신 그 질문으로 시작한다.
    setFromPlan(Boolean(author.sceneOneQuestion));
    setScene(1);
    dispatch({ type: 'topic', topic: author.sceneOneTopic || author.topic(author.endingLabel, '이어지는 이야기') });
    if (author.sceneOneQuestion) dispatch({ type: 'question', text: author.sceneOneQuestion });
    setPhase('talk');
  };
  const startSceneTwo = (value: string) => {
    stop();
    setTheme(value);
    setBoundary(state.turns.length);
    setScene(2);
    setFromPlan(false);
    setFixing(false);
    dispatch({ type: 'more' });
    if (fixedSceneTwo) {
      // 기획서(HG 6-4): 7장 뒤 마녀의 뒷이야기. 카드나 보기 없이 정해진 질문 하나로 열고 아이 생각을 따른다.
      dispatch({ type: 'topic', topic: author.sceneTwoTopic || author.topic(author.endingLabel, value) });
      dispatch({ type: 'question', text: author.sceneTwoQuestion });
    } else {
      dispatch({ type: 'topic', topic: author.topic(sceneTitle, value) });
    }
    setPhase('talk');
  };
  const generate = useCallback(() => {
    conversation.cancel();
    work.pause();
    setFixing(false);
    setPhase('drawing');
    void work.generate(workshopNotes(state), { ...attribution, owner, selection });
  }, [conversation, work, state, attribution, owner, selection]);
  const editTurn = (index: number, redraw: boolean) => {
    stop();
    setScene(sceneOfTurn(index, boundary));
    setFixing(redraw);
    setNotesOpen(false);
    fixFromRef.current = redraw ? { turn: index, group: view.group, page: viewPage } : null;
    fixMicRef.current = redraw;
    dispatch({ type: 'replace', index });
    setPhase('talk');
  };
  const sayDone = () => {
    stop();
    if (fixing) generate();
    // 장면 2를 다 말하면 그림을 만들기 전에 모은 재료를 먼저 보여 준다(2차 수정안 25-1).
    else if (scene === 2) setPhase('ingredients');
    else setPhase('sceneDone');
  };
  // 재료 카드 글(BE author-recap). 같은 말이면 다시 묻지 않는다. 실패하면 아이 말을 그대로 줄여 쓴다.
  const recapWords = phase === 'ingredients'
    ? { sceneOne: sceneWords(state.turns, boundary, 1), theme, sceneTwo: sceneWords(state.turns, boundary, 2) } : null;
  const recapKey = recapWords ? [recapWords.sceneOne, recapWords.theme, recapWords.sceneTwo].join('|') : '';
  const recapEmpty = !recapWords?.sceneOne || !recapWords?.sceneTwo;
  const [recapResult, setRecap] = useState<{ key: string; value: AuthorRecap | null }>({ key: '', value: null });
  // 받은 값의 키가 지금 말과 같을 때만 쓴다. 아이 말이 비었으면 묻지 않고 바로 기본 글을 쓴다.
  const recap = { loading: Boolean(recapKey) && !recapEmpty && recapResult.key !== recapKey, value: recapResult.key === recapKey ? recapResult.value : null };
  useEffect(() => {
    if (!recapKey || !recapWords || recapEmpty || !storyId) return;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    getAuthorRecap(storyId, recapWords, controller.signal)
      .catch(() => null)
      .then(value => setRecap({ key: recapKey, value }))
      .finally(() => clearTimeout(timer));
    return () => { clearTimeout(timer); controller.abort(); };
    // recapWords는 recapKey로 대신 본다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recapKey, storyId]);
  const ingredientLine = recap.value?.line || author.ingredientsLine;
  // 고칠래 → 바로 마이크. replace가 반영된 뒤(heard)에 켜야 고치는 턴을 알고 있다.
  const { startMic } = conversation;
  useEffect(() => {
    if (!fixMicRef.current || phase !== 'talk' || state.stage !== 'heard' || state.replacing === null) return;
    fixMicRef.current = false;
    void startMic();
  }, [phase, state.stage, state.replacing, startMic]);
  // 고친 말에 답이 오면 "다 말했어"를 기다리지 않고 바로 다시 그린다. 고친 말이 무시됐으면(도와줘 등) 대화 화면에 남는다.
  useEffect(() => {
    const from = fixFromRef.current;
    if (!fixing || !from || phase !== 'talk' || state.stage !== 'reply' || state.lastReply !== from.turn) return;
    generate();
  }, [fixing, phase, state.stage, state.lastReply, generate]);
  // 도와줘(QA 12-02). 대답 후보 카드를 띄운다. 고른 말은 아이 말 칸에 넣어 고쳐서 보낼 수 있게 한다.
  // 큐돌이가 답하며 되물었으면 아이는 그 말에 답하려는 것이다. 장면을 열 때 한 질문만 보내면 후보가 앞 질문으로 돌아갔다(QA 12-13).
  const helpQuestion = state.stage === 'reply' && last?.buddy.trim() ? last.buddy.trim().slice(-240) : state.question;
  const help = useAuthorHelp(storyId, {
    topic: state.topic, question: helpQuestion, notes: completed.map((turn) => turn.child), ...attribution,
  });
  const doneStatus = save.status === 'saved' ? author.doneSaved : save.status === 'saving' ? author.doneSaving
    : save.status === 'error' ? '아직 저장하지 못했어. 다시 시도하거나 결과를 내려받아 줘.' : author.doneReady;
  const credential = work.work?.credential?.rendered ?? authorCredential(owner, work.work?.title ?? '');
  const spoken = phase === 'intro' ? intro
    : phase === 'overview' ? `${author.overviewTitle} ${author.overviewText} ${author.sceneOneTitle}. ${author.sceneOneText} ${author.sceneTwoTitle}. ${author.sceneTwoText}`
    : phase === 'plan' ? planLine
    : phase === 'talk' && state.stage === 'ask' ? state.question
    : phase === 'sceneDone' ? author.sceneDoneText
    : phase === 'theme' ? `${author.themeLabel} ${author.themeText}`
    : phase === 'ingredients' ? recap.loading ? '' : `${author.ingredientsTitle} ${ingredientLine} ${author.ingredientsAsk}`
    : phase === 'drawing' ? work.status === 'error' ? work.error || '그림을 만들지 못했어.' : ''
    : phase === 'scenes' ? `${author.scenesTitle} ${author.scenesText}`
    : phase === 'done' ? `${author.doneTitle} ${doneStatus}`
    : phase === 'credential' ? `${credential.screenTitle} ${credential.guide}` : '';
  const voiceActive = !state.paused && !notesOpen && !help.open && !work.reading && !savedView
      && Boolean(context?.activities.includes('AUTHOR'));
  // 그림을 그리는 동안의 안내는 따로 읽는다. 그림이 일찍 되어도 안내를 다 들려준 뒤(최대 10초) 넘어간다(QA 12-07).
  const drawingVoice = useLoadingGuideVoice({
    storyId, speakerId: activityGuideVoice(context), text: author.generating.replaceAll('\n', ' '),
    lineKey: `${selection}:${state.round}:${author.generating}`,
    loading: phase === 'drawing' && work.status !== 'ready' && work.status !== 'error', active: voiceActive,
  });
  const drawingHolding = drawingVoice.holding;
  // 그림이 다 되면 잠깐 단계 표시를 보여 준 뒤 25로 넘어간다. "고칠래"로 다시 그린 거면 고친 쪽으로 바로 돌아간다.
  useEffect(() => {
    if (phase !== 'drawing' || work.status !== 'ready' || !work.work || drawingHolding) return;
    const timer = setTimeout(() => {
      const from = fixFromRef.current;
      fixFromRef.current = null;
      if (from) {
        // 다시 그려 쪽 수가 줄었으면 화면에서 그 장면의 마지막 쪽으로 맞춘다(viewPage).
        setView({ group: from.group, page: from.page });
        setPhase('view');
        return;
      }
      setViewed([]);
      setPhase('scenes');
    }, 700);
    return () => clearTimeout(timer);
  }, [phase, work.status, work.work, drawingHolding]);
  useGuideVoice({
    storyId, speakerId: phase === 'talk' ? questionVoice ?? activityGuideVoice(context) : activityGuideVoice(context),
    text: spoken.replaceAll('\n', ' '),
    lineKey: `${phase}:${selection}:${state.round}:${spoken}`,
    active: Boolean(spoken) && voiceActive,
  });
  const askAgain = () => { conversation.cancel(); help.close(); setFromPlan(false); dispatch({ type: 'more' }); };
  const askHelp = () => { conversation.cancel(); help.show(); };
  const pickHelp = (text: string) => { help.close(); conversation.type(); dispatch({ type: 'edit', text }); };
  const exportWork = () => { if (work.work) downloadActivityWork({ ...work.work,
    panels: bookPages.map(page => ({ turn: null, text: page.text, imageUrl: page.imageUrl })),
  }, owner); };
  // 팝업에서 장면의 마지막 쪽까지 보면 그 장면을 본 것으로 친다. 지도 아래 버튼이 다음 안 본 장면으로 바뀐다.
  const showPage = (group: number, page: number) => {
    stop();
    setView({ group, page });
    if (page + 1 >= (groups[group]?.pages.length ?? 0)) setViewed((list) => (list.includes(group) ? list : [...list, group]));
  };
  const openGroup = (group: number) => { showPage(group, 0); setPhase('view'); };

  const shell = {
    onHome: leaveHome,
    // 다 끝낸 화면은 덮개 없이 바로 나간다.
    onPause: finished ? undefined : pause,
  };
  const pauseLayer = state.paused ? <PauseOverlay onResume={() => dispatch({ type: 'resume' })} onLibrary={leaveHome} /> : null;
  const deskBackdrop = <PhotoBackdrop name={authorArt.desk} blur={5} />;
  const mapBackdrop = <PhotoBackdrop name={MAP_BACKGROUND} />;
  // 지도의 원래 이야기 회차 수와 바꾼 이야기가 매달릴 회차. 고르기 전에는 시작 계획의 회차, 마지막(ENDING)이나 모르면 마지막 회차다.
  const chapters = context?.scenes.length ?? 0;
  const branchId = author.sceneOneId || selection || plan.value?.sceneId;
  const branchFound = context?.scenes.findIndex(item => item.id === branchId) ?? -1;
  const branchAt = branchFound >= 0 ? branchFound : chapters - 1;
  // 동화마다 다른 지도 배치(길·섬·회차 자리)와 두 장면 이름. 따로 없는 동화는 회차를 한 줄로 놓는 기본 배치다.
  const mapLayout = mapLayoutOf(storyId);
  const sceneTag = (no: SceneNo) => mapLayout.tags[no - 1];

  const screen = (() => {
    if (!context) {
      return (
        <AuthorShell label={author.title} background={authorColor.pink100} backdrop={deskBackdrop} {...shell}>
          <BuddyCard eyebrow={author.introLabel} text={work.contextError || '이야기 정보를 불러오고 있어…'}
            actions={work.contextError ? <PillButton label="다시 불러오기" glyph="glyph-refresh.svg" onPress={work.retryContext} /> : undefined} />
        </AuthorShell>
      );
    }
    if (!context.activities.includes('AUTHOR')) {
      return (
        <AuthorShell label={author.title} background={authorColor.pink100} backdrop={deskBackdrop} {...shell}>
          <BuddyCard eyebrow={author.title} text="이 책에는 이 활동이 열려 있지 않아." />
        </AuthorShell>
      );
    }

    switch (phase) {
      // 02 큐돌이의 특별 부탁.
      case 'intro':
        return (
          <AuthorShell label={author.title} background={authorColor.pink100} backdrop={<PhotoBackdrop name={authorArt.room} blur={2.5} />} {...shell}
            footer={<KidCtaButton label="시작하기" onPress={() => { stop(); setPhase('map'); }} />}>
            <BuddyCard tag="새 이야기" eyebrow={author.introLabel} text={intro}
              actions={(
                <ScrollView style={{ maxHeight: k(230) }} contentContainerStyle={{ alignItems: 'center' }}>
                  <SavedActivities storyId={storyId} activity="AUTHOR" onOpen={(value, payload) => {
                    stop();
                    setSavedView(true);
                    setSavedPages(bookPagesOf(payload));
                    if (typeof payload.selection === 'string') setSelection(payload.selection);
                    if (typeof payload.theme === 'string') setTheme(payload.theme);
                    work.open(value);
                    setViewed([]);
                    setPhase('scenes');
                  }} />
                </ScrollView>
              )} />
          </AuthorShell>
        );
      // 나만의 동화 지도(만들기 전). 원래 이야기 회차 옆에 오늘 만들 두 장면 자리가 물음표로 비어 있다.
      case 'map':
        return (
          <AuthorShell label="나만의 동화 지도" background={MAP_GROUND} backdrop={mapBackdrop} {...shell}>
            <StoryMap layout={mapLayout} input={{ chapters, branchAt }} stops={[null, null]} current={0}
              cta={{ label: '활동 시작하기', onPress: () => { stop(); setPhase('overview'); } }} />
          </AuthorShell>
        );
      // 03 오늘은 두 장면.
      case 'overview':
        return (
          <AuthorShell label={author.overviewTitle} background={authorColor.pink100} title={author.overviewTitle} subtitle={author.overviewText} {...shell}
            footer={<KidCtaButton label="첫 번째 장면 만들기" onPress={() => { stop(); setRetell(false); setPhase('plan'); }} />}>
            <OverviewCards cards={[
              <PinkCard key="one" kind="info" selected tag="첫 번째" title={author.sceneOneTitle} text={author.sceneOneText} media={<CardIcon icon="icon-flag.svg" circle="pink" />} />,
              <PinkCard key="two" kind="info" selected={false} tag="두 번째" title={author.sceneTwoTitle} text={author.sceneTwoText} media={<CardIcon icon="icon-island.svg" circle="pink" />} />,
            ]} />
          </AuthorShell>
        );
      // 06-1 책 읽을 때 한 생각 · 06-2 다시 말하기.
      case 'plan': {
        const value = plan.value;
        return (
          <AuthorShell label={author.recapLabel} background={authorColor.pink100} backdrop={deskBackdrop} {...shell}>
            {plan.status === 'loading' ? <BuddyCard eyebrow={author.recapLabel} text="네가 읽은 이야기를 떠올리고 있어…" textSize={40} />
              : !value ? (
                <BuddyCard eyebrow={author.sceneOneId ? author.sceneOneTitle : author.endingLabel} text={author.sceneOneRecap || '이야기의 마지막 뒤에서 이어 가 보자!'}
                  actions={<PillButton label="좋아, 시작!" glyph="glyph-check.svg" onPress={startEnding} />} />
              ) : retell ? (
                <BuddyCard text={author.retellQuestion} actionsGap={111}
                  actions={<MicBlock listening={false} onPress={() => { startPlan(value, true); void conversation.startMic(); }} />} />
              ) : (
                <BuddyCard eyebrow={value.fromReading ? author.recapLabel : `여기서 이어 볼까? · ${value.sceneTitle}`} text={value.recap}
                  actions={(
                    <>
                      <PillButton label="좋아, 이걸로!" glyph="glyph-check.svg" onPress={() => startPlan(value, false)} />
                      <PillButton label="다시 말할래" glyph="glyph-mic.svg" tone="orange" onPress={() => { stop(); setRetell(true); }} />
                    </>
                  )} />
              )}
          </AuthorShell>
        );
      }
      // 07 · 21 · 22 · 27 이야기 짓기.
      case 'talk': {
        const picture = scenePicture(state.turns, boundary, scene);
        const preview = picture.imageUrl ? { uri: picture.imageUrl } : picture.drawing ? { uri: scene === 1 ? sceneImage : null, drawing: true } : { uri: scene === 1 ? sceneImage : null };
        const thoughtLabel = author.thoughtLabel;
        let buddy = prompt;
        let buddySmall = false;
        let past: string | undefined;
        let thought: ThoughtView | undefined;
        let bottom: ReactNode = null;
        if (state.stage === 'ask') {
          bottom = <MicBlock listening={false} disabled={waitingQuestion || !canSpeak} onPress={() => void conversation.startMic()} onType={conversation.type} />;
        } else if (state.stage === 'requesting' || state.stage === 'listening') {
          buddy = state.stage === 'requesting' ? '마이크를 준비하고 있어. 권한을 허용해 줘.' : '응응, 듣고 있어…';
          buddySmall = state.stage === 'listening';
          thought = state.stage === 'listening' ? { label: thoughtLabel, text: conversation.partial || (conversation.reprompted ? NO_SPEECH_REPROMPT_COPY : '…') } : undefined;
          bottom = <MicBlock listening={state.stage === 'listening'} disabled={state.stage === 'requesting'} onPress={() => void conversation.finishMic()} />;
        } else if (state.stage === 'transcribing' || state.stage === 'thinking' || conversation.autoSubmitting) {
          buddy = state.stage === 'transcribing' ? '네 말을 받아 적고 있어…' : '네 말을 읽고 답을 준비하고 있어…';
          buddySmall = true;
          thought = state.draft ? { label: thoughtLabel, text: state.draft } : undefined;
          bottom = <PillButton label="멈추기" glyph="glyph-stop.svg" onPress={conversation.stop} />;
        } else if (state.stage === 'heard' || state.stage === 'error') {
          buddy = fixing ? author.fixPrompt : state.question || '이렇게 보내면 될까? 틀린 말은 고칠 수 있어.';
          thought = { label: thoughtLabel, draft: state.draft, onChange: (text) => dispatch({ type: 'edit', text }) };
          bottom = (
            <PillRow>
              <PillButton label={fixing ? '이걸로 고칠래' : '보내기'} glyph="glyph-check.svg" width={250} disabled={!state.draft.trim() || !canSpeak} onPress={() => void conversation.submit()} />
              <PillButton label="다시 말할래" glyph="glyph-mic.svg" tone="orange" width={250} disabled={!canSpeak} onPress={() => void conversation.startMic()} />
            </PillRow>
          );
        } else if (state.stage === 'reply' && last) {
          past = last.child;
          buddy = last.buddy;
          bottom = (
            <PillRow>
              {canSpeak && !state.wantsToEnd ? <PillButton label="더 말할래" glyph="glyph-mic.svg" width={250} onPress={() => void conversation.startMic()} /> : null}
              <PillButton label="다 말했어" glyph="glyph-check.svg" tone="orange" width={250} disabled={!sceneCount} onPress={sayDone} />
            </PillRow>
          );
        }
        const noteRows = state.turns.flatMap((turn, index) => (turn.ignored ? [] : [{
          head: `장면 ${sceneOfTurn(index, boundary)} · ${(turn.question || turn.topic).replace(/\s+/g, ' ')}`,
          line: turn.child,
          onEdit: busy ? undefined : () => editTurn(index, false),
        }]));
        return (
          <AuthorShell label={author.title} background={authorColor.pink100} backdrop={deskBackdrop} chip={fixing ? '고치는 중' : `장면 ${scene}`} {...shell}
            overlay={notesOpen ? <NotesOverlay title={author.notesTitle} rows={noteRows} onClose={() => setNotesOpen(false)} />
              : help.open ? <HelpOverlay question={helpQuestion} hints={help.hints} loading={help.loading} error={help.error}
                onPick={pickHelp} onRetry={help.show} onOtherQuestion={askAgain} onClose={help.close} /> : null}>
            <WorkScreen
              status={fixing ? '● 고치는 중' : '● 이야기 쓰는 중'}
              sceneTag={`장면 ${scene}`}
              picture={preview}
              buddy={buddy}
              buddySmall={buddySmall}
              past={past}
              thought={thought}
              error={state.error || undefined}
              noteCount={completed.length}
              bottom={bottom}
              help={{ label: '도와줘! 이렇게 말해 볼까?', disabled: busy || waitingQuestion || question.loading, onPress: askHelp }}
              onOpenNotes={() => { stop(); setNotesOpen(true); }}
            />
          </AuthorShell>
        );
      }
      // 08 첫 번째 장면 완성.
      case 'sceneDone': {
        // 장면 1에서 아이가 마지막으로 한 말. 예전에는 아이 말과 상관없이 "장갑 깃발"이라고 했다(QA 12-02).
        const idea = sceneIdea(state.turns, boundary, 1);
        return (
          <AuthorShell label={author.sceneDoneText} background={authorColor.pink100} backdrop={deskBackdrop} {...shell}
            footer={<KidCtaButton label={author.themeCta} onPress={() => { if (fixedSceneTwo) startSceneTwo(author.sceneTwoTitle); else { stop(); setPhase('theme'); } }} />}>
            <BuddyCard tag="장면 1 ✓" eyebrow={idea ? `첫 번째 장면 완성! · “${idea}”` : '첫 번째 장면 완성!'} text={author.sceneDoneText} />
          </AuthorShell>
        );
      }
      // 20 어떤 모험을 떠나 볼까.
      case 'theme':
        return (
          <AuthorShell label={author.themeLabel} background={authorColor.pink100} title={author.themeLabel} subtitle={author.themeText} {...shell}>
            {/* 카드를 누르면 고르기만 하고, 아래 "이걸로 할래"로 확정한다. 예전엔 카드를 누르자마자 넘어가 다시 고를 틈이 없었다(QA 12-02). */}
            <CardRow top={263} after={(
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: k(32) }}>
                <PillButton label="이걸로 할래" glyph="glyph-check.svg" onPress={() => startSceneTwo(theme)} />
                <PillButton label="내 마음대로 말할래" glyph="glyph-mic.svg" tone="orange" onPress={() => startSceneTwo(author.freeTheme)} />
              </View>
            )}>
              {author.themeCards.map((card) => {
                const on = card.title === theme;
                return (
                  <PinkCard key={card.title} kind="pick" selected={on} title={card.title} text={card.note}
                    media={<CardIcon icon={`icon-${card.icon}.svg`} circle={on ? 'strong' : 'gray'} />}
                    onPress={() => setTheme(card.title)} />
                );
              })}
            </CardRow>
          </AuthorShell>
        );
      // 25-1 내 이야기 재료가 다 모였어.
      case 'ingredients': {
        // 요약을 못 받으면 카드 값이 곧 아이 말이라 "내가 한 말" 칸은 겹쳐서 뺀다.
        const firstSaid = recap.value ? sceneIdea(state.turns, boundary, 1, 30) : undefined;
        const secondSaid = recap.value ? sceneIdea(state.turns, boundary, 2, 30) : undefined;
        const loading = recap.loading;
        return (
          <AuthorShell label={author.ingredientsTitle} background={authorColor.pink100} title={author.ingredientsTitle} {...shell}
            footer={(
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: k(24) }}>
                <ChangeButton label={author.ingredientsChange} onPress={() => { stop(); setPhase('talk'); }} />
                <KidCtaButton label={author.ingredientsCta} disabled={loading} onPress={generate} />
              </View>
            )}>
            <IngredientsScreen loading={loading} quoteLabel={author.ingredientQuote} line={ingredientLine} ask={author.ingredientsAsk} items={[
              { label: author.ingredientOne, value: recap.value?.sceneOne || sceneIdea(state.turns, boundary, 1, 16), quote: firstSaid },
              { label: author.ingredientTwo, value: theme },
              { label: author.ingredientThree, value: recap.value?.sceneTwo || sceneIdea(state.turns, boundary, 2, 20), quote: secondSaid },
            ]} />
          </AuthorShell>
        );
      }
      // 24 새 장면을 그리는 중.
      case 'drawing': {
        const ready = work.status === 'ready';
        const drawingLeft = bookPages.some((page) => page.drawing);
        return (
          <AuthorShell label="새 장면을 그리고 있어" background={authorColor.pink50} backdrop={<PatternBackdrop name={authorArt.ripple} size={2520} />} title="새 장면을 그리고 있어!" {...shell}>
            <FigureBlock top={200} captionTop={813}
              figure={<BuddyFigure art="qdori-author.png" size={589} shadowCenterY={529} />}
              caption={work.status === 'error' ? work.error || '그림을 만들지 못했어.' : author.generating}>
              {work.status === 'error' ? (
                <PillRow>
                  <PillButton label="다시 만들기" glyph="glyph-refresh.svg" onPress={generate} />
                  <PillButton label="이야기 고치기" glyph="glyph-pencil.svg" tone="orange" onPress={() => { stop(); setPhase('talk'); }} />
                </PillRow>
              ) : (
                <StepPills steps={[
                  { label: '이야기 정리', done: ready },
                  { label: '그림 그리기', done: ready && !drawingLeft },
                  { label: '목소리 넣기', done: false },
                ]} />
              )}
            </FigureBlock>
          </AuthorShell>
        );
      }
      // 25 나만의 동화 지도(만든 뒤) · 26 장면 팝업(13-1). 팝업은 지도 위에 덮는다.
      case 'scenes':
      case 'view': {
        // 지도에서 장면을 누르면 고르기만 하고, [장면 보기]를 눌러야 연다(QA 12-03 · 12-15, 누르자마자 열렸다).
        // 고른 것이 없으면 아직 안 본 첫 장면을 밝혀 둔다.
        const firstUnviewed = groups.findIndex((_, index) => !viewed.includes(index));
        const highlight = mapPick >= 0 && mapPick < groups.length ? mapPick : firstUnviewed;
        const stopOf = (no: SceneNo): MapStop | null => {
          const index = groups.findIndex(group => group.scene === no);
          const group = groups[index];
          if (!group) return null;
          return {
            label: mapLayout.stopLabels[no - 1], picture: groupPicture(group.pages), drawing: group.pages.some(page => page.drawing),
            onPress: () => setMapPick(index),
          };
        };
        const cta = highlight >= 0
          ? { label: '장면 보기', onPress: () => { setMapPick(-1); openGroup(highlight); } }
          : { label: savedView ? exit.label : '다 봤어!', disabled: !groups.length, onPress: () => { stop(); if (savedView) goLibrary(); else setPhase('done'); } };
        const group = groups[view.group];
        const page = group?.pages[viewPage];
        // 시작 컷은 아이 말(턴)에서 나온 쪽이 아니라 턴이 없다. 그래도 고칠 수 있게 같은 장면의 첫 턴을 연다(QA 12-02).
        const fixTurn = page?.turn ?? group?.pages.find(item => item.turn !== null)?.turn ?? null;
        const pageCount = group?.pages.length ?? 0;
        const tag = group ? sceneTag(group.scene) : '';
        const captionName = group ? mapLayout.captions[group.scene - 1] : '';
        const popup = phase === 'view' && group && page ? (
          <ScenePopup
            tag={tag}
            title={group.scene === 1 ? work.work?.title || author.sceneOneTitle : savedView ? author.sceneTwoTitle : theme}
            text={page.text}
            quote={savedView ? undefined : pageQuote(page, state.turns)}
            quoteLabel="내가 직접 말한 생각"
            picture={page.imageUrl ?? (page.drawing ? sceneImage : null)}
            drawing={page.drawing}
            caption={viewPage + 1 >= pageCount ? `${captionName}의 마지막 장면이야` : `${captionName} ${viewPage + 1}/${pageCount}`}
            prev={viewPage > 0 ? () => showPage(view.group, viewPage - 1) : undefined}
            next={viewPage + 1 < pageCount ? () => showPage(view.group, viewPage + 1) : undefined}
            reading={work.reading}
            onRead={() => void work.read(page.text)}
            onChange={!savedView && fixTurn !== null ? () => editTurn(fixTurn, true) : undefined}
            onClose={() => { showPage(view.group, viewPage); setPhase('scenes'); }}
          />
        ) : null;
        return (
          <AuthorShell label={phase === 'view' ? tag : '나만의 동화 지도'} background={MAP_GROUND} backdrop={mapBackdrop} overlay={popup} {...shell}>
            <StoryMap layout={mapLayout} input={{ chapters, branchAt, destination: author.themes.includes(theme) ? theme : undefined }} stops={[stopOf(1), stopOf(2)]}
              current={highlight >= 0 ? (groups[highlight].scene === 1 ? 0 : 1) : undefined}
              selected={mapPick >= 0 && groups[mapPick] ? (groups[mapPick].scene === 1 ? 0 : 1) : undefined} cta={cta} />
          </AuthorShell>
        );
      }
      // 28 나만의 동화 완성.
      case 'done': {
        return (
          <AuthorShell label={author.doneTitle} background={authorColor.pink100} {...shell}>
            <CompletionScreen title={author.doneTitle} caption={doneStatus} actions={(
              <>
                <PillButton label="PDF로 저장 / 인쇄" glyph="glyph-download.svg" tone="orange" onPress={exportWork} />
                <KidCtaButton label="자격증 받기" onPress={() => { stop(); setPhase('credential'); }} />
              </>
            )} />
          </AuthorShell>
        );
      }
      // 29 동화 작가 자격증.
      case 'credential': {
        return (
          <AuthorShell label={credential.screenTitle} background={authorColor.yellow50} backdrop={<PatternBackdrop name={authorArt.sunburst} size={4968.56} />} title={credential.screenTitle} {...shell}
            footer={<ActivityDoneButtons current="author" exitLabel={exit.label} disabled={save.status === 'saving'} onExit={goLibrary} beforeLeave={() => { conversation.cancel(); work.cancel(); }} />}>
            <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, top: k(240), alignItems: 'center' }}>
              <View style={{ width: k(900), maxWidth: '100%' }}><CredentialCard content={credential} photo={credentialPhoto ? <CredentialPhoto uri={credentialPhoto} label={`${owner} 사진`} /> : null} /></View>
            </View>
            <Image source={{ uri: authorAsset('qdori-author.png') }} style={{ position: 'absolute', left: k(271), top: k(541), width: k(380), height: k(380) }} resizeMode="contain" />
          </AuthorShell>
        );
      }
    }
  })();

  return (
    <View style={{ flex: 1 }}>
      {screen}
      <ActivitySaveError result={save} />
      {work.error && phase !== 'drawing' ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: k(170), alignItems: 'center' }}>
          <KidTag label={work.error} />
        </View>
      ) : null}
      {pauseLayer}
    </View>
  );
}

/** 서버 템플릿(BE 110 AUTHOR LICENSE)이 없을 때 쓰는 동화작가 자격증 기본 문구. */
function authorCredential(owner: string, workTitle: string): CredentialContent {
  return {
    screenTitle: '동화 작가 자격증이 나왔어!', cardTitle: '동화 작가 자격증', brand: 'Q-STORY STORY LAB', theme: 'license',
    icon: 'credential/icon-book', stamp: '합격', photo: 'none',
    fields: [{ label: '이름', value: owner }, { label: '내 작품', value: workTitle }, { label: '발급', value: '큐스토리 동화연구소' }],
    guide: '', cta: '자격증 받기',
  };
}

/** 저장된 작품을 다시 열 때 그림책 쪽을 되살린다. 컷 그림책(pages)이 있으면 그것을, 없으면 생각 노트를 쓴다. */
function bookPagesOf(payload: Record<string, unknown>): BookPage[] {
  if (Array.isArray(payload.pages)) {
    const pages = payload.pages.flatMap((page) => {
      if (!page || typeof page !== 'object') return [];
      const { text, imageUrl } = page as { text?: unknown; imageUrl?: unknown };
      return typeof text === 'string' && text.trim() ? [{ text, ...(typeof imageUrl === 'string' && imageUrl ? { imageUrl } : {}) }] : [];
    });
    if (pages.length) return pages;
  }
  if (!Array.isArray(payload.notes)) return [];
  return payload.notes.flatMap((note) => {
    if (!note || typeof note !== 'object') return [];
    const { child, imageUrl } = note as { child?: unknown; imageUrl?: unknown };
    return typeof child === 'string' ? [{ text: child, ...(typeof imageUrl === 'string' && imageUrl ? { imageUrl } : {}) }] : [];
  });
}
