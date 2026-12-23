import { useTrialSession } from '@/entities/trial-session';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { useLocation, useNavigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';

import { openExternalUrl, playResponseAudio, primeResponseAudio } from '@/shared/lib';

import {
  createInitialRuntimeState,
  jumpToClip as jumpToClipTransition,
  jumpToScene as jumpToSceneTransition,
  transitionStoryRuntime,
  type QuestionAnchorId,
  type RouteOption,
  type RoutePlan,
  type SceneId,
  type StoryManifest,
  type StoryRuntimeEvent,
  type StoryRuntimeState,
} from '@/entities/story-runtime';
import { buildExitDiagnostics, clearLocalStoryProgress, loadLocalStoryProgress, resumableProgressFor, saveLocalStoryProgress, reportClientError, trackBetaEvent, getBetaSessionId, setInteractionPlaySessionId, setInteractionPlayerPhase, currentClientDiagnostics, viewportClassForWidth, type BetaEventName, type LocalStoryProgress } from '@/entities/analytics';
import { buildParentReport, addQuestionAttempt, endQuestionAttempt, upsertQuestionOutcome, type CompanionChatSummary, type QuestionOutcome } from '@/entities/report';
import {
  audioReadyWithin,
  personalizeStoryText,
} from '@/entities/narration';
import { narrationUtteranceSlug, type StoryRuntimePackage } from '@/entities/story';
import { useAuth } from '@/entities/auth';
import { useQaSession } from '@/shared/qa';
import { useChildren } from '@/entities/child';
import { recordStoryCompletion } from '@/entities/story-completion';
import { readingProgressReport, readingProgressSyncChildId, useReadingProgressSync } from '@/entities/reading-progress';
import {
  TurnRecorder,
  appendPlaySessionTurns,
  createTurnSender,
  sessionShortCode,
  type PlayEntrySource,
  type PlaySetting,
  type PlayTurn,
  type PlayTurnInput,
} from '@/entities/play-session';
import {
  useStoryNarration,
  preloadFixedNarration,
  getQuestionNarration,
  preloadQuestionNarration,
  loadNarrationSpeed,
  narrationSpeedRate,
  nextNarrationSpeed,
  saveNarrationSpeed,
} from '@/features/narrate-story';
import { trialReportNeedsCode } from '@/features/parent-pin';
import { primeRecorderAudio, useAudioRecorderAdapter } from '@/features/record-question';
import { chapterReturnNavigation, storyChaptersPath, type ChapterNavigation } from '@/features/story-library';

import {
  FIXED_AUDIO_FAILURE_RECOVERY_MS,
  QUESTION_AUDIO_HEAD_START_MS,
} from '../lib/constants';
import {
  buildStoryTimeline,
  splitQuestionOutcomesAtClip,
  type TimelineClip,
} from '../lib/story-timeline';
import {
  COMPLETION_SAVE_RETRY_DELAYS_MS,
  saveWithRetry,
  type CompletionSaveStatus,
} from '../lib/completion-save';
import {
  getBranchFamily,
  getRuntimeClip,
  getSceneIndex as getSceneIndexForPackage,
  runtimeTransitionFailureCopy,
  splitQuestionOutcomesAtScene,
} from '../lib/runtime-view';
import { resolveExit } from '../lib/exit-destination';
import { entryAction, reportWaitsForReading, showsParentReportInPlayer, trialPlayerSearch, wantsReportOnEntry } from '../lib/report-placement';
import { readingContextFor } from '../lib/reading-context';
import {
  SCENE_END_PAUSE_MS,
  dialogueResumePlan,
  isSceneEndClip,
  offersSceneEndPrompt,
  linePicturePauseMs,
  waitUnlessAborted,
} from '../lib/scene-end-pause';
import { inviteSpeech } from '../lib/question-invite-audio';
import { nameInvitePrompt } from '../lib/invite-name';
import {
  INVITE_AUTO_CONTINUE_MS,
  isAwaitingInviteFor,
  questionSkipMetadata,
  type QuestionSkipReason,
} from '../lib/question-skip';
import { preloadImages } from '../lib/preload-images';
import type { AttemptBackdropState } from '../lib/attempt-backdrop';
import { useOneStoryDerivedView } from './use-one-story-derived-view';
import { enqueueLiveBranch } from '@/entities/live-branch';

import { useLiveBranchPolling } from './use-live-branch-polling';

export function useOneStoryRuntime(
  initialStoryPackage: StoryRuntimePackage,
  tutorStudentId?: string,
  companionConversationId?: string,
  lessonId?: string,
  /**
   * 어디서 들어왔는지(Q-36). resume = 홈의 "이어서 읽기" - 이어 듣기를 묻지 않고 바로 이어 간다.
   * start = 홈에서 아이를 골라 "이야기 시작하기" - 저장된 진행이 없으면 시작 화면 없이 바로 시작한다.
   */
  entry?: 'resume' | 'start',
  /** Q-40 UT - 회차를 시작한 곳과 진행 형태(가정 HOME, 반 수업은 선생님이 고른 형태). */
  utContext?: { entrySource?: PlayEntrySource; playSetting?: PlaySetting },
  /**
   * 체험 모드(도서관 행사 등)에서 아이가 자기 이름을 눌러 시작한 재생. 같은 태블릿을 여러 아이가 차례로 쓰므로 앞 아이의
   * 이어 읽기를 묻지 않고 남기지도 않는다. 이름은 미리 채우고, 나가면 "다음 친구" 화면(exitPath)으로 간다.
   */
  kiosk?: { childName: string; exitPath: string },
  /**
   * 책 상세의 챕터 보기에서 고른 장(장면 id). 이야기가 시작되면(처음부터든 이어서든) 한 번만 그 장의
   * 처음으로 옮긴다. 이미 그 장을 읽던 중이면 읽던 자리를 그대로 둔다.
   */
  startSceneId?: string,
) {
  const entrySource = utContext?.entrySource ?? (lessonId ? 'lesson' : 'detail');
  const playSetting: PlaySetting = utContext?.playSetting ?? (lessonId ? 'WHOLE_CLASS' : 'HOME');
  // 수업 회차의 완주 기록에 진행 형태를 함께 싣는다 - 개별이면 서버가 반 수업이 아니라 그 학생의 기록으로 남긴다.
  const lessonPlaySetting = useMemo(
    () => (lessonId && playSetting !== 'HOME' ? { playSetting } : {}),
    [lessonId, playSetting],
  );
  // 실시간 새 분기 생성이 READY가 되면(폴링 effect 아래 참고) GET /v1/stories/{storyId}/content를
  // 재조회해 이 값을 교체한다 - storyPackage를 부모로부터 받은 그대로 쓰지 않고 로컬 상태로 감싸는
  // 이유는 이것 하나뿐이다. 그 갱신 전까지는 항상 부모가 최초에 넘긴 패키지와 동일하다.
  const [storyPackage, setStoryPackage] = useState(initialStoryPackage);
  const storyManifest = storyPackage.manifest;
  const storyPresentation = storyPackage.presentation;
  const TOTAL_SCENES = storyPresentation.scenes.length;
  const storyTimeline = useMemo(() => buildStoryTimeline(storyManifest), [storyManifest]);
  const trackStoryEvent = useCallback(
    (eventName: BetaEventName, metadata: Record<string, string | number | boolean> = {}) => {
      // 재생 실패는 퍼널 이벤트와 별개로 운영 알림(Grafana client-error-spike)에도 보낸다.
      if (eventName === 'playback_issue') {
        reportClientError({
          kind: 'PLAYBACK',
          message: [metadata.issue_type, metadata.audio_source, metadata.failure_code].filter(Boolean).join(' '),
          storyId: storyManifest.storyId,
          sceneId: typeof metadata.scene_id === 'string' ? metadata.scene_id : undefined,
        });
      }
      return trackBetaEvent(eventName, {
        story_version: storyManifest.contentVersion,
        ...metadata,
      });
    },
    [storyManifest.contentVersion, storyManifest.storyId],
  );
  const getSceneIndex = useCallback(
    (state: Parameters<typeof getSceneIndexForPackage>[0]) =>
      getSceneIndexForPackage(state, storyPackage),
    [storyPackage],
  );

  const navigate = useNavigate();
  const location = useLocation();
  const { width, height } = useWindowDimensions();
  const isWide = width >= 900;
  const isShort = height < 720;
  // 휴대폰 세로 폭 - 시작/리포트의 상단 바와 읽기 카드 여백을 압축하는 기준.
  // isWide(900)와 사이의 태블릿 폭은 기존 데스크톱형 배치를 그대로 쓴다.
  const isNarrow = width < 600;
  // 휴대폰 가로처럼 아주 낮은 화면(390px 안팎) - 카드가 그림을 다 덮고 버튼이 잘렸다(10/24). 카드를 줄여 버튼까지 한 화면에.
  const isCompact = height < 480;
  const recorder = useAudioRecorderAdapter();
  const { state: authState } = useAuth();
  const qaSession = useQaSession();
  const { selectedChild } = useChildren();
  // Q-39: 이 회차의 id(= 상시대화 conversationId, 서버 play_session id). 처음엔 OneStoryPage가 준 id를 쓰고,
  // 처음부터 다시 읽으면 새 id, 이어서 읽으면 저장해 둔 회차 id로 바꿔 대화 기록과 리포트가 한 회차로 이어진다.
  const trial = useTrialSession();
  const [sessionId, setSessionId] = useState(() => trial?.local.id ?? companionConversationId ?? crypto.randomUUID());
  // 대화 원장(BE conversation_record) 귀속 - 아이는 완주 기록과 같은 규칙으로 정한다: 선생님
  // 세션은 tutorStudentId만, 부모 세션은 홈에서 고른 아이. 세션 id는 상시대화와 같은 conversationId.
  const conversationAttribution = useMemo(
    () => ({
      sessionId,
      childId:
        !tutorStudentId && authState.status === 'authenticated' && authState.user.role === 'PARENT'
          ? selectedChild?.id
          : undefined,
      tutorStudentId,
      lessonId,
    }),
    [sessionId, tutorStudentId, lessonId, authState, selectedChild?.id],
  );
  // Q-39 대화 기록기 - 그레텔 대화·질문 초대의 줄을 모아 몇 초에 한 번 서버로 보낸다. 로그인하지 않았어도
  // 통계 세션 id로 익명으로 보낸다(UT 기록). 토큰은 ref로 읽어 기록기를 다시 만들지 않는다.
  const turnTokenRef = useRef<string | null>(null);
  const sessionIdRef = useRef(sessionId);
  const turnRecorderRef = useRef<TurnRecorder | null>(null);
  /** 기록기는 처음 쓸 때 만든다(렌더 중이 아니라 effect·핸들러에서만 부른다). */
  const getTurnRecorder = useCallback(() => {
    turnRecorderRef.current ??= new TurnRecorder(
      sessionIdRef.current,
      { storyId: storyManifest.storyId, contentVersion: storyManifest.contentVersion },
      {
        initialTurns: trial?.turns as PlayTurn[] | undefined,
        onRecord: turns => trial?.patch('READING', { turns }),
        // QA 예시 체험(qaSample)은 서버에 회차가 없다. 대화 줄은 iframe 메모리에만 두고 보내지 않는다.
        send: trial?.local.qaSample
          ? () => Promise.resolve()
          : createTurnSender({
            getToken: () => turnTokenRef.current,
            getBetaSessionId,
            append: appendPlaySessionTurns,
          }),
      },
    );
    return turnRecorderRef.current;
  }, [trial, storyManifest.contentVersion, storyManifest.storyId]);
  useEffect(() => {
    sessionIdRef.current = sessionId;
    getTurnRecorder().startSession(sessionId);
  }, [getTurnRecorder, sessionId]);
  // 화면 사용 기록·화면 녹화가 이 회차에 이어지게 회차 id를 알려 준다(플레이어를 떠나면 지운다).
  useEffect(() => {
    setInteractionPlaySessionId(sessionId);
  }, [sessionId]);
  useEffect(
    () => () => {
      setInteractionPlaySessionId(null);
      setInteractionPlayerPhase(null);
    },
    [],
  );
  const [liveTurns, setLiveTurns] = useState<PlayTurn[]>([]);
  // 방금 저장한 완주 기록 id - 실시간 리포트가 서버 분석(관심·대화 카드)을 받아 오는 데 쓴다.
  const [completedRecordId, setCompletedRecordId] = useState<string | null>(null);
  // 완주 기록 저장 상태(lib/completion-save) - 실패하면 완주 화면이 알리고 [다시 저장하기]를 준다.
  const [completionSaveStatus, setCompletionSaveStatus] = useState<CompletionSaveStatus>('idle');
  // 이번 회차의 완주 저장 요청 - 다시 저장할 때 같은 내용을 보낸다. 처음부터 다시 읽으면 비운다.
  const completionSaveRef = useRef<(() => ReturnType<typeof recordStoryCompletion>) | null>(null);
  // 이 회차에서 처음 읽은 장면과 가장 멀리 읽은 장면 - 리포트의 "읽은 범위".
  const readFromSceneRef = useRef<string | null>(null);
  const readThroughSceneRef = useRef<string | null>(null);
  const turnToken = authState.status === 'authenticated' ? authState.token : null;
  useEffect(() => {
    turnTokenRef.current = turnToken;
  }, [turnToken]);
  useEffect(() => {
    const diagnostics = currentClientDiagnostics();
    getTurnRecorder().setContext({
      storyId: storyManifest.storyId,
      contentVersion: storyManifest.contentVersion,
      childId: conversationAttribution.childId ?? null,
      tutorStudentId: tutorStudentId ?? null,
      lessonId: lessonId ?? null,
      // Q-40 UT - 회차 조건(어디서 시작했는지, 진행 형태, 기기). 서버는 처음 값을 남긴다.
      entrySource,
      playSetting,
      devicePlatform: diagnostics.platform_class,
      deviceBrowser: diagnostics.browser_family,
      viewportClass: viewportClassForWidth(typeof window === 'undefined' ? null : window.innerWidth),
    });
  }, [conversationAttribution.childId, entrySource, lessonId, playSetting, storyManifest.contentVersion, storyManifest.storyId, getTurnRecorder, tutorStudentId]);
  // 화면을 떠날 때 남은 줄을 보낸다.
  useEffect(() => () => {
    void getTurnRecorder().flush();
  }, [getTurnRecorder]);
  /** 대화 한 줄을 기록한다(seq·시각은 기록기가 붙인다). */
  const recordTurn = useCallback(
    (input: PlayTurnInput) => {
      const turn = getTurnRecorder().record(input);
      setLiveTurns(getTurnRecorder().history.slice());
      return turn;
    },
    [getTurnRecorder],
  );
  /** 새 읽기(처음부터)를 새 회차로 시작한다 - 앞 회차의 완주 기록을 덮어쓰지 않게. */
  const beginNewSession = useCallback(() => {
    const next = trial?.local.id ?? crypto.randomUUID();
    getTurnRecorder().startSession(next, 1);
    setSessionId(next);
    setLiveTurns([]);
    setCompletedRecordId(null);
    readFromSceneRef.current = null;
    readThroughSceneRef.current = null;
  }, [getTurnRecorder, trial]);
  // 낭독 속도(토끼·거북이) - 플레이어 햄버거 메뉴에서 바꾼다. 이 기기에만 남는다.
  const [narrationSpeed, setNarrationSpeed] = useState(loadNarrationSpeed);
  const toggleNarrationSpeed = useCallback(() => {
    setNarrationSpeed((key) => {
      const next = nextNarrationSpeed(key);
      saveNarrationSpeed(next);
      return next;
    });
  }, []);
  const {
    speak: speakNarration,
    stop: stopNarration,
    pause: pauseNarration,
    resume: resumeNarration,
    state: narrationState,
  } = useStoryNarration(storyPackage.audioAssets, storyManifest.storyId, narrationSpeedRate(narrationSpeed));
  const initialState = useMemo(
    () => createInitialRuntimeState(storyManifest),
    [storyManifest],
  );
  const [runtimeState, setRuntimeState] =
    useState<StoryRuntimeState>(initialState);
  const runtimeRef = useRef<StoryRuntimeState>(initialState);
  const storyStartedAtRef = useRef<number | null>(null);
  const trackedScenesRef = useRef(new Set<string>());
  const trackedQuestionInvitesRef = useRef(new Set<string>());
  const completionTrackedRef = useRef(false);
  const trackedPlaybackResultsRef = useRef(new Set<string>());
  const activeNarrationIdRef = useRef<string | null>(null);
  // 그레텔 대화(아이가 연 대화)가 열려 있는 동안 - 낭독 effect가 새 대사를 시작하지 않는다.
  const dialogueHoldRef = useRef(false);
  // 지금 재생 중인 낭독 effect의 AbortController - 대화를 열 때 질문 초대 음성·분기 응답 음성까지 끊는다.
  const playbackAbortRef = useRef<AbortController | null>(null);
  // 홈에서 아이를 선택하고 들어왔으면 그 이름으로 미리 채운다. 데모(/demo)처럼 선택된 아이가
  // 없으면 빈 입력으로 남는다(IdlePanel이 이 경우에만 입력 UI를 보여준다).
  const [childNameInput, setChildNameInput] = useState(() => kiosk?.childName ?? selectedChild?.name ?? '');
  const [childName, setChildName] = useState('');
  const [parentMessage, setParentMessage] = useState<string | null>(null);
  const [activeBranchVisualId, setActiveBranchVisualId] =
    useState<string | null>(null);
  // 질문 초대 시도 장면 배경 - 그레텔 대화가 막힌 줄에서 세우고, 시도 장면이 끝나면 푼다(lib/attempt-backdrop).
  const [attemptBackdrop, setAttemptBackdrop] =
    useState<AttemptBackdropState | null>(null);
  const [branchCaption, setBranchCaption] = useState<{
    text: string;
    speakerId: string;
    progress: number | null;
  } | null>(null);
  const [captionVisible, setCaptionVisible] = useState(true);
  const [narrationAttempt, setNarrationAttempt] = useState(0);
  // 장면 끝 쉼 - 장면의 마지막 대사가 끝난 뒤 다음 장면으로 넘어가기 전 잠깐 멈춘다(아이가 물어볼 틈).
  // auto=false면 아이가 무언가를 눌러 자동 넘김을 멈춘 상태 - "이어 듣기"·"다음 장면"으로 넘어간다.
  const [sceneEndPause, setSceneEndPause] = useState<{ clipId: string; auto: boolean } | null>(null);
  // 질문 초대 바로 앞 대사가 끝난 뒤 큐돌이만 밝게 두고 아이가 누르기를 기다리는 대사 id(QA 12-02).
  const [inviteBeckonClipId, setInviteBeckonClipId] = useState<string | null>(null);
  const [questionOutcomes, setQuestionOutcomes] = useState<QuestionOutcome[]>(
    [],
  );
  const [storyDurationSeconds, setStoryDurationSeconds] = useState<
    number | null
  >(null);
  const [parentReportVisible, setParentReportVisible] = useState(false);
  // 체험 리포트는 보호자 코드를 정했으면 코드를 맞힌 뒤에만 연다(완료 화면 버튼·report=1 주소 모두). 마무리 화면과 같은 규칙.
  const [guardianGateVisible, setGuardianGateVisible] = useState(false);
  const [completionSurveyVisible, setCompletionSurveyVisible] = useState(false);
  // 리포트 후기 카드에서 고른 첫 답(아이 즐거움). 설문을 열 때 미리 채운다.
  const [completionSurveyEnjoyment, setCompletionSurveyEnjoyment] = useState<string | null>(null);
  // record() 응답의 companionChatSummary를 담아 실시간 리포트가 별도 왕복 없이 렌더한다.
  // history 상세 화면은 자체적으로 detail을 다시 조회하므로 이 state를 공유하지 않는다.
  const [companionChatSummary, setCompanionChatSummary] =
    useState<CompanionChatSummary | null>(null);
  const runCompletionSave = useCallback(() => {
    const save = completionSaveRef.current;
    if (!save) return;
    setCompletionSaveStatus('saving');
    void saveWithRetry(save, COMPLETION_SAVE_RETRY_DELAYS_MS)
      .then((saved) => {
        if (completionSaveRef.current !== save) return;
        if (saved.companionChatSummary) {
          setCompanionChatSummary(saved.companionChatSummary);
        }
        setCompletedRecordId(saved.id);
        setCompletionSaveStatus('saved');
      })
      .catch(() => {
        if (completionSaveRef.current === save) setCompletionSaveStatus('failed');
      });
  }, []);
  // 저장에 실패한 뒤 연결이 돌아오면 한 번 더 저장한다 - 선생님이 버튼을 못 보고 지나가도 기록이 남게.
  useEffect(() => {
    if (completionSaveStatus !== 'failed' || typeof window === 'undefined') return undefined;
    window.addEventListener('online', runCompletionSave);
    return () => window.removeEventListener('online', runCompletionSave);
  }, [completionSaveStatus, runCompletionSave]);
  const [resumeCandidate, setResumeCandidate] =
    useState<LocalStoryProgress | null>(() => {
      const local = loadLocalStoryProgress();
      const checkpoint = trial?.local.parts.READING?.snapshot;
      const saved = trial ? (checkpoint?.state ? { ...checkpoint, version: 1, savedAt: new Date().toISOString() } as LocalStoryProgress : local?.sessionId === trial.local.id ? local : null) : local;
      // 책 상세·서재의 "처음부터"(restart=1)는 남은 진행을 묻지 않고 1장부터 연다.
      if (new URLSearchParams(location.search).get('restart') === '1') return null;
      const chapterSessionId = (location.state as { chapterReturnSessionId?: string } | null)?.chapterReturnSessionId;
      // 같은 아이가 챕터를 고르고 돌아온 체험은 이어 간다. 다음 아이의 새 체험은 여전히 처음부터 시작한다.
      if (chapterSessionId && saved?.sessionId === chapterSessionId && saved.storyId === storyPackage.storyId) return saved;
      return kiosk ? null : resumableProgressFor(saved, storyPackage.storyId, selectedChild?.id);
    });
  // restart=1은 처음 열 때 한 번만 쓴다. 주소에 남겨 두면 읽는 도중 새로고침할 때 또 1장으로 돌아간다.
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('restart') !== '1') return;
    params.delete('restart');
    const search = params.toString();
    navigate({ pathname: location.pathname, search: search ? `?${search}` : '' }, { replace: true, state: location.state });
    // 처음 한 번만 실행한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [homeMenuVisible, setHomeMenuVisible] = useState(false);
  const [chaptersOpen, setChaptersOpen] = useState(false);
  const parentReport = useMemo(
    () =>
      buildParentReport(storyPackage.reportCopy, questionOutcomes, {
        durationSeconds: storyDurationSeconds,
        branchAssetId: storyPackage.branchIllustrationAssetId,
        branchSummary: storyPackage.branchReportSummary,
        companionChat: companionChatSummary,
      }),
    [companionChatSummary, questionOutcomes, storyDurationSeconds, storyPackage],
  );

  const elapsedStorySeconds = useCallback(() => {
    if (storyStartedAtRef.current === null) {
      return storyDurationSeconds ?? 0;
    }
    return Math.max(
      0,
      Math.round((Date.now() - storyStartedAtRef.current) / 1000),
    );
  }, [storyDurationSeconds]);

  /**
   * 완주·중단 기록(recordStoryCompletion)에 보낼 내용 - 완주 effect와 도중 나가기(saveExitedSession)가 같은 규칙을 쓴다.
   * 아이(childId)는 대화 원장 귀속과 같은 규칙(conversationAttribution): 선생님 세션은 없고 보호자 세션은 홈에서 고른 아이.
   */
  const completionInput = useCallback(
    (endStatus: 'COMPLETED' | 'EXITED', durationSeconds: number) => ({
      storyId: storyPackage.storyId,
      durationSeconds,
      outcomes: questionOutcomes,
      tutorStudentId,
      childId: conversationAttribution.childId,
      companionConversationId: sessionId,
      lessonId,
      ...lessonPlaySetting,
      endStatus,
      contentVersion: storyManifest.contentVersion,
      readFromSceneId: readFromSceneRef.current ?? undefined,
      readThroughSceneId: readThroughSceneRef.current ?? undefined,
    }),
    [conversationAttribution.childId, lessonId, lessonPlaySetting, questionOutcomes, sessionId, storyManifest.contentVersion, storyPackage.storyId, tutorStudentId],
  );

  const persistCurrentProgress = useCallback(() => {
    const progress = {
      state: runtimeRef.current,
      storyId: storyPackage.storyId,
      childName,
      // 이어서 읽기가 이 진행을 남긴 아이로 재생·기록되게 한다(Q-36). 데모·선생님 세션은 없다.
      childId: conversationAttribution.childId,
      elapsedSeconds: elapsedStorySeconds(),
      questionOutcomes,
      // Q-39: 이어서 읽으면 같은 회차·다음 줄 번호로 이어 간다.
      sessionId,
      nextTurnSeq: getTurnRecorder().nextSeq,
      readFromSceneId: readFromSceneRef.current ?? undefined,
      readThroughSceneId: readThroughSceneRef.current ?? undefined,
    };
    if (progress.state.status !== 'idle') trial?.patch('READING', progress);
    return saveLocalStoryProgress(progress);
  }, [trial, childName, conversationAttribution.childId, elapsedStorySeconds, questionOutcomes, sessionId, storyPackage.storyId, getTurnRecorder]);

  // 읽은 범위 - 장면이 바뀔 때마다 처음 장면과 가장 멀리 간 장면을 갱신한다.
  useEffect(() => {
    if (!('sceneId' in runtimeState)) return;
    const current = runtimeState.sceneId;
    const order = storyManifest.scenes.map((candidate) => candidate.id as string);
    readFromSceneRef.current ??= current;
    if (!readThroughSceneRef.current || order.indexOf(current) > order.indexOf(readThroughSceneRef.current)) {
      readThroughSceneRef.current = current;
    }
    getTurnRecorder().setContext({
      readFromSceneId: readFromSceneRef.current,
      readThroughSceneId: readThroughSceneRef.current,
    });
  }, [runtimeState, storyManifest.scenes, getTurnRecorder]);
  // 머뭇거림 기록에 플레이어 상태를 붙인다 - 낭독을 듣는 중의 멈춤과 막혀서 멈춘 것을 나눠 본다.
  useEffect(() => {
    setInteractionPlayerPhase(runtimeState.status);
  }, [runtimeState.status]);

  useEffect(() => {
    if (runtimeState.status === 'complete' && authState.status === 'authenticated') {
      // 로그인 사용자는 완주 기록이 서버에 저장되므로 끝까지 읽은 순간 이어 읽기 기록을 지운다(나가기 여부와 무관).
      // 비로그인 데모는 가입 뒤 동기화에 쓰이도록 완료 상태로 남긴다.
      clearLocalStoryProgress();
    } else if (runtimeState.status !== 'idle') {
      persistCurrentProgress();
    }
  }, [authState.status, persistCurrentProgress, runtimeState]);

  // 보호자가 고른 아이로 집에서 읽는 회차는 서버에도 진행을 남긴다. 다른 기기의 서재와 챕터 보기가 이걸 본다.
  // 반 수업 · 체험 모드 · 선생님 세션 · /demo는 뺀다. 장면이나 완독 여부가 바뀔 때만 보내고 실패는 넘긴다.
  useReadingProgressSync({
    token: turnToken,
    childId: readingProgressSyncChildId({
      role: authState.status === 'authenticated' ? authState.user.role : null,
      childId: conversationAttribution.childId,
      lessonId,
      tutorStudentId,
      kiosk: Boolean(kiosk),
      demo: entrySource === 'demo',
    }),
    storyId: storyManifest.storyId,
    report: readingProgressReport(runtimeState),
  });

  useEffect(() => {
    if (runtimeState.status !== 'playing-fixed') return;
    if (trackedScenesRef.current.has(runtimeState.sceneId)) return;
    trackedScenesRef.current.add(runtimeState.sceneId);
    void trackStoryEvent('scene_reached', { scene_id: runtimeState.sceneId });
  }, [runtimeState, trackStoryEvent]);

  useEffect(() => {
    if (runtimeState.status !== 'awaiting-question') return;
    const inviteKey = `${runtimeState.anchorId}:${runtimeState.questionRound}`;
    if (trackedQuestionInvitesRef.current.has(inviteKey)) return;
    trackedQuestionInvitesRef.current.add(inviteKey);
    void trackStoryEvent('question_invite_shown', {
      anchor_id: runtimeState.anchorId,
      scene_id: runtimeState.sceneId,
    });
  }, [runtimeState, trackStoryEvent]);

  const rememberQuestionOutcome = useCallback(
    (
      anchorId: QuestionAnchorId,
      plan: RoutePlan,
      selectedOption?: Pick<
        RouteOption,
        'label' | 'meaning' | 'actionFamilyId'
      >,
      extras?: Pick<QuestionOutcome, 'viaSuggestion' | 'suggestionLabel'>,
    ) => {
      if (
        plan.route === 'CLARIFY_ONCE' ||
        plan.route === 'SKIP_CONTINUE'
      ) {
        return;
      }
      const outcome: QuestionOutcome = {
        anchorId,
        childRelevantMeaning: plan.childRelevantMeaning,
        route: plan.route,
        responseText: plan.text,
        actionFamilyId:
          selectedOption?.actionFamilyId ?? plan.actionFamilyId ?? null,
        selectedOption,
        ...extras,
      };
      // 같은 질문 지점에서 앞서 "실패해 본" 시도는 이어 받는다.
      setQuestionOutcomes((current) => upsertQuestionOutcome(current, outcome));
    },
    [],
  );

  // manifest: 방금 재조회한 패키지로 바로 검증해야 할 때(실시간 분기 READY) 넘긴다. setStoryPackage 직후에는
  // 이 콜백이 아직 옛 storyManifest를 잡고 있어 새 family를 못 찾기 때문이다.
  const commitEvent = useCallback((event: StoryRuntimeEvent, manifest: StoryManifest = storyManifest) => {
    const previousState = runtimeRef.current;
    const transition = transitionStoryRuntime(
      manifest,
      previousState,
      event,
    );
    if (!transition.ok) {
      // 코드는 노출하지 않는다 - 사용자에게는 STALE_REVISION 같은 기술 문구 대신 상황별 카피만
      // 보여주고, 코드는 위 analytics 이벤트로만 전송된다.
      setParentMessage(runtimeTransitionFailureCopy(transition.failure.code));
      return false;
    }
    runtimeRef.current = transition.state;
    setRuntimeState(transition.state);
    if (transition.state.status === 'playing-fixed') {
      setParentMessage(null);
    }
    return true;
  }, [storyManifest]);

  const {
    currentClip,
    sceneIndex,
    displayedSceneIndex,
    scene,
    speaker,
    questionInviteAnchor,
    activeQuestionAnchor,
    isQuestionInvitePlayback,
    isBranchPlaybackState,
    isPlaybackDockState,
    isBeforeQuestionInvite,
    spokenText,
    captionSpeaker,
    displayedSubtitle,
    branchCaptionSpeaker,
    displayedBranchSubtitle,
    subtitleWindow,
    illustration,
    visualAssetId,
    attemptBackdropAt,
    attemptBackdropShown,
  } = useOneStoryDerivedView({
    runtimeState,
    storyPackage,
    narrationState,
    childName,
    activeBranchVisualId,
    branchCaption,
    resumeCandidate,
    attemptBackdrop,
  });

  // 세운 질문 지점을 벗어났으면 배경 상태도 지운다 - 처음부터 다시 읽어 같은 질문 지점에 와도 지난 배경이 되살아나지 않게.
  if (attemptBackdrop && attemptBackdrop.key !== attemptBackdropAt) {
    setAttemptBackdrop(null);
  }

  /**
   * 시도 장면 배경을 세운다 - assetId는 서버가 고른 그림(없으면 null = 지금 그림 강조). 질문 초대를 기다리는 중에만 세우고,
   * 그 질문 지점을 벗어나면 derived view가 저절로 푼다.
   */
  const showAttemptBackdrop = useCallback(
    (assetId: string | null, uri?: string) => {
      if (attemptBackdropAt) setAttemptBackdrop(uri ? { assetId, uri, key: attemptBackdropAt } : { assetId, key: attemptBackdropAt });
    },
    [attemptBackdropAt],
  );
  const clearAttemptBackdrop = useCallback(() => setAttemptBackdrop(null), []);

  useEffect(() => {
    if (
      runtimeState.status !== 'playing-fixed' ||
      !currentClip ||
      activeNarrationIdRef.current === currentClip.id ||
      dialogueHoldRef.current
    ) {
      return;
    }
    activeNarrationIdRef.current = currentClip.id;
    setActiveBranchVisualId(null);
    const controller = new AbortController();
    playbackAbortRef.current = controller;
    let cancelled = false;
    let recoveryTimer: ReturnType<typeof setTimeout> | null = null;
    const playCurrentClip = async () => {
      // 질문 초대는 미리 녹음한 음성이 있으면 그걸 튼다(question-invite-audio.ts). 녹음이 없거나 아이 이름이 들어가
      // 녹음과 말이 달라졌으면 실시간으로 만든다. 늦거나 실패하면 녹음한 음성(없으면 기기 TTS)으로 넘어간다.
      if (questionInviteAnchor && inviteSpeech(storyPackage, questionInviteAnchor, childName).live) {
        const remoteAudio = await audioReadyWithin(
          getQuestionNarration({
            storyId: storyManifest.storyId,
            anchor: questionInviteAnchor,
            text: spokenText,
          }),
          QUESTION_AUDIO_HEAD_START_MS,
        );
        if (
          remoteAudio &&
          (await playResponseAudio(remoteAudio, controller.signal))
        ) {
          return;
        }
        await speakNarration({
          id: currentClip.id,
          text: spokenText,
          speakerId: currentClip.speakerId,
          language: 'ko-KR',
        });
        return;
      }
      await speakNarration({
        id: currentClip.id,
        text: spokenText,
        speakerId: currentClip.speakerId,
        language: 'ko-KR',
      });
    };
    playCurrentClip()
      .then(() => {
        if (!cancelled && runtimeRef.current.status === 'playing-fixed') {
          // 장면의 마지막 대사 - 바로 다음 장면으로 가지 않고 잠깐 쉰다(activeNarrationIdRef는 그대로 둬
          // 같은 대사를 다시 틀지 않는다). 쉼이 끝나면 advanceFromSceneEnd가 AUDIO_ENDED를 보낸다.
          // 두 장면에 한 번만 묻고(offersSceneEndPrompt), 물을 때는 아이가 누를 때까지 기다린다(auto: false, QA 12-02).
          // 묻지 않는 장면은 쉬지 않고 바로 다음 장면으로 간다.
          if (
            isSceneEndClip(storyManifest, runtimeRef.current, currentClip.id)
            && offersSceneEndPrompt(getSceneIndexForPackage(runtimeRef.current, storyPackage))
          ) {
            setSceneEndPause({ clipId: currentClip.id, auto: false });
            return;
          }
          // 다음이 질문 초대면 바로 넘기지 않는다. 화면을 어둡게 하고 큐돌이만 반짝이며 아이가 누르기를 기다린다
          // (activeNarrationIdRef는 그대로 둬 같은 대사를 다시 틀지 않는다). 누르면 advanceFromInviteBeckon이 넘긴다.
          if (isBeforeQuestionInvite) {
            setInviteBeckonClipId(currentClip.id);
            return;
          }
          // 같은 장면에서 그림이 바뀌는 줄이면 잠깐 쉬어 아이가 그림을 볼 틈을 준다(QA 12-02).
          // 대화를 열면 controller가 끊겨 AbortError로 빠지고, 닫을 때 이 대사를 다시 틀어 준다.
          const pauseMs = linePicturePauseMs(
            storyManifest,
            storyPackage.presentation.utteranceByClipId,
            runtimeRef.current,
            currentClip.id,
          );
          if (pauseMs > 0) {
            return waitUnlessAborted(pauseMs, controller.signal).then(() => {
              if (cancelled || runtimeRef.current.status !== 'playing-fixed') return;
              activeNarrationIdRef.current = null;
              commitEvent({ type: 'AUDIO_ENDED', clipId: currentClip.id });
            });
          }
          activeNarrationIdRef.current = null;
          commitEvent({ type: 'AUDIO_ENDED', clipId: currentClip.id });
        }
      })
      .catch((error: unknown) => {
        if (
          cancelled ||
          (error instanceof Error && error.name === 'AbortError')
        ) {
          return;
        }
        activeNarrationIdRef.current = null;
        void trackStoryEvent('playback_issue', {
          issue_type: 'fixed_audio_failed',
          scene_id: runtimeState.sceneId,
          clip_id: currentClip.id,
          audio_state: 'failed',
          audio_source: 'fixed',
          runtime_status: runtimeState.status,
          failure_code: 'FIXED_AUDIO_PLAYBACK_FAILED',
          retryable: true,
        });
        setParentMessage(
          '낭독 음성은 재생하지 못했지만 글로 확인했어요. 잠시 뒤 이야기를 계속할게요.',
        );
        recoveryTimer = setTimeout(() => {
          const latestClip = getRuntimeClip(runtimeRef.current, storyPackage);
          if (
            !cancelled &&
            runtimeRef.current.status === 'playing-fixed' &&
            latestClip?.id === currentClip.id
          ) {
            commitEvent({ type: 'AUDIO_ENDED', clipId: currentClip.id });
          }
        }, FIXED_AUDIO_FAILURE_RECOVERY_MS);
      });
    return () => {
      cancelled = true;
      if (recoveryTimer) {
        clearTimeout(recoveryTimer);
      }
      controller.abort();
    };
  }, [
    commitEvent,
    currentClip,
    isBeforeQuestionInvite,
    childName,
    questionInviteAnchor,
    narrationAttempt,
    runtimeState,
    speakNarration,
    spokenText,
    storyManifest,
    storyPackage,
    trackStoryEvent,
  ]);

  useEffect(() => {
    const audioIds = storyManifest.scenes
      .slice(sceneIndex, Math.min(sceneIndex + 2, TOTAL_SCENES))
      .flatMap((preloadScene) =>
        preloadScene.audioGroupIds.flatMap(
          (groupId) =>
            storyManifest.audioGroups.find(
              (group) => group.id === groupId,
            )?.clips.map((clip) => clip.id) ?? [],
        ),
      );
    preloadFixedNarration(audioIds, storyPackage.audioAssets);
  }, [
    sceneIndex,
    TOTAL_SCENES,
    storyManifest.audioGroups,
    storyManifest.scenes,
    storyPackage.audioAssets,
  ]);

  // 오디오 프리로드와 같은 "현재+다음 장면" 윈도 - 한 챕터가 재생되는 동안 다음 챕터 삽화가
  // 이미 브라우저 캐시에 들어가 있어야, 챕터가 바뀌는 순간 로딩이 보이지 않는다. 동시 요청 수
  // 제한은 preloadImages 안에 있다.
  useEffect(() => {
    const imageUris = storyManifest.scenes
      .slice(sceneIndex, Math.min(sceneIndex + 2, TOTAL_SCENES))
      .flatMap((preloadScene) =>
        preloadScene.visualStateIds.flatMap((visualStateId) => {
          const masterAssetId = storyManifest.visualStates.find(
            (visualState) => visualState.id === visualStateId,
          )?.masterAssetId;
          if (!masterAssetId) {
            return [];
          }
          return [storyPackage.illustrationForAssetId(masterAssetId).uri];
        }),
      );
    // 그 장면 질문에서 고를 수 있는 행동의 전개 그림도 - [그렇게 해보기] 직후 그림을 받는 동안 빈 화면이 보였다(10/19 QA).
    const branchUris = storyManifest.questionAnchors
      .filter((anchor) =>
        storyManifest.scenes
          .slice(sceneIndex, Math.min(sceneIndex + 2, TOTAL_SCENES))
          .some((preloadScene) => preloadScene.id === anchor.sceneId),
      )
      .flatMap((anchor) => anchor.fallbackFamilyIds)
      .flatMap((familyId) => {
        const branchAssetId = storyPackage.branchIllustrationAssetId(familyId);
        return branchAssetId ? [storyPackage.illustrationForAssetId(branchAssetId).uri] : [];
      });
    void preloadImages([...imageUris, ...branchUris]);
  }, [
    sceneIndex,
    TOTAL_SCENES,
    storyManifest.questionAnchors,
    storyManifest.scenes,
    storyManifest.visualStates,
    storyPackage,
  ]);

  useEffect(() => {
    return () => {
      void stopNarration();
    };
  }, [stopNarration]);

  useEffect(() => {
    if (
      runtimeState.status !== 'complete' ||
      storyDurationSeconds !== null ||
      storyStartedAtRef.current === null
    ) {
      return;
    }
    const durationSeconds = Math.max(
      1,
      Math.round((Date.now() - storyStartedAtRef.current) / 1000),
    );
    setStoryDurationSeconds(durationSeconds);
    if (!completionTrackedRef.current) {
      completionTrackedRef.current = true;
      void trackStoryEvent('story_completed', {
        duration_seconds: durationSeconds,
        question_count: questionOutcomes.length,
        changed_scene_count: parentReport.changedSceneCount,
      });
      // 로그인한 경우에만 저장 - 익명 데모(/demo)는 계정이 없어 남길 곳이 없다. 저장이 실패하면 몇 번 더 시도하고,
      // 그래도 안 되면 완주 화면에 알린다 - 리포트·수업 완료·보호자 알림이 모두 이 기록에서 나온다.
      if (authState.status === 'authenticated') {
        const token = authState.token;
        readThroughSceneRef.current = storyManifest.endingSceneId;
        const input = completionInput('COMPLETED', durationSeconds);
        // 대화 줄을 먼저 다 보낸 뒤 완주를 저장한다 - 서버 분석이 이 회차 대화를 빠짐없이 보게.
        completionSaveRef.current = () =>
          getTurnRecorder()
            .flush()
            .then(() => recordStoryCompletion(token, input));
        runCompletionSave();
      }
    }
  }, [
    authState,
    completionInput,
    getTurnRecorder,
    storyManifest.endingSceneId,
    parentReport.changedSceneCount,
    questionOutcomes.length,
    runtimeState.status,
    storyDurationSeconds,
    trackStoryEvent,
    runCompletionSave,
  ]);

  /**
   * Q-34: 가정 세션은 "이야기 시작하기"(이어서 듣기) 탭에서 마이크 권한을 미리 받아 둔다 - 질문 초대가 끝나면
   * 탭 없이 바로 녹음을 시작하려고. 결과는 페이지 안 녹음기끼리 공유된다. 거절·미지원이면 아무 안내 없이
   * 기존 "말하기" 버튼 방식으로 남는다. 반 수업은 버튼으로 시작하므로 미리 묻지 않는다.
   */
  const prepareMicrophoneForAutoListen = useCallback(() => {
    primeRecorderAudio();
    if (lessonId || recorder.permissionState !== 'unknown' || recorder.permissionRequestPending) {
      return;
    }
    void recorder.requestPermission();
  }, [lessonId, recorder]);

  /** 화면에 남은 재생 흔적(안내 문구·분기 그림·분기 자막·재생 중 대사 id)을 비운다 - 장면을 옮기거나 이야기를 이어 갈 때. */
  const clearPlaybackView = useCallback(() => {
    activeNarrationIdRef.current = null;
    setParentMessage(null);
    setActiveBranchVisualId(null);
    setBranchCaption(null);
  }, []);

  /** 질문·분기·리포트 추적을 비운다 - 처음부터 다시 읽거나 지난 장면으로 되감을 때. */
  const clearSessionTracking = useCallback(() => {
    trackedPlaybackResultsRef.current.clear();
    trackedQuestionInvitesRef.current.clear();
    setStoryDurationSeconds(null);
    setParentReportVisible(false);
    setHomeMenuVisible(false);
    setResumeCandidate(null);
  }, []);

  const startStory = useCallback(() => {
    if (trial && (getTurnRecorder().nextSeq > 1 || completionTrackedRef.current)) {
      void trial.restart().catch(() => undefined);
      return;
    }
    primeResponseAudio();
    prepareMicrophoneForAutoListen();
    const normalizedName = childNameInput.trim().slice(0, 10);
    // 이 화면에서 이미 한 번 읽었다면(대화 기록이나 완주 기록이 있음) 새 회차로 시작한다.
    if (getTurnRecorder().nextSeq > 1 || completionTrackedRef.current) beginNewSession();
    readFromSceneRef.current = null;
    readThroughSceneRef.current = null;
    clearLocalStoryProgress();
    setResumeCandidate(null);
    storyStartedAtRef.current = Date.now();
    setStoryDurationSeconds(null);
    setChildName(normalizedName);
    clearPlaybackView();
    trackedScenesRef.current.clear();
    trackedPlaybackResultsRef.current.clear();
    completionTrackedRef.current = false;
    completionSaveRef.current = null;
    setCompletionSaveStatus('idle');
    storyManifest.questionAnchors.forEach((anchor) => {
      const speech = inviteSpeech(storyPackage, anchor, normalizedName);
      if (!speech.live) return;
      void preloadQuestionNarration({
        storyId: storyManifest.storyId,
        anchor,
        text: speech.text,
      });
    });
    if (commitEvent({ type: 'START' })) {
      void trackStoryEvent('story_started', {
        resume: false,
        entry_source: entrySource,
        play_setting: playSetting,
        // 바로 위에서 새 회차를 열었을 수 있다 - 기록기가 지금 회차 id를 바로 갖고 있다.
        play_session_id: getTurnRecorder().sessionId,
      });
      // 대화가 없어도 회차를 서버에 바로 만든다 - UT 회차 코드로 찾고, 읽은 범위·사용 조건을 남기기 위해(Q-40).
      void getTurnRecorder().flush();
    }
  }, [
    trial,
    beginNewSession,
    childNameInput,
    clearPlaybackView,
    entrySource,
    playSetting,
    commitEvent,
    prepareMicrophoneForAutoListen,
    storyManifest.questionAnchors,
    storyManifest.storyId,
    storyPackage,
    trackStoryEvent,
    getTurnRecorder,
  ]);

  const continueStoryWithReason = useCallback(async (skipReason?: QuestionSkipReason) => {
    const skippedQuestion = questionSkipMetadata(runtimeRef.current, skipReason);
    await stopNarration();
    clearPlaybackView();
    if (commitEvent({ type: 'CONTINUE_SELECTED' }) && skippedQuestion) {
      void trackStoryEvent('question_skipped', skippedQuestion);
    }
  }, [clearPlaybackView, commitEvent, stopNarration, trackStoryEvent]);

  // 버튼 onPress에 바로 넘기므로 인자를 받지 않는다(이벤트 객체가 사유로 들어가지 않게).
  const continueStory = useCallback(() => continueStoryWithReason(), [continueStoryWithReason]);

  /**
   * 질문 초대 대화(그레텔 패널)에서 이야기로 돌아간다 - 이야기가 아직 그 앵커의 초대를 기다릴 때만.
   * 이미 다른 상태로 넘어갔으면(행동 실행·처음부터 다시 등) 아무 것도 하지 않고 false.
   */
  const continueFromInvite = useCallback(
    async (anchorId: string, skipReason?: QuestionSkipReason) => {
      if (!isAwaitingInviteFor(runtimeRef.current, anchorId)) return false;
      await continueStoryWithReason(skipReason);
      return true;
    },
    [continueStoryWithReason],
  );

  const selectRouteOption = useCallback(
    async (optionId: 'OPTION_1' | 'OPTION_2' | 'OPTION_3') => {
      if (runtimeRef.current.status !== 'awaiting-choice') {
        return;
      }
      const choiceState = runtimeRef.current;
      const selectedOption = choiceState.plan.options.find(
        (option) => option.id === optionId,
      );
      await stopNarration();
      setBranchCaption(null);
      activeNarrationIdRef.current = null;
      if (commitEvent({ type: 'CHOICE_SELECTED', optionId }) && selectedOption) {
        rememberQuestionOutcome(
          choiceState.anchorId,
          choiceState.plan,
          selectedOption,
        );
        void trackStoryEvent('choice_selected', {
          anchor_id: choiceState.anchorId,
          scene_id: choiceState.sceneId,
          option_id: selectedOption.id,
          family_id: selectedOption.actionFamilyId,
        });
      }
    },
    [commitEvent, rememberQuestionOutcome, stopNarration, trackStoryEvent],
  );

  // 세 갈래 선택지가 뜨면 안내 한 줄("어떤 방법으로 더 알아볼지 골라볼까?")을 그레텔 목소리로 들려준다.
  useEffect(() => {
    if (runtimeState.status !== 'awaiting-choice') {
      return;
    }
    const choiceState = runtimeState;
    const responseId = `choice-${choiceState.anchorId}-${choiceState.questionRound}`;
    if (activeNarrationIdRef.current === responseId) {
      return;
    }
    activeNarrationIdRef.current = responseId;
    const controller = new AbortController();
    let cancelled = false;
    const responseText = personalizeStoryText(choiceState.plan.text, childName);
    setBranchCaption({ text: responseText, speakerId: choiceState.plan.speakerId, progress: null });
    speakNarration({
      id: responseId,
      text: responseText,
      speakerId: choiceState.plan.speakerId,
      language: 'ko-KR',
    }).catch((error: unknown) => {
      if (
        cancelled ||
        controller.signal.aborted ||
        (error instanceof Error && error.name === 'AbortError')
      ) {
        return;
      }
      void trackStoryEvent('playback_issue', {
        issue_type: 'choice_audio_failed',
        scene_id: choiceState.sceneId,
        anchor_id: choiceState.anchorId,
        clip_id: responseId,
        audio_state: 'failed',
        audio_source: 'device',
        runtime_status: choiceState.status,
        failure_code: 'CHOICE_AUDIO_PLAYBACK_FAILED',
        retryable: true,
      });
      activeNarrationIdRef.current = null;
      setParentMessage(
        error instanceof Error ? error.message : '선택 질문 음성을 재생하지 못했어요.',
      );
    });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [childName, runtimeState, speakNarration, trackStoryEvent]);

  useLiveBranchPolling({
    runtimeState,
    storyId: storyManifest.storyId,
    commitEvent,
    trackStoryEvent,
    setStoryPackage,
  });

  useEffect(() => {
    if (runtimeState.status !== 'playing-response') {
      return;
    }
    const responseState = runtimeState;
    const responseId = `response-${responseState.anchorId}-${responseState.questionRound}`;
    const familyBridge = responseState.plan.actionFamilyId
      ? storyPackage.branchInteractionCopy(responseState.plan.actionFamilyId)
      : null;
    // 세 갈래에서 고른 분기, 또는 대화에서 뜻을 확인한 분기(말할 문장이 확인 문구 그대로)면
    // 미리 녹음한 확인 문구 음성을 쓴다.
    const selectedBridge =
      familyBridge &&
      (responseState.plan.originRoute === 'THREE_PATHS' || responseState.plan.text === familyBridge.text)
        ? familyBridge
        : null;
    const narrationId = selectedBridge?.audioId ?? responseId;
    if (activeNarrationIdRef.current === responseId) {
      return;
    }
    if (dialogueHoldRef.current) {
      return;
    }
    activeNarrationIdRef.current = responseId;
    const responseBranch = getBranchFamily(responseState, storyPackage);
    const branchVisualAssetId = storyPackage.branchIllustrationAssetId(responseState.plan.actionFamilyId);
    const controller = new AbortController();
    playbackAbortRef.current = controller;
    let cancelled = false;
    let recoveryTimer: ReturnType<typeof setTimeout> | null = null;
    const branchPlaybackStartedAt = Date.now();
    const playbackTrackingKey = `${responseState.anchorId}:${responseState.questionRound}`;
    const trackPlaybackResult = (
      result: 'playback_completed' | 'fallback_completed',
      extra: Record<string, string | number | boolean> = {},
    ) => {
      if (trackedPlaybackResultsRef.current.has(playbackTrackingKey)) return;
      trackedPlaybackResultsRef.current.add(playbackTrackingKey);
      void trackStoryEvent('question_result', {
        anchor_id: responseState.anchorId,
        route: responseState.plan.route,
        result,
        branch_playback_ms: Date.now() - branchPlaybackStartedAt,
        ...(responseBranch ? { family_id: responseBranch.id } : {}),
        ...extra,
      });
    };
    const play = async () => {
      const responseText = personalizeStoryText(responseState.plan.text, childName);
      const responseSpeakerId = responseState.plan.speakerId;
      setBranchCaption({ text: responseText, speakerId: responseSpeakerId, progress: null });
      if (branchVisualAssetId) {
        // 검수를 마친 기본 이미지를 즉시 보여주는 동시에 오디오도 시작한다 - 이미지
        // 로딩이 TTS나 상태 갱신을 절대 막아서는 안 된다.
        setActiveBranchVisualId(branchVisualAssetId);
      }
      await speakNarration({
        id: narrationId,
        text: responseText,
        speakerId: responseSpeakerId,
        language: 'ko-KR',
      });
      if (!responseBranch) {
        return;
      }
      for (const [segmentIndex, segment] of responseBranch.segments.entries()) {
        if (controller.signal.aborted) {
          return;
        }
        if (segment.kind === 'visual') {
          setActiveBranchVisualId(segment.id);
        }
        if (segment.kind === 'utterance') {
          const segmentText = personalizeStoryText(segment.text, childName);
          const segmentSpeakerId = storyPackage.speakerIdForTag(segment.speaker);
          setBranchCaption({
            text: segmentText,
            speakerId: segmentSpeakerId,
            progress: null,
          });
          await speakNarration({
            // story-package.ts가 이 세그먼트의 고정 오디오를 담은 slug(narrationUtteranceSlug)와
            // 같아야 한다 - 다르면 고정 오디오를 못 찾고 매번 즉석 TTS로 폴백한다.
            id: narrationUtteranceSlug(responseBranch.id, segmentIndex),
            text: segmentText,
            speakerId: segmentSpeakerId,
            language: 'ko-KR',
          });
        }
      }
    };
    play()
      .then(() => {
        if (
          !cancelled &&
          !controller.signal.aborted &&
          runtimeRef.current.status === 'playing-response'
        ) {
          trackPlaybackResult('playback_completed');
          activeNarrationIdRef.current = null;
          setActiveBranchVisualId(null);
          setBranchCaption(null);
          commitEvent({ type: 'RESPONSE_AUDIO_ENDED' });
        }
      })
      .catch((error: unknown) => {
        if (
          cancelled ||
          controller.signal.aborted ||
          (error instanceof Error && error.name === 'AbortError')
        ) {
          return;
        }
        const failedClipId = activeNarrationIdRef.current ?? narrationId;
        void trackStoryEvent('playback_issue', {
          issue_type: 'response_audio_failed',
          scene_id: responseState.sceneId,
          anchor_id: responseState.anchorId,
          ...(responseBranch ? { family_id: responseBranch.id } : {}),
          clip_id: failedClipId,
          audio_state: 'failed',
          audio_source: 'device',
          runtime_status: responseState.status,
          failure_code: 'RESPONSE_AUDIO_PLAYBACK_FAILED',
          retryable: true,
        });
        activeNarrationIdRef.current = null;
        setParentMessage(
          '답변 음성은 재생하지 못했지만 글로 확인했어요. 잠시 뒤 이야기를 계속할게요.',
        );
        recoveryTimer = setTimeout(() => {
          if (
            !cancelled &&
            runtimeRef.current.status === 'playing-response' &&
            runtimeRef.current.anchorId === responseState.anchorId &&
            runtimeRef.current.questionRound === responseState.questionRound
          ) {
            trackPlaybackResult('fallback_completed', {
              failure_code: 'RESPONSE_AUDIO_PLAYBACK_FAILED',
              retryable: true,
            });
            setActiveBranchVisualId(null);
            setBranchCaption(null);
            commitEvent({ type: 'RESPONSE_AUDIO_ENDED' });
          }
        }, FIXED_AUDIO_FAILURE_RECOVERY_MS);
      });
    return () => {
      cancelled = true;
      if (recoveryTimer) {
        clearTimeout(recoveryTimer);
      }
      controller.abort();
    };
  }, [
    childName,
    commitEvent,
    narrationAttempt,
    runtimeState,
    speakNarration,
    storyPackage,
    trackStoryEvent,
  ]);

  /** 재생 조작 한 번(Q-40 UT) - 어느 장면·문장에서 멈추고 다시 듣고 건너뛰는지 본다. */
  const trackPlaybackControl = useCallback(
    (action: 'pause' | 'resume' | 'replay' | 'skip_scene' | 'chapter_jump' | 'seek' | 'home_menu' | 'exit') => {
      const state = runtimeRef.current;
      void trackStoryEvent('playback_control', {
        action,
        scene_id: 'sceneId' in state ? state.sceneId : undefined,
        clip_id: getRuntimeClip(state, storyPackage)?.id,
        play_session_id: getTurnRecorder().sessionId,
      } as Record<string, string | number | boolean>);
    },
    [getTurnRecorder, storyPackage, trackStoryEvent],
  );

  // ── 장면 끝 쉼 ─────────────────────────────────────────────
  // 쉼은 그 대사에 머무는 동안만 유효하다 - 건너뛰기·되감기·처음부터 등으로 다른 대사로 가면 버린다.
  const sceneEndActive =
    sceneEndPause !== null && runtimeState.status === 'playing-fixed' && currentClip?.id === sceneEndPause.clipId;
  if (sceneEndPause && !sceneEndActive) {
    setSceneEndPause(null);
  }
  /** 쉼을 끝내고 다음 장면으로 넘어간다(시간이 다 됐거나 "이어 듣기"·대화 닫기). */
  const advanceFromSceneEnd = useCallback(() => {
    setSceneEndPause(null);
    const state = runtimeRef.current;
    const clip = getRuntimeClip(state, storyPackage);
    if (state.status !== 'playing-fixed' || !clip || activeNarrationIdRef.current !== clip.id) return;
    activeNarrationIdRef.current = null;
    commitEvent({ type: 'AUDIO_ENDED', clipId: clip.id });
  }, [commitEvent, storyPackage]);
  /** 아이가 쉼 화면을 건드렸다 - 자동으로 넘기지 않고 기다린다. */
  const holdSceneEnd = useCallback(() => {
    setSceneEndPause((current) => (current && current.auto ? { ...current, auto: false } : current));
  }, []);
  const sceneEndAutoAdvancing =
    sceneEndActive && Boolean(sceneEndPause?.auto) && !homeMenuVisible && !chaptersOpen;
  useEffect(() => {
    if (!sceneEndAutoAdvancing) return;
    const timer = setTimeout(advanceFromSceneEnd, SCENE_END_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [advanceFromSceneEnd, sceneEndAutoAdvancing]);

  // ── 질문 초대 직전 큐돌이 반짝임 ─────────────────────────────
  // 장면 끝 쉼처럼 그 대사에 머무는 동안만 유효하다. 아이가 누르지 않으면 INVITE_AUTO_CONTINUE_MS 뒤에 저절로 넘어간다.
  const inviteBeckonActive =
    inviteBeckonClipId !== null && runtimeState.status === 'playing-fixed' && currentClip?.id === inviteBeckonClipId;
  if (inviteBeckonClipId && !inviteBeckonActive) {
    setInviteBeckonClipId(null);
  }
  /** 반짝이는 큐돌이를 눌렀다(또는 기다리다 시간이 지났다) - 질문 초대로 넘어간다. */
  const advanceFromInviteBeckon = useCallback(() => {
    setInviteBeckonClipId(null);
    const state = runtimeRef.current;
    const clip = getRuntimeClip(state, storyPackage);
    if (state.status !== 'playing-fixed' || !clip || activeNarrationIdRef.current !== clip.id) return;
    activeNarrationIdRef.current = null;
    commitEvent({ type: 'AUDIO_ENDED', clipId: clip.id });
  }, [commitEvent, storyPackage]);
  const inviteBeckonWaiting = inviteBeckonActive && !homeMenuVisible && !chaptersOpen;
  useEffect(() => {
    if (!inviteBeckonWaiting) return;
    const timer = setTimeout(advanceFromInviteBeckon, INVITE_AUTO_CONTINUE_MS);
    return () => clearTimeout(timer);
  }, [advanceFromInviteBeckon, inviteBeckonWaiting]);

  const replayCurrent = useCallback(async () => {
    if (!currentClip && !isBranchPlaybackState) {
      return;
    }
    trackPlaybackControl('replay');
    setSceneEndPause(null);
    setInviteBeckonClipId(null);
    activeNarrationIdRef.current = null;
    await stopNarration();
    setNarrationAttempt((attempt) => attempt + 1);
  }, [currentClip, isBranchPlaybackState, stopNarration, trackPlaybackControl]);

  /**
   * Q-31 그레텔 대화: 질문 초대에서 아이가 뜻을 확인한 준비된 행동을 실행한다. 확인 문구(acknowledgementText,
   * 미리 녹음됨)를 말한 뒤 분기 장면을 재생하고 정해진 합류 지점으로 이어진다.
   */
  const confirmDialogueAction = useCallback(
    async (
      familyId: string,
      childMeaning: string,
      choice?: { viaSuggestion?: boolean; suggestionLabel?: string },
    ) => {
      const state = runtimeRef.current;
      if (state.status !== 'awaiting-question') return false;
      const anchor = storyManifest.questionAnchors.find((candidate) => candidate.id === state.anchorId);
      const family = storyManifest.fallbackFamilies.find((candidate) => candidate.id === familyId);
      if (!anchor || !family || !anchor.fallbackFamilyIds.includes(family.id)) return false;
      const plan: RoutePlan = {
        kind: 'route',
        route: 'DIRECT_ACTION',
        // 도움 예시를 보고 고른 행동은 아이 생각처럼 쓰지 않는다(버튼 글자를 아이 말로 남기지 않게).
        childRelevantMeaning: choice?.viaSuggestion
          ? `도움 예시 "${choice.suggestionLabel ?? family.meaning}"를 골랐어요`
          : childMeaning || family.meaning,
        coverageStatus: 'exact',
        coverageReason: choice?.viaSuggestion ? 'dialogue-suggestion' : 'dialogue-confirmed',
        text: family.acknowledgementText ?? '좋아, 그렇게 해 보자.',
        speakerId: anchor.promptSpeakerId,
        actionFamilyId: family.id,
        rejoinAt: family.rejoinAnchorId,
        fallbackFamilyId: family.id,
        options: [],
        versions: {
          modelId: 'dialogue',
          promptVersion: 'dialogue',
          storyManifestVersion: storyManifest.contentVersion,
          routePolicyVersion: 'dialogue',
        },
      };
      await stopNarration();
      activeNarrationIdRef.current = null;
      setBranchCaption(null);
      if (!commitEvent({ type: 'ACTION_CONFIRMED', plan })) return false;
      rememberQuestionOutcome(
        anchor.id,
        plan,
        undefined,
        choice?.viaSuggestion ? { viaSuggestion: true, suggestionLabel: choice.suggestionLabel } : undefined,
      );
      void trackStoryEvent('dialogue_step', {
        anchor_id: anchor.id,
        scene_id: anchor.sceneId,
        entry_mode: 'INVITE',
        turn_kind: 'CONFIRM',
        family_id: family.id,
      });
      return true;
    },
    [commitEvent, rememberQuestionOutcome, stopNarration, storyManifest, trackStoryEvent],
  );

  /**
   * 그레텔 대화에서 아이가 낸 새 계획(NEW_BRANCH)을 수락했을 때 - 백엔드에 실시간 분기 생성을 요청하고 '만드는 중'
   * 화면(generating-branch)으로 간다. 완성되면 기존 폴링(useLiveBranchPolling)이 새 선택지 3개를 띄운다. 만들 수 없으면
   * (꺼짐·상한·네트워크) false를 돌려주고, 대화는 그냥 이야기로 돌아간다.
   */
  const requestDialogueLiveBranch = useCallback(
    async (transcript: string, childMeaning: string, sessionId: string) => {
      const state = runtimeRef.current;
      if (state.status !== 'awaiting-question') return false;
      const anchor = storyManifest.questionAnchors.find((candidate) => candidate.id === state.anchorId);
      if (!anchor) return false;
      let jobId: string | null = null;
      try {
        jobId = (
          await enqueueLiveBranch({
            storyId: storyManifest.storyId,
            sceneId: anchor.sceneId,
            anchorId: anchor.id,
            transcript,
            sessionId,
            questionRound: state.questionRound ?? 1,
          })
        ).jobId;
      } catch {
        jobId = null;
      }
      if (!jobId) return false;
      const plan: RoutePlan = {
        kind: 'route',
        route: 'ANSWER_RESUME',
        childRelevantMeaning: childMeaning || transcript,
        coverageStatus: 'uncovered',
        coverageReason: 'dialogue-new-branch',
        text: '좋아, 그 방법으로 이야기를 준비해 볼게. 잠깐만 기다려 줘.',
        speakerId: anchor.promptSpeakerId,
        actionFamilyId: null,
        rejoinAt: null,
        fallbackFamilyId: null,
        options: [],
        liveBranchJobId: jobId,
        versions: {
          modelId: 'dialogue',
          promptVersion: 'dialogue',
          storyManifestVersion: storyManifest.contentVersion,
          routePolicyVersion: 'dialogue',
        },
      };
      await stopNarration();
      activeNarrationIdRef.current = null;
      setBranchCaption(null);
      if (!commitEvent({ type: 'LIVE_BRANCH_REQUESTED', plan })) return false;
      void trackStoryEvent('dialogue_step', {
        anchor_id: anchor.id,
        scene_id: anchor.sceneId,
        entry_mode: 'INVITE',
        turn_kind: 'NEW_BRANCH',
      });
      return true;
    },
    [commitEvent, stopNarration, storyManifest, trackStoryEvent],
  );

  /** 행동 없이 대화만 하고 이야기로 돌아간 질문 초대도 리포트에 남긴다(아이가 실제로 말한 경우만). */
  const recordDialogueOutcome = useCallback(
    (anchorId: string, childMeaning: string, lastReply: string) => {
      const anchor = storyManifest.questionAnchors.find((candidate) => candidate.id === anchorId);
      if (!anchor || !childMeaning) return;
      setQuestionOutcomes((current) =>
        upsertQuestionOutcome(current, {
          anchorId: anchor.id,
          childRelevantMeaning: childMeaning,
          route: 'ANSWER_RESUME',
          responseText: lastReply,
          actionFamilyId: null,
        }),
      );
    },
    [storyManifest.questionAnchors],
  );

  /**
   * 그레텔 대화 시도 장면: 질문 초대에서 아이가 낸 준비되지 않은 행동을 해 보다가 막히는 장면을 시작했다/마쳤다. 이야기
   * 진행(runtime 상태)은 그대로 이 질문 지점(awaiting-question)에 두고, 리포트에만 무엇을 해 봤고 몇 번 이어졌는지 남긴다.
   */
  const recordAttemptStarted = useCallback(
    (anchorId: string | null, tried: string) => {
      const anchor = storyManifest.questionAnchors.find((candidate) => candidate.id === anchorId);
      if (!anchor || !tried.trim()) return;
      setQuestionOutcomes((current) => addQuestionAttempt(current, anchor.id, tried));
    },
    [storyManifest.questionAnchors],
  );
  const recordAttemptEnded = useCallback(
    (anchorId: string | null, turns: number, endedBy: 'RETURN' | 'LIMIT' | 'ACTION' | 'CLOSED') => {
      const anchor = storyManifest.questionAnchors.find((candidate) => candidate.id === anchorId);
      if (!anchor) return;
      setQuestionOutcomes((current) => endQuestionAttempt(current, anchor.id, turns, endedBy));
    },
    [storyManifest.questionAnchors],
  );

  /**
   * 그레텔 대화를 열면 낭독을 멈추고(장면 끝 쉼이면 자동 넘김도 멈춘다), 닫으면 이야기를 저절로 이어 간다.
   * 대화 중 그레텔 목소리가 같은 낭독 채널을 쓰므로 멈춘 자리를 이어 틀 수 없다 - 그래서 열 때 낭독을 끊어
   * 두고(새 대사도 시작하지 않게 막고), 닫을 때 멈춘 문장을 처음부터 다시 들려준다. 장면 끝 쉼이었으면
   * 다음 장면으로 넘어간다(lib/scene-end-pause dialogueResumePlan).
   */
  const pauseForDialogue = useCallback(async () => {
    dialogueHoldRef.current = true;
    holdSceneEnd();
    playbackAbortRef.current?.abort();
    await stopNarration();
  }, [holdSceneEnd, stopNarration]);
  const resumeAfterDialogue = useCallback(async () => {
    dialogueHoldRef.current = false;
    const plan = dialogueResumePlan({
      sceneEndPending: sceneEndActive,
      status: runtimeRef.current.status,
    });
    if (plan === 'advance') {
      advanceFromSceneEnd();
      return;
    }
    if (plan === 'replay') {
      activeNarrationIdRef.current = null;
      setNarrationAttempt((attempt) => attempt + 1);
    }
  }, [advanceFromSceneEnd, sceneEndActive]);

  /** 그레텔의 고정 대사(도움 단계 등)를 그레텔 목소리로 말한다. */
  const speakDialogueLine = useCallback(
    async (id: string, text: string, speakerId: string) => {
      // 대화 말은 캐릭터 목소리로만 읽는다. TTS가 끝내 실패하면 기기 음성 대신 글만 남긴다(QA 12-02).
      await speakNarration({ id, text, speakerId, language: 'ko-KR', noDeviceVoice: true });
    },
    [speakNarration],
  );
  const toggleNarration = useCallback(async () => {
    setParentMessage(null);
    // 장면 끝 쉼: 자동으로 넘어가는 중이면 멈추고, 멈춰 있으면 다음 장면으로 넘어간다.
    if (inviteBeckonActive) {
      advanceFromInviteBeckon();
      return;
    }
    if (sceneEndActive) {
      trackPlaybackControl(sceneEndPause?.auto ? 'pause' : 'resume');
      if (sceneEndPause?.auto) holdSceneEnd();
      else advanceFromSceneEnd();
      return;
    }
    trackPlaybackControl(narrationState.isPaused ? 'resume' : 'pause');
    const changed = narrationState.isPaused
      ? await resumeNarration()
      : await pauseNarration();
    if (!changed) {
      setParentMessage('현재 문장이 준비되면 다시 눌러 주세요.');
    }
  }, [
    advanceFromInviteBeckon,
    advanceFromSceneEnd,
    holdSceneEnd,
    inviteBeckonActive,
    narrationState.isPaused,
    pauseNarration,
    resumeNarration,
    sceneEndActive,
    sceneEndPause?.auto,
    trackPlaybackControl,
  ]);

  const skipCurrentScene = useCallback(async () => {
    trackPlaybackControl('skip_scene');
    if (runtimeRef.current.status === 'playing-response') {
      await stopNarration();
      activeNarrationIdRef.current = null;
      setActiveBranchVisualId(null);
      setBranchCaption(null);
      setParentMessage(null);
      commitEvent({ type: 'RESPONSE_AUDIO_ENDED' });
      return;
    }
    if (runtimeRef.current.status !== 'playing-fixed') {
      return;
    }
    const fixedState = runtimeRef.current;
    const skippedAnchor = storyManifest.questionAnchors.find(
      (anchor) => anchor.sceneId === fixedState.sceneId,
    );
    const inviteWasShown = skippedAnchor
      ? [...trackedQuestionInvitesRef.current].some((key) =>
          key.startsWith(`${skippedAnchor.id}:`),
        )
      : false;
    const questionWasAnswered = skippedAnchor
      ? questionOutcomes.some(
          (outcome) => outcome.anchorId === skippedAnchor.id,
        )
      : false;
    await stopNarration();
    activeNarrationIdRef.current = null;
    setParentMessage(null);
    if (
      commitEvent({ type: 'SKIP_SCENE_SELECTED' }) &&
      skippedAnchor &&
      !inviteWasShown &&
      !questionWasAnswered
    ) {
      void trackStoryEvent('question_skipped', {
        anchor_id: skippedAnchor.id,
        scene_id: fixedState.sceneId,
        skip_reason: 'scene_advanced_before_invite',
      });
    }
  }, [
    commitEvent,
    questionOutcomes,
    stopNarration,
    storyManifest.questionAnchors,
    trackPlaybackControl,
    trackStoryEvent,
  ]);

  const restartStory = useCallback(async () => {
    if (trial) { await getTurnRecorder().flush(); await trial.restart(); return; }
    primeResponseAudio();
    await stopNarration();
    const reset = createInitialRuntimeState(storyManifest);
    runtimeRef.current = reset;
    setRuntimeState(reset);
    clearPlaybackView();
    setQuestionOutcomes([]);
    clearSessionTracking();
    storyStartedAtRef.current = null;
    clearLocalStoryProgress();
    beginNewSession();
  }, [trial, getTurnRecorder, beginNewSession, clearPlaybackView, clearSessionTracking, stopNarration, storyManifest]);

  /**
   * 챕터 사이드바에서 지난 장면(또는 현재 장면의 처음)을 눌렀을 때 - restartStory()와 달리
   * idle로 완전히 되돌리지 않고 그 장면의 시작 지점(playing-fixed)으로 곧장 이동한다. 세션
   * 자체(아이 이름/시작 시각)는 유지하되, 질문·분기·재생 관련 임시 추적 상태는
   * restartStory와 같은 항목들을 정리한다.
   *
   * 질문 기록은 되감는 장면부터 그 이후의 것만 버린다(splitQuestionOutcomesAtScene) - 사이드바가
   * 확인 모달에 보여주는 "사라질 기록 n개"도 같은 함수로 센다.
   */
  const jumpToScene = useCallback(
    async (sceneId: SceneId) => {
      trackPlaybackControl('chapter_jump');
      await stopNarration();
      const transition = jumpToSceneTransition(storyManifest, sceneId);
      if (!transition.ok) {
        setParentMessage(runtimeTransitionFailureCopy(transition.failure.code));
        return;
      }
      runtimeRef.current = transition.state;
      setRuntimeState(transition.state);
      clearPlaybackView();
      setQuestionOutcomes(
        (current) => splitQuestionOutcomesAtScene(current, storyManifest, sceneId).kept,
      );
      clearSessionTracking();
    },
    [clearPlaybackView, clearSessionTracking, stopNarration, storyManifest, trackPlaybackControl],
  );

  /**
   * 상단 진행 막대를 끌어 놓았을 때 - 그 자리의 대사 처음부터 읽는다. jumpToScene과 같은 정리를 하되
   * 질문 기록은 대사 단위로 나눈다(옮겨 간 자리보다 앞에서 열린 질문의 기록만 남긴다).
   */
  const seekToClip = useCallback(
    async (target: TimelineClip) => {
      trackPlaybackControl('seek');
      await stopNarration();
      const transition = jumpToClipTransition(storyManifest, target);
      if (!transition.ok) {
        setParentMessage(runtimeTransitionFailureCopy(transition.failure.code));
        return;
      }
      runtimeRef.current = transition.state;
      setRuntimeState(transition.state);
      clearPlaybackView();
      setQuestionOutcomes(
        (current) => splitQuestionOutcomesAtClip(current, storyManifest, storyTimeline, target).kept,
      );
      clearSessionTracking();
    },
    [clearPlaybackView, clearSessionTracking, stopNarration, storyManifest, storyTimeline, trackPlaybackControl],
  );

  // 리포트를 연다. 보호자 코드를 정한 체험이면 코드 화면을 먼저 띄운다(QA 12-15 잠금 우회).
  const showParentReport = useCallback(async () => {
    if (trial && await trialReportNeedsCode(trial)) {
      setGuardianGateVisible(true);
      return;
    }
    setParentReportVisible(true);
  }, [trial]);

  // openReport: 체험 뒤 독서 후 활동에서 돌아온 경우(report=1). 다 읽은 기록을 되살려 리포트를 바로 연다.
  const restoreResumeCandidate = useCallback(async (openReport: boolean) => {
    if (!resumeCandidate) {
      return;
    }
    prepareMicrophoneForAutoListen();
    await stopNarration();
    runtimeRef.current = resumeCandidate.state;
    setRuntimeState(resumeCandidate.state);
    setChildName(resumeCandidate.childName);
    setChildNameInput(resumeCandidate.childName);
    // 이어 읽을 때도 이름 넣은 질문 초대 음성을 미리 만들어 둔다(startStory와 같다).
    storyManifest.questionAnchors.forEach((anchor) => {
      const speech = inviteSpeech(storyPackage, anchor, resumeCandidate.childName);
      if (speech.live) void preloadQuestionNarration({ storyId: storyManifest.storyId, anchor, text: speech.text });
    });
    setQuestionOutcomes(resumeCandidate.questionOutcomes);
    storyStartedAtRef.current =
      Date.now() - resumeCandidate.elapsedSeconds * 1000;
    setStoryDurationSeconds(
      resumeCandidate.state.status === 'complete'
        ? resumeCandidate.elapsedSeconds
        : null,
    );
    const reopenReport = openReport && resumeCandidate.state.status === 'complete';
    setParentReportVisible(false);
    if (reopenReport) void showParentReport();
    setResumeCandidate(null);
    activeNarrationIdRef.current = null;
    // Q-39: 저장해 둔 회차를 이어 간다 - 대화 기록·완주 리포트가 한 회차로 남는다(옛 진행 기록은 새 회차).
    if (resumeCandidate.sessionId) {
      getTurnRecorder().startSession(resumeCandidate.sessionId, resumeCandidate.nextTurnSeq ?? 1);
      setSessionId(resumeCandidate.sessionId);
    }
    setLiveTurns([]);
    readFromSceneRef.current = resumeCandidate.readFromSceneId ?? null;
    readThroughSceneRef.current = resumeCandidate.readThroughSceneId ?? null;
    // 리포트만 다시 여는 것은 새로 읽기 시작한 것이 아니다.
    if (reopenReport) {
      void trackStoryEvent('parent_report_opened');
      return;
    }
    void trackStoryEvent('story_started', {
      resume: true,
      entry_source: 'resume',
      play_setting: playSetting,
      play_session_id: resumeCandidate.sessionId ?? sessionIdRef.current,
    });
  }, [getTurnRecorder, playSetting, prepareMicrophoneForAutoListen, resumeCandidate, showParentReport, stopNarration, storyManifest, storyPackage, trackStoryEvent]);
  const resumeStory = useCallback(() => restoreResumeCandidate(false), [restoreResumeCandidate]);
  const openReportOnEntry = wantsReportOnEntry(location.search);
  const candidateKind = !resumeCandidate ? 'none' : resumeCandidate.state.status === 'complete' ? 'complete' : 'in-progress';
  const plannedEntry = entryAction({
    entry,
    startSceneId,
    candidate: candidateKind,
    openReport: openReportOnEntry,
  });
  const reportNotReady = reportWaitsForReading({ openReport: openReportOnEntry, candidate: candidateKind });

  // 홈에서 곧장 들어온 재생은 시작 화면·이어 듣기 질문을 건너뛴다(Q-36). 마운트 때 한 번만.
  const entryHandledRef = useRef(false);
  useEffect(() => {
    if (entryHandledRef.current || !entry) return;
    // 다음 틱에 실행한다 - effect 안에서 곧장 상태를 바꾸지 않고, 개발 모드의 effect 두 번 실행에도 한 번만 돈다.
    const timer = setTimeout(() => {
      entryHandledRef.current = true;
      // 장을 골라 들어왔으면 이어 들을지 묻지 않는다. 읽던 회차를 이어 받은 뒤 아래 effect가 고른 장으로 옮긴다.
      const action = plannedEntry;
      if (action === 'resume' || action === 'resume-report') {
        void restoreResumeCandidate(action === 'resume-report');
      } else if (action === 'start') {
        startStory();
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [entry, plannedEntry, restoreResumeCandidate, startStory]);

  // 고른 장으로 옮기기 - 이야기가 idle을 벗어난 첫 순간에 한 번만.
  const pendingStartSceneRef = useRef<string | null>(startSceneId ?? null);
  useEffect(() => {
    const target = pendingStartSceneRef.current;
    if (!target || runtimeState.status === 'idle') return;
    pendingStartSceneRef.current = null;
    if ('sceneId' in runtimeState && String(runtimeState.sceneId) === target) return;
    if (!storyManifest.scenes.some((scene) => String(scene.id) === target)) return;
    void jumpToScene(target as SceneId);
  }, [jumpToScene, runtimeState, storyManifest.scenes]);

  const dismissResumeAndRestart = useCallback(() => {
    clearLocalStoryProgress();
    setResumeCandidate(null);
    // 시작 버튼으로 들어온 경우엔 "처음부터"를 누른 그 탭에서 바로 시작한다(오디오 프라이밍도 이 탭 안).
    if (entry === 'start') startStory();
  }, [entry, startStory]);

  const openHomeMenu = useCallback(async () => {
    trackPlaybackControl('home_menu');
    if (narrationState.isSpeaking && !narrationState.isPaused) {
      await pauseNarration();
    }
    persistCurrentProgress();
    setHomeMenuVisible(true);
  }, [
    narrationState.isPaused,
    narrationState.isSpeaking,
    pauseNarration,
    persistCurrentProgress,
    trackPlaybackControl,
  ]);

  const continueFromHomeMenu = useCallback(async () => {
    setHomeMenuVisible(false);
    if (narrationState.isPaused) {
      await resumeNarration();
    }
  }, [narrationState.isPaused, resumeNarration]);

  /**
   * 중간에 나갈 때(leaveStory, 도중) - 읽거나 말한 게 있으면 "멈춘 회차"로 저장해 리포트에 남긴다.
   * 같은 회차를 이어 읽어 끝내면 서버가 같은 기록을 완주로 갱신한다. 로그인한 경우만, 실패해도 화면은 그대로.
   */
  const saveExitedSession = useCallback(() => {
    const state = runtimeRef.current;
    if (authState.status !== 'authenticated' || state.status === 'idle' || state.status === 'complete') return;
    if (getTurnRecorder().nextSeq <= 1 && !readThroughSceneRef.current) return;
    const token = authState.token;
    const input = completionInput('EXITED', elapsedStorySeconds());
    void getTurnRecorder()
      .flush()
      .then(() => recordStoryCompletion(token, input))
      .catch(() => {});
  }, [authState, completionInput, elapsedStorySeconds, getTurnRecorder]);

  const openStoryChapters = useCallback(async () => {
    persistCurrentProgress();
    const current = runtimeRef.current;
    const chapterNavigation: ChapterNavigation = {
      storyId: storyPackage.storyId,
      position: current.status === 'complete' ? 'complete' : 'sceneId' in current ? String(current.sceneId) : null,
      sessionId,
      playerPath: location.pathname + location.search,
      playerState: location.state,
      discardedQuestionsByScene: Object.fromEntries(storyManifest.scenes.map((candidate) => [
        candidate.id,
        // 같은 장으로 돌아오면 읽던 대사를 이어 가므로 질문을 지우지 않는다.
        'sceneId' in current && current.sceneId === candidate.id ? 0 :
          splitQuestionOutcomesAtScene(questionOutcomes, storyManifest, candidate.id).discarded.length,
      ])),
    };
    await stopNarration();
    // 브라우저 뒤로 가기는 상세의 continueFromChapters를 거치지 않는다.
    // 돌아갈 history 항목에 같은 회차의 resume=1을 남기고 예전 scene 지정은 지운다.
    const back = chapterReturnNavigation(chapterNavigation);
    navigate(back.to, { replace: true, state: back.state });
    navigate(storyChaptersPath(storyPackage.storyId, location.search), { state: { chapterNavigation } });
  }, [location, navigate, persistCurrentProgress, questionOutcomes, sessionId, stopNarration, storyManifest, storyPackage.storyId]);

  // Q-34: 나가기는 한 길 - 도중이면 진행을 저장하고(돌아오면 이어 듣기), 완주 후 로그인 상태면
  // 기록을 정리한 뒤 홈(homePathForAuth)으로 간다. 비로그인 체험은 어디서 나가든 메인 홈페이지(qstory.ai.kr)로 간다.
  const leaveStory = useCallback(async () => {
    trackPlaybackControl('exit');
    const plan = resolveExit(authState, runtimeRef.current.status, kiosk?.exitPath);
    if (plan.saveProgress) persistCurrentProgress();
    // Q-39: 도중에 나가면 "멈춘 회차"(EXITED)로 저장해 리포트에 남긴다(로그인·도중일 때만, 안에서 거른다).
    saveExitedSession();
    const latestState = runtimeRef.current;
    const diagnostics = buildExitDiagnostics({
      state: latestState,
      questionOutcomes,
      clipId:
        getRuntimeClip(latestState, storyPackage)?.id ??
        activeNarrationIdRef.current ??
        narrationState.captionRequestId,
      narration: {
        isSpeaking: narrationState.isSpeaking,
        isPaused: narrationState.isPaused,
        source: narrationState.source,
      },
    });
    // 도중 이탈만 explicit_exit로 센다(완주 후 나가기는 제외). 전송 완료를 기다리지 않는다(fire-and-forget). 사유 설문은 없어 reason_code는 보내지 않는다.
    if (plan.saveProgress) void trackStoryEvent('explicit_exit', diagnostics);
    await stopNarration();
    if (plan.clearProgress) clearLocalStoryProgress();
    setHomeMenuVisible(false);
    // QA 작업 공간에서 나가면 QA 목록으로 돌아간다.
    if (qaSession) {
      navigate(`/qa?story=${encodeURIComponent(storyPackage.storyId)}&activity=reading`);
      return;
    }
    if (plan.externalUrl) {
      const { appStays } = openExternalUrl(plan.externalUrl, Capacitor.isNativePlatform());
      if (!appStays) return;
    }
    navigate(plan.path);
  }, [
    authState,
    kiosk?.exitPath,
    navigate,
    narrationState.captionRequestId,
    narrationState.isPaused,
    narrationState.isSpeaking,
    narrationState.source,
    persistCurrentProgress,
    qaSession,
    questionOutcomes,
    saveExitedSession,
    stopNarration,
    storyPackage,
    trackPlaybackControl,
    trackStoryEvent,
  ]);

  // "처음부터 다시"는 기록이 지워지므로 확인 모달을 거친 뒤에만 실행한다.
  const [restartConfirmVisible, setRestartConfirmVisible] = useState(false);
  const requestRestart = useCallback(() => setRestartConfirmVisible(true), []);
  const cancelRestart = useCallback(() => setRestartConfirmVisible(false), []);
  const confirmRestart = useCallback(async () => {
    setRestartConfirmVisible(false);
    await restartStory();
  }, [restartStory]);

  // 웹은 로그인 여부와 상관없이 플레이어에서 리포트를 연다. 태블릿 앱의 보호자 계정만 리포트 탭으로 보낸다(lib/report-placement).
  const parentReportInPlayer = showsParentReportInPlayer({
    authState,
    isClassLesson: Boolean(lessonId),
    isKiosk: Boolean(kiosk),
    isNativeApp: Capacitor.isNativePlatform(),
  });
  const openParentReport = useCallback(() => {
    if (!parentReportInPlayer) return;
    void showParentReport();
    void trackStoryEvent('parent_report_opened');
  }, [parentReportInPlayer, showParentReport, trackStoryEvent]);

  const closeGuardianGate = useCallback(() => setGuardianGateVisible(false), []);
  const passGuardianGate = useCallback(() => {
    setGuardianGateVisible(false);
    setParentReportVisible(true);
  }, []);

  const closeParentReport = useCallback(() => {
    setParentReportVisible(false);
  }, []);

  // 설문은 바로 연다 - 기록 요청을 기다린 뒤 열면 서버가 느릴 때 몇 초씩 안 열리고, 요청이 실패하면 아예 안 열렸다(10/24).
  const openCompletionSurvey = useCallback(() => {
    setCompletionSurveyEnjoyment(null);
    setCompletionSurveyVisible(true);
    void Promise.resolve(trackStoryEvent('survey_opened')).catch(() => {});
  }, [trackStoryEvent]);

  // onPress에 바로 넘기면 이벤트가 인자로 들어오므로 답을 받는 함수는 따로 둔다.
  const openCompletionSurveyWith = useCallback((enjoyment: string) => {
    setCompletionSurveyEnjoyment(enjoyment);
    setCompletionSurveyVisible(true);
    void Promise.resolve(trackStoryEvent('survey_opened')).catch(() => {});
  }, [trackStoryEvent]);

  const closeCompletionSurvey = useCallback(() => {
    setCompletionSurveyVisible(false);
    setCompletionSurveyEnjoyment(null);
  }, []);

  const activeQuestionPrompt = activeQuestionAnchor
    ? nameInvitePrompt(personalizeStoryText(activeQuestionAnchor.prompt, childName), childName)
    : '';
  const activeQuestionOrdinal = activeQuestionAnchor
    ? storyManifest.questionAnchors.findIndex(
        (anchor) => anchor.id === activeQuestionAnchor.id,
      ) + 1
    : 1;
  const plan =
    runtimeState.status === 'playing-response' ? runtimeState.plan : null;
  const isStoryChange =
    plan !== null && ['DIRECT_ACTION', 'SCENE_REPLACE', 'DETOUR_REJOIN'].includes(plan.route);
  const isSafetyRedirect = plan?.route === 'GENTLE_REDIRECT';
  const isParentReport =
    runtimeState.status === 'complete' && parentReportVisible && parentReportInPlayer;
  // 체험은 다 읽은 화면과 리포트를 주소(resume=1·report=1)에 남긴다. 새로고침해도 시작 화면 대신 그 화면이 다시 열린다(QA 12-22).
  // 라우터를 거치지 않고 주소만 바꾼다. 화면을 다시 그리거나 들어오기 규칙(entry)을 바꾸지 않게 한다.
  const trialActive = Boolean(trial);
  useEffect(() => {
    if (!trialActive || typeof window === 'undefined') return;
    const search = trialPlayerSearch(window.location.search, { complete: runtimeState.status === 'complete', report: isParentReport });
    if (search === null) return;
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${search}${window.location.hash}`);
  }, [isParentReport, runtimeState.status, trialActive]);

  const showPlaybackControls =
    isPlaybackDockState && !isParentReport && Boolean(currentClip || isBranchPlaybackState);

  const readingContext = readingContextFor({
    lessonId,
    tutorStudentId,
    role: authState.status === 'authenticated' ? authState.user.role : null,
  });

  return {
    narrationSpeed,
    toggleNarrationSpeed,
    // 반 수업(lessonId)으로 연 이야기 - 선생님이 반 아이들과 읽으니 "부모님과 함께" 문구를 바꾼다.
    isClassLesson: Boolean(lessonId),
    // 누가 아이와 읽는지(가정·선생님 한 명·반 수업) - 시작 화면 문구가 "부모님/선생님"을 고른다.
    readingContext,
    // 장면 끝 쉼(lib/scene-end-pause) - 캡션 자리에 그레텔이 묻는 말(장면마다 돌아감), 상단 말하기 버튼 강조.
    sceneEndActive,
    sceneEndAutoAdvancing,
    holdSceneEnd,
    advanceFromSceneEnd,
    // 질문 초대 직전 큐돌이 반짝임 - 대사가 끝난 뒤 큐돌이만 밝게 두고 누르면 질문으로 넘어간다.
    inviteBeckonActive,
    advanceFromInviteBeckon,
    // 레이아웃
    isWide,
    isShort,
    isNarrow,
    isCompact,
    isPlaybackDockState,
    // 현재 플레이어와 상단 바가 재생 컨트롤을 표시하는 공통 조건.
    showPlaybackControls,
    isParentReport,
    // false면 완주 화면에 리포트 버튼 대신 "리포트 탭에서 볼 수 있어요" 안내를 띄운다.
    parentReportInPlayer,
    storyPackage,
    // runtime 및 파생 view 상태
    runtimeState,
    scene,
    speaker,
    sceneIndex,
    displayedSceneIndex,
    totalScenes: TOTAL_SCENES,
    scenes: storyPresentation.scenes,
    illustration,
    // 지금 보이는 삽화 asset id - 대화 기록(Q-39)에 그 줄을 말할 때의 그림으로 남긴다.
    visualAssetId,
    // 질문 초대 시도 장면 배경(없음 / 그림 / 지금 그림 강조) - OneStoryPage 배경이 크로스페이드한다.
    attemptBackdrop: attemptBackdropShown,
    showAttemptBackdrop,
    clearAttemptBackdrop,
    currentClip,
    isQuestionInvitePlayback,
    isBeforeQuestionInvite,
    isBranchPlaybackState,
    captionVisible,
    setCaptionVisible,
    captionSpeaker,
    displayedSubtitle,
    branchCaptionSpeaker,
    displayedBranchSubtitle,
    subtitleWindow,
    narrationState,
    activeQuestionPrompt,
    activeQuestionOrdinal,
    plan,
    isStoryChange,
    isSafetyRedirect,
    // 입력 상태
    childNameInput,
    setChildNameInput,
    childName,
    // 홈에서 이미 골라 놓은 아이 이름 - 있으면 IdlePanel이 이름 입력 대신 확인 문구만 보여준다
    // (null이면 데모 등 선택된 아이가 없는 경로).
    // 보호자 가정 세션에서만 - 선생님 세션에 이 기기에 남은 보호자 아이 이름이 뜨지 않게.
    selectedChildName: readingContext === 'HOME' ? (selectedChild?.name ?? null) : null,
    conversationAttribution,
    parentMessage,
    // 선택지 / 응답
    parentReport,
    // 챕터 사이드바가 "되감으면 사라질 질문 기록이 있는지"를 세는 데 쓴다(확인 모달 게이팅).
    questionOutcomes,
    resumeCandidate,
    // 자동으로 이어갈 때는 첫 렌더에서도 확인 모달을 띄우지 않는다(닫힘 애니메이션 잔상 방지).
    resumePromptVisible: runtimeState.status === 'idle' && Boolean(resumeCandidate) && plannedEntry === 'none',
    // 리포트 주소로 왔지만 아직 끝까지 읽지 않았다. 이어 듣기 창 대신 리포트가 없다는 안내를 띄운다.
    reportNotReady,
    homeMenuVisible,
    chaptersOpen,
    setChaptersOpen,
    restartConfirmVisible,
    requestRestart,
    cancelRestart,
    confirmRestart,
    // 핸들러
    startStory,
    continueStory,
    continueFromInvite,
    activeQuestionAnchorId: activeQuestionAnchor?.id ?? null,
    selectRouteOption,
    replayCurrent,
    toggleNarration,
    confirmDialogueAction,
    requestDialogueLiveBranch,
    trackStoryEvent,
    recordDialogueOutcome,
    recordAttemptStarted,
    recordAttemptEnded,
    pauseForDialogue,
    resumeAfterDialogue,
    speakDialogueLine,
    stopNarration,
    skipCurrentScene,
    restartStory,
    jumpToScene,
    seekToClip,
    storyTimeline,
    resumeStory,
    dismissResumeAndRestart,
    openHomeMenu,
    openStoryChapters,
    continueFromHomeMenu,
    // onPress가 넘기는 이벤트 객체가 옵션으로 들어가지 않게 감싼다. 완주 화면·리포트의 "홈으로"도 같은 길이다.
    leaveStory: () => leaveStory(),
    openParentReport,
    closeParentReport,
    trial,
    guardianGateVisible: guardianGateVisible && Boolean(trial),
    closeGuardianGate,
    passGuardianGate,
    openCompletionSurvey,
    openCompletionSurveyWith,
    completionSurveyEnjoyment,
    completionSurveyVisible,
    closeCompletionSurvey,
    getSceneIndex,
    // Q-39 회차·대화 기록
    sessionId,
    // Q-40 UT 회차 코드 - 로그인하지 않은 회차도 서버에 기록되므로 늘 보여 준다(관찰자가 녹화를 찾는 코드).
    sessionCode: sessionShortCode(sessionId),
    recordTurn,
    liveTurns,
    completedRecordId,
    // 완주 기록 저장 상태와 다시 저장하기 - 완주 화면의 저장 안내(complete-panel).
    completionSaveStatus,
    retryCompletionSave: runCompletionSave,
  };
}

export type OneStoryRuntime = ReturnType<typeof useOneStoryRuntime>;
