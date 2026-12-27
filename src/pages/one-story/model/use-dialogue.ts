import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { audioClockNow, estimateReplySpeechSeconds, playDecodedClip, playResponseAudio, preloadDecodedClip, primeResponseAudio, type DecodedClipPlayback } from '@/shared/lib';
import type { BufferedResponseAudio, ResponseAudio } from '@/shared/lib';
import {
  LISTEN_NOW_COPY,
  NO_SPEECH_REPROMPT_COPY,
  primeRecorderAudio,
  useAudioRecorderAdapter,
  useSpeechAutoStop,
} from '@/features/record-question';
import { fetchReplyNarration } from '@/features/narrate-story';
import { reportClientError } from '@/entities/analytics';
import {
  CompanionChatError,
  RATE_LIMITED_CHILD_COPY,
  isRateLimitedError,
  sendCompanionChatMessage,
  startLiveTranscription,
  textOnlyCompanionReply,
  transcribeCompanionChatAudio,
  type CompanionChatReply,
  type CompanionReplyKind,
  type LiveTranscription,
  STT_UNAVAILABLE_CHILD_COPY,
  isSttUnavailableCode,
} from '@/entities/companion-chat';
import type { PlayTurnInput } from '@/entities/play-session';
import { STT_STREAMING_ENABLED } from '@/shared/config';

import { chatOpenLine, chatOpenLineSpoken } from '../lib/chat-open-line';
import { companionForStory } from '../lib/companion-character';
import { buildDialogueScene, helpStepForPress, wrapUpFor, type WrapUpSignal } from '../lib/dialogue-context';
import {
  NO_ATTEMPTS,
  attemptAfterReply,
  attemptOnClose,
  attemptRequest,
  inAttempt,
  type AttemptEvent,
  type AttemptState,
} from '../lib/dialogue-attempt';
import { nextDialogueStep } from '../lib/dialogue-next-phase';
import { blockedLineIndex } from '../lib/attempt-backdrop';
import { preloadImages } from '../lib/preload-images';
import {
  DIALOGUE_THINKING_FILLER,
  FILLER_DELAY_MS,
  pickThinkingFiller,
  planFillerCut,
  thinkingFillerClipId,
} from '../lib/dialogue-voice';
import { punctuateChildQuestion } from '@/shared/lib';
import type { QuestionSkipReason } from '../lib/question-skip';
import {
  STT_BATCH_TIMEOUT_MS,
  STT_TIMEOUT_CHILD_COPY,
  STT_TIMEOUT_CODE,
  createReplyDeadline,
  isReplyTimeout,
  isTimeoutCode,
} from '../lib/reply-deadline';
import type { OneStoryRuntime } from './use-one-story-runtime';
import { waitForRealtimeImage } from '../api/realtime-image-api';

/** CHAT = 아이가 스스로 연 그레텔 대화, INVITE = 이야기 속 질문 초대에서 이어지는 대화. */
export type DialogueMode = 'CHAT' | 'INVITE';

export type DialogueTurn = {
  id: string;
  role: 'CHILD' | 'CHARACTER';
  text: string;
  /** 그레텔 말 중에서 도움 대사·초대 대사처럼 미리 정해 둔 말인지(대화 기록에서 구분해 보여 준다). */
  fixed?: boolean;
  /**
   * 시도 장면 줄이면 그 줄을 읽은 화자(내레이터·그레텔) - 패널이 말풍선 대신 그림책 장면처럼 보여 준다. 그레텔 대화 기록
   * (history)에는 넣지 않는다(장면은 attempt.active.scene으로 따로 보낸다).
   */
  sceneSpeakerId?: string;
};

/**
 * 패널이 지금 무엇을 기다리는지. 한 번에 하나만 - 버튼 묶음이 이 값 하나로 정해진다.
 * - ready: 아이 차례(말하기/글로 쓰기/도와줘/이야기 계속)
 * - recording · transcribing: 말하는 중, 받아 적는 중
 * - confirm: 받아 적은 문장 확인(Q-34 결정 - 확인 단계 유지)
 * - typing: 글로 쓰는 중
 * - thinking · speaking: 그레텔이 답을 준비 중, 말하는 중
 * - offer-help: "조금 도와줄까?"(아이가 모르겠다고 함)
 * - proposal: 준비된 행동으로 해 볼지 확인(그렇게 해보기 / 더 이야기하기)
 * - suggest-return: 3왕복 뒤 복귀 제안(이야기로 돌아가기 / 더 이야기하기)
 * - error: 실패해도 "다시 말하기 / 이야기 계속"은 항상 남긴다
 */
export type DialoguePhase =
  | 'ready'
  | 'recording'
  | 'transcribing'
  | 'confirm'
  | 'typing'
  | 'thinking'
  | 'speaking'
  | 'offer-help'
  | 'proposal'
  | 'suggest-return'
  | 'error';

const MAX_TEXT = 160;
/** 여는 말을 아직 못 정했을 때 대신 보이는 말. 평소에는 아이 이름을 부르는 chatOpenLine을 쓴다(QA 12-26). */
export const CHAT_OPEN_LINE = '혹시 궁금한 게 있다면,\n나에게 물어봐 줘!';
/**
 * 미리 쓴 도움 대사가 없는 곳(상시 대화, 도움 단계가 없는 질문)에서 도와줘 답을 못 받았을 때 하는 말.
 * 평소엔 서버가 앞 질문과 아이 답에 맞춰 새로 돕는다(QA 12-11).
 */
export const FREE_HELP_LINE = '괜찮아, 천천히 해도 돼. 그림 속에서 눈에 띄는 걸 하나 골라서 말해 줘!';
/** 서버가 받는 자유 도움 단계 상한(DialogueInput.help). */
const FREE_HELP_MAX_STEP = 10;

type Proposal =
  | { kind: 'family'; familyId: string; childMeaning: string }
  /** 새 선택지 제안(NEW_BRANCH) - 수락하면 transcript로 실시간 분기를 만든다. */
  | { kind: 'live'; transcript: string; childMeaning: string };

type StepMetadata = Record<string, string | number | boolean>;

/**
 * "생각 중" 채움말 한 번. 답 음성을 기다리게 하지 않는다 - 답 첫 소리 시각이 정해지면 yieldTo로 건너뛰거나 줄여 끈다.
 * 멈춤은 요청의 음성 AbortSignal(stopSpeaking)로 한다.
 */
type ThinkingFiller = {
  /** 답 문장이 왔다 - 아직 소리를 내기 전이면 건너뛴다(이미 말하는 중이면 답 음성이 올 때까지 둔다). */
  skip: () => void;
  /** 답 첫 소리가 replyStartAt(audioClockNow 시계, 초)에 난다. */
  yieldTo: (replyStartAt: number) => void;
  /** 지금 소리를 내는 중인지 - 그동안 답 음성은 조각을 더 모은다(채움말이 기다림을 가린다). */
  isPlaying: () => boolean;
};

/** 답 요청을 마친 상태 - 말풍선은 이미 떴고, 음성은 받는 중이거나 이미 들려주는 중이다. */
type PreparedReply = {
  reply: CompanionChatReply;
  /** 말풍선을 띄운 시각(Date.now()). */
  shownAt: number;
  /** 답 음성 재생 - 들려줬으면 true, 음성이 없거나 실패하면 false, 끊겼으면 null. */
  voicePlayed: Promise<boolean | null>;
};

type ReplyRequest = Omit<Parameters<typeof sendCompanionChatMessage>[0], 'deferAudio' | 'stream'>;

/** 재생하지 않을 PCM 스트림은 닫는다 - 서버가 끝까지 만들어 보내지 않게. */
function discardVoice(voice: Promise<ResponseAudio | null>) {
  void voice.then(
    (audio) => {
      if (audio?.kind === 'pcm-stream') void audio.stream.cancel().catch(() => {});
    },
    () => {},
  );
}

export function useDialogue({
  runtime,
  paused = false,
}: {
  runtime: OneStoryRuntime;
  /** 챕터·홈 메뉴가 패널을 가리는 중 - 듣기를 멈춘다(보이지 않는 패널이 녹음·자동 종료하지 않게). */
  paused?: boolean;
}) {
  const {
    storyPackage,
    runtimeState,
    currentClip,
    isQuestionInvitePlayback,
    activeQuestionPrompt,
    questionOutcomes,
    conversationAttribution,
    trackStoryEvent,
    recordTurn,
    visualAssetId,
  } = runtime;
  // 회차 id·선생님 세션·수업은 대화 원장 귀속(conversationAttribution)과 같은 값이다.
  const { sessionId: conversationId, tutorStudentId, lessonId } = conversationAttribution;
  const character = companionForStory(storyPackage.manifest.storyId, storyPackage.speakerIdForTag('GUIDE'));
  // 자동 전송 안내에 쓰는 이름 - 화면 이름은 큐돌이로 통일한다(lib/companion-character).
  const characterName = character.displayName;
  const recorder = useAudioRecorderAdapter();

  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<DialogueMode>('CHAT');
  const [anchorId, setAnchorId] = useState<string | null>(null);
  const [turns, setTurns] = useState<DialogueTurn[]>([]);
  const [phase, setPhase] = useState<DialoguePhase>('ready');
  const [draft, setDraft] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [helpStep, setHelpStep] = useState(0);
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [extended, setExtended] = useState(false);
  // 보호자가 아이 대신 글을 썼다고 표시했는지(Q-39 입력 주체) - 앱은 누가 말했는지 스스로 판별하지 않는다.
  const [guardianProxy, setGuardianProxy] = useState(false);
  // 실시간 받아 적기 중간 문장("듣고 있어요: …") - 말하는 동안만 보인다.
  const [livePartial, setLivePartial] = useState('');
  // 이번 말하기의 실시간 받아 적기. 실패하면 같이 녹음한 blob으로 배치 받아 적기를 한다.
  const liveRef = useRef<LiveTranscription | null>(null);

  // 시도 장면의 실시간 막힌 그림(서버가 아이 말대로 만드는 중)을 지켜보는 폴링 - 장면이 끝나거나 배경을 풀면 멈춘다.
  const attemptImageAbortRef = useRef<AbortController | null>(null);
  const stopAttemptImage = useCallback(() => {
    attemptImageAbortRef.current?.abort();
    attemptImageAbortRef.current = null;
  }, []);
  useEffect(() => stopAttemptImage, [stopAttemptImage]);

  const childTurnCountRef = useRef(0);
  const openedAtRef = useRef(0);
  const entryModeRef = useRef<'SPONTANEOUS' | 'INVITE' | 'HELP'>('SPONTANEOUS');
  const lastChildMeaningRef = useRef('');
  const lastReplyRef = useRef('');
  const inputModeRef = useRef<'VOICE' | 'TEXT'>('TEXT');
  // 받아 적은 문장 그대로(고쳐 썼는지 비교용).
  const sttDraftRef = useRef<string | null>(null);
  // 방금 받아 적은 녹음의 길이(ms) - 아이 줄과 함께 남겨 리포트가 "말한 시간"을 더한다(Q-58). 글로 쓰면 null.
  const lastSpeechMsRef = useRef<number | null>(null);
  // 이번 질문 초대에서 아이가 한 번이라도 말했는지 - 닫을 때 건너뜀/대화 후 닫음을 가른다.
  const inviteChildSpokeRef = useRef(false);
  // 요청마다 번호를 붙여, 닫았거나 새 말을 시작한 뒤에 도착한 답·전사는 버린다.
  const requestSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const audioAbortRef = useRef<AbortController | null>(null);
  // 바로 앞에 들려준 채움말 - 같은 말이 연달아 나오지 않게.
  const fillerIndexRef = useRef<number | null>(null);
  const thinkingFillers = storyPackage.dialogue.thinkingFillers;
  /** 채움말 녹음 주소 - i번째(0부터). 녹음이 없으면 undefined(소리 없이 넘어간다). */
  const fillerUri = useCallback(
    (index: number) => storyPackage.audioAssets[thinkingFillerClipId(index)]?.uri,
    [storyPackage.audioAssets],
  );
  // 채움말을 미리 받아 풀어 둔다 - 들려줄 때 다시 받거나 버퍼링하지 않게(1초 시점에 바로 소리가 나야 한다).
  const preloadFillers = useCallback(() => {
    if (!DIALOGUE_THINKING_FILLER) return;
    thinkingFillers.forEach((_, index) => {
      const uri = fillerUri(index);
      if (uri) void preloadDecodedClip(uri);
    });
  }, [fillerUri, thinkingFillers]);
  useEffect(() => {
    preloadFillers();
  }, [preloadFillers]);

  // 질문 초대 상태에서는 currentClip이 비어 있으므로, 마지막으로 들은 대사 id를 따로 기억한다.
  const lastClipIdRef = useRef<string | null>(null);
  const currentClipId = currentClip?.id ?? null;
  useEffect(() => {
    if (currentClipId) lastClipIdRef.current = currentClipId;
  }, [currentClipId]);

  const sceneId = 'sceneId' in runtimeState ? runtimeState.sceneId : null;
  /**
   * 마지막으로 들은 대사. 저장된 진행에서 질문 초대 상태로 바로 이어 들으면 이 화면에서 초대 대사가
   * 재생된 적이 없으므로, 질문 초대 중이면 초대 대사 묶음의 마지막 대사로 본다.
   */
  const heardClipId = useCallback(() => {
    if (lastClipIdRef.current) return lastClipIdRef.current;
    const anchor = anchorId
      ? storyPackage.manifest.questionAnchors.find((candidate) => candidate.id === anchorId)
      : null;
    const group = anchor
      ? storyPackage.manifest.audioGroups.find((candidate) => candidate.id === anchor.afterAudioGroupId)
      : null;
    return group?.clips.at(-1)?.id ?? null;
  }, [anchorId, storyPackage]);
  const inviteHelp = anchorId ? (storyPackage.dialogue.inviteHelp[anchorId] ?? null) : null;
  const helpSteps = useMemo(() => inviteHelp?.steps ?? [], [inviteHelp]);
  const executedActions = useMemo(
    () =>
      questionOutcomes
        .map((outcome) => outcome.actionFamilyId)
        .filter((familyId): familyId is string => Boolean(familyId)),
    [questionOutcomes],
  );

  const logStep = useCallback(
    (turnKind: string, metadata: StepMetadata = {}) => {
      const payload: StepMetadata = {
        entry_mode: entryModeRef.current,
        turn_kind: turnKind,
        elapsed_ms: Math.max(0, Date.now() - openedAtRef.current),
        ...metadata,
      };
      if (anchorId) payload.anchor_id = anchorId;
      if (sceneId) payload.scene_id = sceneId;
      void trackStoryEvent('dialogue_step', payload);
    },
    [anchorId, sceneId, trackStoryEvent],
  );

  /** 대화 한 줄을 회차 기록(Q-39)에 남긴다 - 장면·그림·질문 지점·진입 방식은 지금 상태로 채운다. */
  const logTurn = useCallback(
    (input: Omit<PlayTurnInput, 'sceneId'> & { sceneId?: string }) => {
      const turnSceneId = input.sceneId ?? sceneId;
      if (!turnSceneId) return;
      recordTurn({
        visualId: visualAssetId,
        anchorId: mode === 'INVITE' ? anchorId : null,
        entryMode: entryModeRef.current,
        ...input,
        sceneId: turnSceneId,
      });
    },
    [anchorId, mode, recordTurn, sceneId, visualAssetId],
  );

  const stopSpeaking = useCallback(() => {
    audioAbortRef.current?.abort();
    audioAbortRef.current = null;
    void runtime.stopNarration();
  }, [runtime]);

  /** 진행 중인 실시간 받아 적기를 버린다(닫기·다시 말하기·글로 쓰기·포기). 받아 적기를 시작한 transcribe()는 먼저 꺼내 간다. */
  const dropLive = useCallback(() => {
    liveRef.current?.abort();
    liveRef.current = null;
    setLivePartial('');
  }, []);

  const cancelPending = useCallback(() => {
    requestSeqRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    dropLive();
  }, [dropLive]);

  const addTurn = useCallback((turn: Omit<DialogueTurn, 'id'> & { id?: string }) => {
    setTurns((previous) => [
      ...previous,
      { ...turn, id: turn.id ?? `${Date.now()}-${previous.length}` },
    ]);
  }, []);

  /** 말풍선 글만 바꾼다(받아 적은 아이 말을 서버가 다듬어 돌려줬을 때). 기록(logTurn)은 받아 적은 그대로 둔다. */
  const replaceTurnText = useCallback((id: string, text: string) => {
    setTurns((previous) => previous.map((turn) => (turn.id === id ? { ...turn, text } : turn)));
  }, []);

  // 질문 초대 시도 장면 상태 - 질문 지점마다 만든 장면 수(서버 상한과 같은 수)와 지금 장면. 서버는 들고 있지 않는다.
  const attemptRef = useRef<AttemptState>(NO_ATTEMPTS);

  /** 시도 장면 시작·마침을 회차 기록·통계·리포트에 남긴다(무엇을 해 봤고, 장면 안에서 몇 번 이어졌는지). */
  const reportAttempt = useCallback(
    (event: AttemptEvent) => {
      if (event.kind === 'START') {
        logTurn({ role: 'SYSTEM', event: 'TRY_FAILED', text: event.tried });
        logStep('TRY_FAIL', { scene_lines: event.sceneLineCount });
        runtime.recordAttemptStarted(event.anchorId, event.tried);
        return;
      }
      logTurn({ role: 'SYSTEM', event: 'TRY_ENDED', text: event.tried, attemptTurns: event.turns });
      logStep('TRY_END', { attempt_turns: event.turns, attempt_end: event.reason });
      runtime.recordAttemptEnded(event.anchorId, event.turns, event.reason);
    },
    [logStep, logTurn, runtime],
  );

  /** 그레텔의 고정 대사를 기록에 남기고 그레텔 목소리로 말한다(미리 녹음한 음성이 있으면 그것). */
  const sayFixedLine = useCallback(
    async (lineId: string, text: string, helpStepNumber?: number) => {
      const seq = requestSeqRef.current;
      addTurn({ role: 'CHARACTER', text, fixed: true });
      logTurn({
        role: 'CHARACTER',
        text,
        fixed: true,
        characterSpeakerId: character.speakerId,
        ...(helpStepNumber ? { helpStep: helpStepNumber, entryMode: 'HELP' as const } : {}),
      });
      setPhase('speaking');
      try {
        await runtime.speakDialogueLine(lineId, text, character.speakerId);
      } catch {
        // 음성이 실패해도 글은 이미 패널에 있다.
      }
      if (seq === requestSeqRef.current) setPhase('ready');
    },
    [addTurn, character.speakerId, logTurn, runtime],
  );

  /**
   * 그레텔 말풍선의 [다시 듣기] - 마지막 그레텔 말을 한 번 더 들려준다. 기록에는 새 줄을 남기지 않는다.
   * 미리 녹음한 음성이 없는 말(실시간 답)은 음성 합성을 한 번 더 부른다.
   */
  const replayLastLine = useCallback(async () => {
    if (phase !== 'ready' && phase !== 'error') return;
    const last = [...turns].reverse().find((turn) => turn.role === 'CHARACTER');
    if (!last) return;
    const seq = requestSeqRef.current;
    setPhase('speaking');
    try {
      await runtime.speakDialogueLine(`replay-${last.id}`, last.text, last.sceneSpeakerId ?? character.speakerId);
    } catch {
      // 다시 듣기가 실패해도 글은 말풍선에 그대로 있다.
    }
    if (seq === requestSeqRef.current) setPhase('ready');
  }, [character.speakerId, phase, runtime, turns]);

  // ── 열고 닫기 ─────────────────────────────────────────────

  const resetSessionState = () => {
    setDraft('');
    setErrorMessage(null);
    setHelpStep(0);
    setProposal(null);
    setExtended(false);
    setPhase('ready');
  };
  const resetSessionRefs = useCallback((entryMode: 'SPONTANEOUS' | 'INVITE') => {
    childTurnCountRef.current = 0;
    lastChildMeaningRef.current = '';
    lastReplyRef.current = '';
    openedAtRef.current = Date.now();
    entryModeRef.current = entryMode;
  }, []);

  /** 아이가 스스로 그레텔에게 말을 건다 - 낭독을 멈추고 삽화를 둔 채 하단 패널을 연다. */
  const openChat = useCallback(async () => {
    if (open) return;
    primeResponseAudio();
    preloadFillers();
    resetSessionState();
    resetSessionRefs('SPONTANEOUS');
    setMode('CHAT');
    setAnchorId(null);
    // 카드에는 쉼표 뒤에서 줄을 바꿔 보이고, 기록과 목소리에는 한 줄로 넘긴다(QA 12-26).
    const greetingCard = chatOpenLine(runtime.childName);
    const greeting = chatOpenLineSpoken(runtime.childName);
    setTurns([{ id: 'greeting', role: 'CHARACTER', text: greetingCard, fixed: true }]);
    setOpen(true);
    await runtime.pauseForDialogue();
    logStep('OPEN');
    logTurn({ role: 'CHARACTER', text: greeting, fixed: true, characterSpeakerId: character.speakerId, anchorId: null, entryMode: 'SPONTANEOUS' });
    // 여는 말도 큐돌이 목소리로 들려준다(QA 12-02, 글만 있었다). 그 사이 아이가 마이크를 누르면 stopSpeaking이 끊는다.
    const seq = requestSeqRef.current;
    setPhase('speaking');
    try {
      await runtime.speakDialogueLine('dialogue-chat-open', greeting, character.speakerId);
    } catch {
      // 음성이 실패해도 글은 패널에 있다.
    }
    if (seq === requestSeqRef.current) setPhase((current) => (current === 'speaking' ? 'ready' : current));
  }, [character.speakerId, logStep, logTurn, open, preloadFillers, resetSessionRefs, runtime]);

  // 질문 초대 대사가 끝나면(awaiting-question) QuestionInviteSpace가 마이크와 [이어보기]를 띄운다.
  // 아이가 고를 때까지 기다리며 대화 패널을 저절로 열지 않는다.
  // 마이크를 누르면 openInvite가 대화 패널을 질문 초대 모드로 연다(초대 대사가 첫 말풍선).
  // 이야기가 질문 초대를 벗어나면(행동 확인, 처음부터 다시 등) 초대 패널은 렌더 중에 닫는다.
  const invitedAnchorId = runtimeState.status === 'awaiting-question' ? runtimeState.anchorId : null;
  const [seenInviteAnchorId, setSeenInviteAnchorId] = useState<string | null>(null);
  if (invitedAnchorId !== seenInviteAnchorId) {
    setSeenInviteAnchorId(invitedAnchorId);
    if (!invitedAnchorId && mode === 'INVITE' && open) {
      setOpen(false);
    }
  }
  useEffect(() => {
    if (invitedAnchorId) {
      inviteChildSpokeRef.current = false;
      // 초대 대사는 낭독으로 이미 들었다 - 패널을 열지 않고 건너뛰어도 그레텔이 물은 줄은 기록에 남긴다.
      if (sceneId) {
        recordTurn({
          sceneId,
          visualId: visualAssetId,
          anchorId: invitedAnchorId,
          entryMode: 'INVITE',
          role: 'CHARACTER',
          text: activeQuestionPrompt,
          fixed: true,
          characterSpeakerId: character.speakerId,
        });
      }
      return;
    }
    // 초대가 끝났으면 늦게 올 답·전사를 버리고 소리·녹음을 멈춘다(닫힌 패널이 말하지 않게).
    requestSeqRef.current += 1;
    abortRef.current?.abort();
    audioAbortRef.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invitedAnchorId]);

  // Q-34: 초대 대사가 나오는 동안 마이크 권한을 미리 받아 둔다 - 말하기를 누른 순간 기다리지 않게.
  useEffect(() => {
    if (isQuestionInvitePlayback && recorder.permissionState === 'unknown' && !recorder.permissionRequestPending) {
      void recorder.requestPermission();
    }
  }, [isQuestionInvitePlayback, recorder]);

  /** 대화를 닫고 이야기로 돌아간다. 일반 대화는 멈춘 문장부터, 질문 초대는 기본 이야기로 이어 간다. */
  const close = useCallback(
    async (
      reason: 'CONTINUE' | 'CLOSED_BY_REPLY' | 'CHILD_ENDED' = 'CONTINUE',
      skipReason?: QuestionSkipReason,
    ) => {
      cancelPending();
      stopSpeaking();
      if (recorder.isRecording) await recorder.stopRecording();
      logStep('CLOSE', { reply_kind: reason, turn_number: childTurnCountRef.current });
      // 진행 중인 시도 장면도 함께 끝난다 - 원래 질문 지점(이야기 진행)은 그대로다.
      const closedAttempt = attemptOnClose(attemptRef.current);
      attemptRef.current = closedAttempt.state;
      if (closedAttempt.event) reportAttempt(closedAttempt.event);
      // 시도 장면 배경도 원래 그림으로 돌린다.
      stopAttemptImage();
      runtime.clearAttemptBackdrop();
      if (mode === 'INVITE' && anchorId) {
        logTurn({ role: 'SYSTEM', event: inviteChildSpokeRef.current ? 'INVITE_CLOSED' : 'INVITE_SKIPPED' });
        if (childTurnCountRef.current > 0) {
          runtime.recordDialogueOutcome(anchorId, lastChildMeaningRef.current, lastReplyRef.current);
        }
        // B처럼 행동 없이 대화만 하는 지점은 "어떻게 했는지 이어서 볼까?"로 이야기에 돌아간다.
        const continueLine = inviteHelp?.continueLine;
        if (continueLine && childTurnCountRef.current > 0) {
          await sayFixedLine(`dialogue-${anchorId}-continue`, continueLine);
        }
        setOpen(false);
        // 그 사이 이야기가 이미 다른 상태로 넘어갔으면(행동 실행·처음부터 다시 등) 다시 넘기지 않는다.
        await runtime.continueFromInvite(anchorId, skipReason);
        return;
      }
      setOpen(false);
      await runtime.resumeAfterDialogue();
    },
    [
      anchorId, cancelPending, inviteHelp?.continueLine, logStep, logTurn, mode, recorder, reportAttempt, runtime, stopAttemptImage,
      sayFixedLine, stopSpeaking,
    ],
  );

  // ── 그레텔에게 보내기 ─────────────────────────────────────

  /**
   * "생각 중" 채움말 - FILLER_DELAY_MS 안에 답 문장이 안 오면 미리 받아 풀어 둔 채움말 하나를 답 음성과 같은
   * AudioContext로 들려준다(녹음이 없거나 풀지 못했으면 소리 없이 넘어간다). 답 음성은 채움말을 기다리지 않는다 -
   * 답 첫 소리가 정해지면 아직 시작 전인 채움말은 건너뛰고, 말하는 중이면 그 직전에 줄여 끈다(planFillerCut).
   */
  const startThinkingFiller = useCallback(
    (seq: number, signal: AbortSignal): ThinkingFiller => {
      // waiting: 1초 기다리는 중, loading: 녹음을 아직 푸는 중, playing: 소리를 내는 중, done: 끝·건너뜀·멈춤.
      let state: 'waiting' | 'loading' | 'playing' | 'done' = 'waiting';
      let playback: DecodedClipPlayback | null = null;
      let timer: ReturnType<typeof setTimeout> | null = null;
      const stillWanted = () => !signal.aborted && seq === requestSeqRef.current;
      const finish = () => {
        state = 'done';
        if (timer) clearTimeout(timer);
        signal.removeEventListener('abort', onAbort);
      };
      const onAbort = () => {
        playback?.stop();
        finish();
      };
      if (!DIALOGUE_THINKING_FILLER || thinkingFillers.length === 0 || signal.aborted) {
        state = 'done';
        return { skip: () => {}, yieldTo: () => {}, isPlaying: () => false };
      }
      signal.addEventListener('abort', onAbort, { once: true });
      const scheduledAt = Date.now() + FILLER_DELAY_MS;
      timer = setTimeout(() => {
        timer = null;
        const index = pickThinkingFiller(thinkingFillers.length, fillerIndexRef.current);
        const uri = index === null ? undefined : fillerUri(index);
        if (state !== 'waiting' || index === null || !uri || !stillWanted()) {
          finish();
          return;
        }
        state = 'loading';
        // 고른 번호의 녹음을 그대로 튼다(번호·주소·기록이 같은 채움말을 가리킨다).
        void preloadDecodedClip(uri).then((buffer) => {
          if (state !== 'loading' || !buffer || !stillWanted()) {
            finish();
            return;
          }
          const started = playDecodedClip(buffer);
          if (!started) {
            finish();
            return;
          }
          state = 'playing';
          playback = started;
          fillerIndexRef.current = index;
          logStep('FILLER', { filler_clip: thinkingFillerClipId(index), filler_late_ms: Math.max(0, Date.now() - scheduledAt) });
          void started.ended.then(() => {
            if (playback === started) finish();
          });
        });
      }, FILLER_DELAY_MS);
      return {
        skip: () => {
          if (state === 'waiting' || state === 'loading') finish();
        },
        yieldTo: (replyStartAt) => {
          if (state === 'done') return;
          const cut = planFillerCut(
            { startAt: playback?.startAt ?? null, endAt: playback?.endAt ?? null },
            replyStartAt,
            audioClockNow(),
          );
          if (cut.kind === 'skip') {
            playback?.stop();
            finish();
          } else if (cut.kind === 'fade') {
            playback?.fadeOut(cut.from, cut.to);
          }
        },
        isPlaying: () => state === 'playing' && playback !== null && audioClockNow() < playback.endAt,
      };
    },
    [fillerUri, logStep, thinkingFillers],
  );

  /** 답 문장의 음성 - 스트리밍이면 첫 조각부터 재생할 수 있는 PCM, 아니면 전체 음성. 실패는 null(글만 남는다). */
  /** 한 줄의 음성 - 그 줄 화자(그레텔·내레이터)의 목소리로 실시간 TTS 한 번, 첫 조각부터 재생한다. 실패하면 null(글만 남는다). */
  const fetchVoice = useCallback(
    async (speakerId: string, text: string, signal: AbortSignal): Promise<ResponseAudio | null> => {
      const input = { storyId: storyPackage.manifest.storyId, speakerId, text };
      const first = await fetchReplyNarration(input, signal).catch(() => null);
      if (first || signal.aborted) return first;
      // TTS 한도(429)로 가끔 실패한다. 한 번 더 받아 보고, 그래도 없으면 글만 남긴다(QA 12-02, 답 음성이 안 나왔다).
      return fetchReplyNarration(input, signal).catch(() => null);
    },
    [storyPackage.manifest.storyId],
  );

  /**
   * 그레텔에게 답을 받는다. 스트리밍이면 답 문장이 오는 즉시 말풍선을 띄우고 같은 문장의 음성을 바로 요청해, 첫 조각이
   * 오는 대로 들려준다 - 답의 나머지(태그·replyKind)를 기다리지 않는다. 그 전에 FILLER_DELAY_MS가 지나면 채움말을
   * 들려주고, 답 첫 소리가 정해지면 채움말을 건너뛰거나 줄여 끈다(채움말이 답을 늦추지 않는다). 기기 음성으로 대신하지
   * 않는다(목소리가 달라진다). 이미 말풍선을 띄운 뒤 마지막 줄만 실패하면 보인 문장으로 마무리한다. 그 사이 끊겼으면 null.
   */
  const requestReply = useCallback(
    async (
      input: ReplyRequest,
      seq: number,
      controller: AbortController,
      onVoiceStarted?: () => void,
    ): Promise<PreparedReply | null> => {
      const audioController = new AbortController();
      audioAbortRef.current = audioController;
      const filler = startThinkingFiller(seq, audioController.signal);
      const cancelled = () => audioController.signal.aborted || seq !== requestSeqRef.current;
      const playVoice = async (text: string, voice: Promise<ResponseAudio | null>): Promise<boolean | null> => {
        const audio = await voice;
        if (cancelled()) {
          discardVoice(voice);
          return null;
        }
        if (!audio) {
          // 음성이 없으면 채움말은 끝까지 두되 아직 시작 전이면 건너뛴다.
          filler.skip();
          return false;
        }
        let played = false;
        try {
          played = await playResponseAudio(
            audio,
            audioController.signal,
            () => {
              if (!cancelled()) setPhase('speaking');
              onVoiceStarted?.();
            },
            undefined,
            undefined,
            filler.yieldTo,
            {
              // 조각이 실시간보다 느리게 와도 끊기지 않을 만큼 모은 뒤 시작한다 - 채움말이 나오는 동안은 더 모은다.
              estimatedTotalSeconds: estimateReplySpeechSeconds(text),
              isCovered: filler.isPlaying,
              onStats: (stats) =>
                logStep('VOICE_DONE', {
                  buffer_wait_ms: stats.bufferWaitMs,
                  stall_count: stats.stallCount,
                  stall_ms: stats.stallMs,
                  audio_ms: Math.round(stats.audioSeconds * 1_000),
                }),
            },
          );
        } catch {
          // 음성이 실패해도 글 답은 패널에 있다.
        }
        filler.skip();
        if (cancelled()) return null;
        return played;
      };
      type Shown = { text: string; at: number; voicePlayed: Promise<boolean | null> };
      const shown: { current: Shown | null } = { current: null };
      const show = (text: string, voice: Promise<ResponseAudio | null>): Shown => {
        filler.skip();
        addTurn({ role: 'CHARACTER', text });
        shown.current = { text, at: Date.now(), voicePlayed: playVoice(text, voice) };
        return shown.current;
      };
      // 말풍선·음성을 버린다 - 아이가 끊었거나 새 요청이 시작됐다.
      const drop = () => {
        filler.skip();
        if (shown.current) audioController.abort();
      };
      // 요청 자체의 취소 신호는 따로 둔다 - 시간 제한으로 끊을 때 바깥 controller(아이가 끊음)와 구분하기 위해서다.
      // 바깥이 끊기면 이쪽도 같이 끊는다.
      const fetchController = new AbortController();
      const abortFetch = () => fetchController.abort();
      if (controller.signal.aborted) abortFetch();
      else controller.signal.addEventListener('abort', abortFetch, { once: true });
      // 답이 정해진 시간 안에 안 오면 기다리지 않는다(서버 마감 40초보다 짧게) - 아이는 오류 안내와 다시 말하기 버튼을 본다.
      const deadline = createReplyDeadline();
      let reply: CompanionChatReply;
      try {
        reply = await Promise.race([
          sendCompanionChatMessage(
            { ...input, deferAudio: true, stream: true },
            fetchController.signal,
            (text) => {
              deadline.textArrived();
              if (shown.current || seq !== requestSeqRef.current) return;
              show(text, fetchVoice(character.speakerId, text, audioController.signal));
            },
          ),
          deadline.expired,
        ]);
      } catch (error) {
        // 시간 제한이면 멈춘 요청은 버린다. 답 문장이 이미 보였으면 그 문장으로 마무리하고, 아니면 오류로 올린다.
        if (isReplyTimeout(error)) abortFetch();
        const early = shown.current;
        if (!early || controller.signal.aborted || seq !== requestSeqRef.current) {
          drop();
          throw error;
        }
        reply = textOnlyCompanionReply(early.text);
      } finally {
        deadline.clear();
        controller.signal.removeEventListener('abort', abortFetch);
      }
      if (seq !== requestSeqRef.current) {
        drop();
        return null;
      }
      // 시도 장면이 있으면(서버는 이때 답 문장을 먼저 보내지 않는다) 장면 줄을 내레이터·인물 목소리로 먼저 들려준 뒤 그레텔이
      // 장면 상황에서 묻는다 - 라이브 분기 대사처럼 줄마다 그 화자 목소리(실시간 TTS)다. 음성은 모두 한꺼번에 미리 받는다.
      const sceneLines = reply.dialogue.attempt?.scene ?? [];
      if (!shown.current && sceneLines.length > 0) {
        const replyVoice = reply.audioDeferred ? fetchVoice(character.speakerId, reply.responseText, audioController.signal) : null;
        const lineVoices = sceneLines.map((line) =>
          fetchVoice(line.speakerId, line.text, audioController.signal),
        );
        // 막힌 줄(마지막 내레이터 줄)에서 배경을 막힌 모습의 그림으로 바꾼다 - 그림은 장면 음성과 함께 지금 미리 받아 둔다.
        // 서버가 그림을 고르지 않았거나 이 이야기 자산에 없는 그림이면 지금 그림을 강조한다(null).
        const backdropId = reply.dialogue.attempt?.backdropAssetId ?? null;
        const backdropUri = backdropId ? storyPackage.imageAssets[backdropId]?.uri : undefined;
        if (backdropUri) void preloadImages([backdropUri]);
        const backdropAt = blockedLineIndex(sceneLines, storyPackage.narratorSpeakerId);
        // 서버가 아이 말대로 막힌 그림을 실시간으로 만들고 있으면(imageJobId) 완성될 때까지 지켜보다가, 아직 같은 시도 장면
        // 안이면 미리 만든 그림 대신 그 그림으로 바꾼다. 못 만들면(실패·상한·시간 초과) 미리 만든 그림 그대로다.
        const imageJobId = reply.dialogue.attempt?.imageJobId ?? null;
        if (imageJobId) {
          stopAttemptImage();
          const controller = new AbortController();
          attemptImageAbortRef.current = controller;
          void waitForRealtimeImage(imageJobId, controller.signal).then(async (uri) => {
            if (!uri || controller.signal.aborted) return;
            await preloadImages([uri]);
            if (controller.signal.aborted || !inAttempt(attemptRef.current, anchorId)) return;
            runtime.showAttemptBackdrop(backdropId, uri);
          });
        }
        filler.skip();
        // 채움말이 이미 나오는 중이면 끝날 때까지만 기다린다(장면 내레이션과 겹치지 않게).
        for (let waited = 0; filler.isPlaying() && waited < 3_000; waited += 100) {
          await new Promise((resolve) => setTimeout(resolve, 100));
        }
        for (const [index, line] of sceneLines.entries()) {
          if (cancelled()) {
            lineVoices.forEach(discardVoice);
            if (replyVoice) discardVoice(replyVoice);
            stopAttemptImage();
            runtime.clearAttemptBackdrop();
            return null;
          }
          if (index === backdropAt) runtime.showAttemptBackdrop(backdropUri ? backdropId : null);
          addTurn({ role: 'CHARACTER', text: line.text, sceneSpeakerId: line.speakerId });
          setPhase('speaking');
          const audio = await lineVoices[index];
          if (audio && !cancelled()) {
            try {
              await playResponseAudio(audio, audioController.signal);
            } catch {
              // 줄 음성이 실패해도 글은 패널에 있다.
            }
          }
        }
        if (cancelled()) {
          if (replyVoice) discardVoice(replyVoice);
          stopAttemptImage();
          runtime.clearAttemptBackdrop();
          return null;
        }
        const current = show(
          reply.responseText,
          reply.audio ? Promise.resolve(reply.audio) : (replyVoice ?? Promise.resolve(null)),
        );
        return { reply, shownAt: current.at, voicePlayed: current.voicePlayed };
      }
      // 스트리밍이 아니었으면(서버 스위치가 꺼짐 등) 예전처럼 답 전체를 받은 뒤 말풍선을 띄우고 음성을 받는다.
      const ready: BufferedResponseAudio | null = reply.audio;
      const current =
        shown.current ??
        show(
          reply.responseText,
          ready
            ? Promise.resolve(ready)
            : reply.audioDeferred
              ? fetchVoice(character.speakerId, reply.responseText, audioController.signal)
              : Promise.resolve(null),
        );
      return { reply, shownAt: current.at, voicePlayed: current.voicePlayed };
    },
    [
      addTurn, anchorId, character.speakerId, fetchVoice, logStep, runtime, startThinkingFiller, stopAttemptImage,
      storyPackage.imageAssets, storyPackage.narratorSpeakerId,
    ],
  );

  /**
   * 그레텔 답의 음성이 끝나기를 기다린다(재생은 requestReply가 첫 조각부터 이미 시작했다). 반환: 들려줬으면 true,
   * 음성이 없거나 실패하면 false, 그 사이 아이가 끊었거나 새 요청이 시작됐으면 null(호출부는 바로 멈춘다).
   */
  const speakReply = useCallback(async (prepared: PreparedReply, seq: number): Promise<boolean | null> => {
    setPhase('speaking');
    const played = await prepared.voicePlayed;
    if (seq !== requestSeqRef.current) return null;
    return played;
  }, []);

  const send = useCallback(
    async (rawText: string, inputMode: 'VOICE' | 'TEXT') => {
      const text = rawText.trim().slice(0, MAX_TEXT);
      if (!text || !sceneId) return;
      cancelPending();
      stopSpeaking();
      const seq = requestSeqRef.current;
      const controller = new AbortController();
      abortRef.current = controller;

      // 시도 장면 줄은 대화 기록에 넣지 않는다 - 장면은 attempt.active.scene으로 따로 간다.
      const history = turns
        .filter((turn) => !turn.sceneSpeakerId)
        .map(({ role, text: turnText }) => ({ role, text: turnText }));
      // 받아 적은 말엔 물음표가 없다 - 묻는 말이면 "?"를 붙여 말풍선에 보이고 그대로 보낸다(글로 쓴 말은 손대지 않는다).
      const childText = inputMode === 'VOICE' ? punctuateChildQuestion(text) : text;
      // 시도 장면 안의 말은 대화 정리(3왕복 뒤 복귀 제안) 횟수에 세지 않는다 - 장면은 따로 최대 maxTurns번이다.
      const attemptActiveNow = mode === 'INVITE' && inAttempt(attemptRef.current, anchorId);
      if (!attemptActiveNow) childTurnCountRef.current += 1;
      const turnNumber = childTurnCountRef.current;
      const wrapUp: WrapUpSignal = attemptActiveNow ? 'NONE' : wrapUpFor(turnNumber, extended);
      const childTurnId = `child-${Date.now()}-${turnNumber}`;
      addTurn({ role: 'CHILD', text: childText, id: childTurnId });
      if (mode === 'INVITE') inviteChildSpokeRef.current = true;
      logTurn({
        role: 'CHILD',
        text: childText,
        inputMode,
        // 반 수업은 선생님이 반을 대신해 입력한다. 가정은 보호자가 대신 썼다고 고른 경우만 표시한다.
        speaker: lessonId ? 'TEACHER_RELAY' : guardianProxy ? 'GUARDIAN_PROXY' : 'UNVERIFIED',
        transcriptEdited: inputMode === 'VOICE' && sttDraftRef.current !== null ? text !== sttDraftRef.current.trim() : null,
        ...(helpStep > 0 ? { helpStep } : {}),
        // 말로 한 줄에만 녹음 길이를 붙인다(고쳐 썼어도 녹음은 그 녹음이다).
        ...(inputMode === 'VOICE' && lastSpeechMsRef.current !== null ? { speechMs: lastSpeechMsRef.current } : {}),
      });
      sttDraftRef.current = null;
      lastSpeechMsRef.current = null;
      setDraft('');
      setProposal(null);
      setErrorMessage(null);
      setPhase('thinking');
      logStep('CHILD_TURN', { turn_number: turnNumber, help_step: helpStep });
      // 아이 말을 보낸 뒤 그레텔 답이 화면에 나오기까지(Q-40 UT - 기다림이 대화를 끊는지 본다).
      const sentAt = Date.now();

      try {
        const prepared = await requestReply(
          {
            storyId: storyPackage.storyId,
            sceneId,
            conversationId,
            transcript: childText,
            speakerId: character.speakerId,
            inputMode,
            childId: conversationAttribution.childId,
            tutorStudentId,
            lessonId,
            history,
            scene: buildDialogueScene(storyPackage, sceneId, heardClipId()),
            executedActions,
            anchorId: mode === 'INVITE' ? anchorId : null,
            wrapUp,
            ...(mode === 'INVITE' && anchorId
              ? {
                  attempt: attemptRequest(
                    attemptRef.current,
                    anchorId,
                    storyPackage.dialogue.attemptBackdrops[anchorId] ?? [],
                  ),
                }
              : {}),
          },
          seq,
          controller,
          // 첫 소리가 난 순간도 남긴다(보낸 뒤 그레텔 목소리가 들리기까지).
          () => logStep('VOICE_START', { turn_number: turnNumber, latency_ms: Date.now() - sentAt }),
        );
        if (!prepared || seq !== requestSeqRef.current) return;

        const { reply } = prepared;
        const signal = reply.dialogue;
        // 받아 적기가 놓친 받침·띄어쓰기·물음표를 서버가 다듬어 줬으면 말풍선만 바꾼다. 글로 쓴 말은 그대로 둔다.
        if (inputMode === 'VOICE' && signal.childTextCorrected && signal.childTextCorrected !== childText) {
          replaceTurnText(childTurnId, signal.childTextCorrected);
        }
        lastReplyRef.current = reply.responseText;
        if (signal.childMeaning) lastChildMeaningRef.current = signal.childMeaning;
        // 말풍선은 requestReply가 띄웠다(스트리밍이면 답 문장이 온 순간).
        const latencyMs = prepared.shownAt - sentAt;
        logStep('REPLY', {
          reply_kind: signal.replyKind,
          turn_number: turnNumber,
          latency_ms: latencyMs,
          // 서버가 LLM 실패를 준비된 한 줄로 대신했으면 그 실패 코드 - 아이는 보통 답처럼 봤지만 운영에선 실패로 센다.
          ...(reply.fallbackCode ? { fallback_code: reply.fallbackCode } : {}),
        });
        const replyTurn = {
          role: 'CHARACTER' as const,
          latencyMs,
          text: reply.responseText,
          characterSpeakerId: character.speakerId,
          replyKind: signal.replyKind,
          // Keep the image job reference, so reports can resolve the finished attempt image later.
          resultVisualId: reply.dialogue.attempt?.imageJobId ? `realtime:${reply.dialogue.attempt.imageJobId}` : reply.dialogue.attempt?.backdropAssetId ?? null,
          proposedFamilyId: mode === 'INVITE' ? signal.proposedActionFamilyId : null,
        };

        const step = nextDialogueStep({
          replyKind: signal.replyKind,
          childWantsToEnd: signal.childWantsToEnd,
          asksForHelp: signal.asksForHelp,
          proposedActionFamilyId: signal.proposedActionFamilyId,
          mode,
          wrapUp,
          helpAvailable: helpSteps.length > 0,
        });
        const { ending } = step;
        const nextPhase: DialoguePhase = step.phase;
        // 시도 장면: 시작(TRY_FAIL)·장면 안 대화·마침(ATTEMPT_END·상한·장면 안 행동 제안)을 넘긴다. 이야기 진행은 그대로다.
        const attemptStep = attemptAfterReply(attemptRef.current, {
          anchorId,
          mode,
          replyKind: signal.replyKind,
          proposedActionFamilyId: signal.proposedActionFamilyId,
          childWantsToEnd: signal.childWantsToEnd,
          attempt: signal.attempt,
          tried: signal.childMeaning || text,
          responseText: reply.responseText,
        });
        attemptRef.current = attemptStep.state;
        if (attemptStep.event) reportAttempt(attemptStep.event);
        // 시도 장면이 끝났거나(ATTEMPT_END·상한·준비된 행동) 시작되지 않았으면 배경을 원래 그림으로 돌린다.
        if (!inAttempt(attemptStep.state, anchorId)) {
          stopAttemptImage();
          runtime.clearAttemptBackdrop();
        }
        // 시도 장면 줄도 회차 기록에 아이가 들은 그대로 남긴다(그레텔 답보다 앞).
        if (attemptStep.event?.kind === 'START') {
          for (const line of signal.attempt?.scene ?? []) {
            logTurn({ role: 'CHARACTER', text: line.text, characterSpeakerId: line.speakerId, replyKind: 'ATTEMPT_SCENE' });
          }
        }
        if (nextPhase === 'proposal' && signal.proposedActionFamilyId) {
          setProposal({
            kind: 'family',
            familyId: signal.proposedActionFamilyId,
            childMeaning: signal.childMeaning || text,
          });
        } else if (nextPhase === 'proposal' && signal.replyKind === 'NEW_BRANCH') {
          setProposal({
            kind: 'live',
            transcript: signal.newBranch?.transcript || text,
            childMeaning: signal.childMeaning || signal.newBranch?.meaning || text,
          });
        }

        // 말풍선은 이미 떴다 - 음성은 그 뒤에 받아 첫 조각부터 들려준다(deferAudio, 음성 만들기가 기다림의 대부분).
        const played = await speakReply(prepared, seq);
        logTurn({ ...replyTurn, replyAudioPlayed: played === true });
        if (played === null) return;
        if (ending) {
          await close(signal.childWantsToEnd ? 'CHILD_ENDED' : 'CLOSED_BY_REPLY');
          return;
        }
        setPhase(nextPhase);
      } catch (error) {
        if (controller.signal.aborted || seq !== requestSeqRef.current) return;
        // 채움말이 나오는 중이면 멈춘다 - 오류 안내와 겹치지 않게.
        stopSpeaking();
        if (!attemptActiveNow) childTurnCountRef.current -= 1;
        setErrorMessage(
          isRateLimitedError(error)
            ? RATE_LIMITED_CHILD_COPY
            : error instanceof CompanionChatError
              ? error.message
              : '지금은 대답을 준비하지 못했어.',
        );
        setPhase('error');
        const errorCode = error instanceof CompanionChatError ? (error.code ?? 'FAILED') : 'FAILED';
        logStep('ERROR', { stage: 'REPLY', turn_number: turnNumber, error_code: errorCode, latency_ms: Date.now() - sentAt });
        logTurn({ role: 'SYSTEM', event: 'REPLY_FAILED', errorCode });
        reportClientError({
          kind: 'NETWORK',
          message: `dialogue ${error instanceof CompanionChatError ? (error.code ?? 'failed') : 'failed'}`,
          storyId: storyPackage.storyId,
          sceneId: sceneId ?? undefined,
        });
      }
    },
    [
      addTurn, anchorId, cancelPending, character.speakerId, close, conversationAttribution.childId, stopAttemptImage,
      conversationId, executedActions, extended, guardianProxy, heardClipId, helpStep, helpSteps.length, lessonId,
      logStep, logTurn, mode, replaceTurnText, reportAttempt, requestReply, runtime, sceneId, speakReply, stopSpeaking,
      storyPackage, turns, tutorStudentId,
    ],
  );

  // ── 말하기 ────────────────────────────────────────────────

  // 조용해짐 감지와 '다 말했어' 버튼이 겹쳐도 녹음은 한 번만 끝낸다.
  const stoppingRef = useRef(false);
  // 듣기가 막힐 때(패널 닫힘·가려짐)마다 올린다 - 그 전에 시작한 녹음 시작·받아 적기는 버린다.
  const listenSeqRef = useRef(0);
  // 받아 적은 문장 하나는 한 번만 보낸다(자동 전송과 확인 버튼이 겹쳐도).
  const confirmSentRef = useRef(false);
  /**
   * 받아 적기 실패를 운영 지표에 남긴다 - 회차 기록(STT_FAILED)만으로는 대시보드에서 안 보여서, 답 실패와 같은 자리
   * (dialogue_step ERROR, client-errors)에 stage=STT로 구분해 올린다. 체험 중 "못 들은 경우"와 "답 안 한 경우"를 나눠 세는 재료다.
   */
  const reportSttFailure = useCallback(
    (errorCode: string, sttMs: number) => {
      logStep('ERROR', { stage: 'STT', error_code: errorCode, stt_ms: sttMs, stream_tried: STT_STREAMING_ENABLED });
      reportClientError({
        kind: 'NETWORK',
        message: `stt ${errorCode}`,
        storyId: storyPackage.storyId,
        sceneId: sceneId ?? undefined,
      });
    },
    [logStep, sceneId, storyPackage.storyId],
  );

  const transcribe = useCallback(async () => {
    if (stoppingRef.current) return;
    stoppingRef.current = true;
    const seqAtStop = requestSeqRef.current;
    const listenSeqAtStop = listenSeqRef.current;
    const stoppedAt = Date.now();
    // 실시간 받아 적기: 남은 PCM을 먼저 보내고 끝을 알린다 - MediaRecorder가 녹음 파일을 마무리하는 사이에 확정 문장이 온다.
    const live = liveRef.current;
    liveRef.current = null;
    const liveFinal = live ? recorder.finishPcmCapture().then(() => live.finish()) : Promise.resolve(null);
    const recording = await recorder.stopRecording().finally(() => {
      stoppingRef.current = false;
    });
    if (seqAtStop !== requestSeqRef.current || listenSeqAtStop !== listenSeqRef.current) {
      live?.abort();
      return;
    }
    if (!sceneId || (!recording?.uploadBlob && (!live || live.failed))) {
      live?.abort();
      setErrorMessage(STT_TIMEOUT_CHILD_COPY);
      setPhase('error');
      logTurn({ role: 'SYSTEM', event: 'STT_FAILED', errorCode: 'NO_RECORDING' });
      reportSttFailure('NO_RECORDING', Date.now() - stoppedAt);
      return;
    }
    cancelPending();
    const seq = requestSeqRef.current;
    const controller = new AbortController();
    abortRef.current = controller;
    setPhase('transcribing');
    try {
      const streamed = await liveFinal;
      if (seq !== requestSeqRef.current) return;
      setLivePartial('');
      let transcript = streamed;
      if (!transcript) {
        // 실시간 받아 적기가 없거나 실패했다 - 같이 녹음해 둔 파일로 받아 적는다(배치).
        if (!recording?.uploadBlob) throw new CompanionChatError('이번에는 말소리를 알아듣지 못했어.');
        // 이 요청도 시간 제한을 둔다(서버 마감 40초보다 짧게) - 멈추면 "받아 적는 중"에 아이를 세워 두지 않는다. 취소 신호는
        // 아이가 끊는 신호와 분리하고(같은 신호면 조용히 return해 화면이 그대로 남는다), 바깥이 끊기면 같이 끊는다.
        const sttController = new AbortController();
        const abortStt = () => sttController.abort();
        if (controller.signal.aborted) abortStt();
        else controller.signal.addEventListener('abort', abortStt, { once: true });
        const sttDeadline = createReplyDeadline({
          firstMs: STT_BATCH_TIMEOUT_MS,
          code: STT_TIMEOUT_CODE,
          message: STT_TIMEOUT_CHILD_COPY,
        });
        try {
          transcript = await Promise.race([
            transcribeCompanionChatAudio(
              {
                storyId: storyPackage.storyId,
                sceneId,
                audioBlob: recording.uploadBlob,
                mimeType: recording.mimeType,
                sessionId: conversationId,
                childId: conversationAttribution.childId,
                tutorStudentId,
                lessonId,
              },
              sttController.signal,
            ),
            sttDeadline.expired,
          ]);
        } catch (error) {
          if (isTimeoutCode(error, STT_TIMEOUT_CODE)) abortStt();
          throw error;
        } finally {
          sttDeadline.clear();
          controller.signal.removeEventListener('abort', abortStt);
        }
      }
      if (seq !== requestSeqRef.current) return;
      // 말이 끝난 뒤 받아 적은 문장이 나오기까지 - 실시간(STREAM)과 배치(BATCH)를 운영에서 비교한다.
      logStep('TRANSCRIBED', { stt_mode: streamed ? 'STREAM' : 'BATCH', stt_ms: Date.now() - stoppedAt, stream_tried: Boolean(live) });
      inputModeRef.current = 'VOICE';
      lastSpeechMsRef.current = recording?.durationMillis ?? null;
      // 받아 적은 말을 확인 없이 바로 보낸다. 고쳐 쓰고 싶으면 다음 차례에 오른쪽 위 [글로 쓰기]를 쓴다.
      confirmSentRef.current = true;
      sttDraftRef.current = transcript.slice(0, MAX_TEXT);
      void send(transcript, 'VOICE');
    } catch (error) {
      if (controller.signal.aborted || seq !== requestSeqRef.current) return;
      const errorCode = error instanceof CompanionChatError ? (error.code ?? 'FAILED') : 'FAILED';
      logTurn({ role: 'SYSTEM', event: 'STT_FAILED', errorCode });
      reportSttFailure(errorCode, Date.now() - stoppedAt);
      if (error instanceof CompanionChatError && isSttUnavailableCode(error.code)) {
        // 음성 인식이 막혔다 - 안내 문구와 함께 글로 쓰는 입력으로 바로 넘긴다.
        setDraft('');
        inputModeRef.current = 'TEXT';
        lastSpeechMsRef.current = null;
        setErrorMessage(STT_UNAVAILABLE_CHILD_COPY);
        setPhase('typing');
        return;
      }
      setErrorMessage(
        isRateLimitedError(error)
          ? RATE_LIMITED_CHILD_COPY
          : error instanceof CompanionChatError
            ? error.message
            : '이번에는 말소리를 알아듣지 못했어.',
      );
      setPhase('error');
    }
  }, [
    cancelPending, conversationAttribution.childId, conversationId, lessonId, logStep, logTurn, recorder, reportSttFailure,
    sceneId, send, storyPackage.storyId, tutorStudentId,
  ]);

  /** 말하기 - 그레텔이 말하는 중이면 끊고 바로 듣는다. 말이 끝나면(조용해지면) 저절로 멈춘다. */
  const startTalking = useCallback(async () => {
    primeResponseAudio();
    primeRecorderAudio();
    // 확인 단계에서 "다시 말하기"를 눌렀으면 마이크가 켜지는 사이 자동 전송이 끼어들지 않게 막는다.
    confirmSentRef.current = true;
    cancelPending();
    stopSpeaking();
    setErrorMessage(null);
    const seq = requestSeqRef.current;
    const listenSeq = listenSeqRef.current;
    const stillWanted = () => seq === requestSeqRef.current && listenSeq === listenSeqRef.current;
    if (recorder.permissionState !== 'granted') {
      const granted = await recorder.requestPermission();
      if (!stillWanted()) return;
      if (!granted) {
        setErrorMessage(recorder.error ?? '마이크를 쓸 수 없어. 글로 써 줄래?');
        setPhase('error');
        return;
      }
    }
    // 실시간 받아 적기 - 표 받기·연결은 마이크가 켜지는 동안 함께 한다(그 사이 소리는 모아 뒀다가 보낸다).
    const live =
      STT_STREAMING_ENABLED && sceneId
        ? startLiveTranscription({
            storyId: storyPackage.storyId,
            sceneId,
            sessionId: conversationId,
            childId: conversationAttribution.childId,
            tutorStudentId,
            lessonId,
            onPartial: (text) => {
              if (liveRef.current === live) setLivePartial(text);
            },
          })
        : null;
    liveRef.current = live;
    const discardLive = () => {
      if (liveRef.current === live) dropLive();
      else live?.abort();
    };
    try {
      await recorder.startRecording(
        live ? { onPcmFrame: live.push, onPcmUnavailable: () => live.abort() } : undefined,
      );
      // 마이크가 켜지는 사이 패널이 닫혔거나 가려졌거나 다른 입력이 시작됐으면 바로 끈다.
      if (!stillWanted()) {
        discardLive();
        void recorder.stopRecording();
        return;
      }
      setPhase('recording');
    } catch {
      discardLive();
      if (!stillWanted()) return;
      setErrorMessage(recorder.error ?? '녹음을 시작하지 못했어. 글로 써 줄래?');
      setPhase('error');
    }
  }, [
    cancelPending, conversationAttribution.childId, conversationId, dropLive, lessonId, recorder, sceneId, stopSpeaking,
    storyPackage.storyId, tutorStudentId,
  ]);

  // 듣는 중에 큰 마이크를 다시 누르면 여기로 온다(그만하기 버튼은 없다). 녹음 중이면 받아 적기로 넘기고,
  // 화면은 듣는 중인데 녹음기가 이미 꺼져 있으면 아이 차례로 돌려 마이크가 눌러도 반응 없는 채로 남지 않게 한다.
  const stopTalking = useCallback(() => {
    if (recorder.isRecording) {
      void transcribe();
      return;
    }
    if (phase === 'recording') setPhase('ready');
  }, [phase, recorder.isRecording, transcribe]);

  /**
   * 마이크를 켰는데 끝내 말이 없었다(Q-34 무응답) - 녹음은 보내지 않고 버린다. 질문 초대에서 아직 한 마디도
   * 안 했으면 질문을 건너뛰고 이야기를 이어 가고, 대화 중이었으면 아이 차례로 돌아간다.
   */
  const giveUpListening = useCallback(async () => {
    if (stoppingRef.current) return;
    if (mode === 'INVITE' && childTurnCountRef.current === 0) {
      await close('CONTINUE', 'no_speech_timeout');
      return;
    }
    cancelPending();
    if (recorder.isRecording) await recorder.stopRecording();
    setPhase('ready');
  }, [cancelPending, close, mode, recorder]);

  // 말한 뒤 조용해지면 저절로 끝내고, 7초 말이 없으면 다시 묻고, 그 뒤 7초도 없으면 포기한다(30초 상한 포함).
  // 패널이 닫히거나(초대가 끝남·닫기) 메뉴에 가려지면 듣기를 멈춘다: 단계는 렌더 중에 맞추고,
  // 녹음 끄기와 늦게 올 결과 버리기는 effect에서 한다. 자동 종료·무응답 타이머는 enabled가 꺼지며 정리된다.
  const listeningBlocked = !open || paused;
  if (listeningBlocked && phase === 'recording') {
    setPhase('ready');
  }
  useEffect(() => {
    if (!listeningBlocked) return;
    listenSeqRef.current += 1;
    // 중간 문장은 듣는 단계에서만 보이므로 지우지 않아도 된다(다음 말하기가 cancelPending으로 지운다).
    liveRef.current?.abort();
    liveRef.current = null;
    void recorder.stopRecording();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listeningBlocked]);

  const autoStop = useSpeechAutoStop(recorder, {
    enabled: phase === 'recording' && !listeningBlocked,
    onSpeechEnd: () => void transcribe(),
    onGiveUp: () => void giveUpListening(),
  });

  /**
   * 초대 카드의 [궁금한 거 물어보기] - 그레텔 패널을 질문 초대 모드로 열고, 초대 대사를 그레텔의 첫 말풍선으로
   * 둔다. 가정 세션은 누르자마자 듣기 시작한다(Q-34). 반 수업은 선생님이 "말하기"·"글로 쓰기"를 고른다.
   */
  const openInvite = useCallback(() => {
    if (!invitedAnchorId || open) return;
    primeResponseAudio();
    preloadFillers();
    resetSessionState();
    resetSessionRefs('INVITE');
    inviteChildSpokeRef.current = false;
    setMode('INVITE');
    setAnchorId(invitedAnchorId);
    setTurns([{ id: `invite-${invitedAnchorId}`, role: 'CHARACTER', text: activeQuestionPrompt, fixed: true }]);
    setOpen(true);
    const payload: StepMetadata = { entry_mode: 'INVITE', turn_kind: 'OPEN', anchor_id: invitedAnchorId };
    if (sceneId) payload.scene_id = sceneId;
    void trackStoryEvent('dialogue_step', payload);
    // 다음 틱에 시작한다 - 패널이 열린 뒤에 듣기 시작해야 "닫힌 패널은 듣지 않기" 가드에 걸리지 않는다.
    if (!lessonId) setTimeout(() => void startTalking(), 0);
  }, [activeQuestionPrompt, invitedAnchorId, lessonId, open, preloadFillers, resetSessionRefs, sceneId, startTalking, trackStoryEvent]);

  /**
   * 초대 카드의 [이어보기]를 눌렀을 때 - 패널을 열지 않고
   * 질문을 건너뛴다(대화 기록엔 INVITE_SKIPPED).
   */
  const skipInvite = useCallback(async (reason?: QuestionSkipReason) => {
    if (!invitedAnchorId) return;
    if (sceneId) {
      recordTurn({
        sceneId,
        visualId: visualAssetId,
        anchorId: invitedAnchorId,
        entryMode: 'INVITE',
        role: 'SYSTEM',
        event: 'INVITE_SKIPPED',
      });
    }
    await runtime.continueFromInvite(invitedAnchorId, reason);
  }, [invitedAnchorId, recordTurn, runtime, sceneId, visualAssetId]);

  // 질문 초대 카드는 아이가 마이크나 [이어보기]를 누를 때까지 그대로 둔다(QA 12-02).
  // 예전에는 10초 뒤 저절로 넘어갔는데, 아이가 생각하는 사이에 카드가 사라져 너무 빠르다는 의견이었다.

  const confirmTranscript = useCallback(() => {
    if (confirmSentRef.current) return;
    confirmSentRef.current = true;
    void send(draft, 'VOICE');
  }, [draft, send]);

  // ── 글로 쓰기 ─────────────────────────────────────────────

  const startTyping = useCallback(() => {
    cancelPending();
    stopSpeaking();
    if (recorder.isRecording) void recorder.stopRecording();
    setErrorMessage(null);
    // 받아 적은 문장을 고쳐 쓰는 거면 음성 입력으로 남기고(고쳐 씀 표시), 새로 쓰는 거면 글 입력이다.
    if (phase !== 'confirm') {
      setDraft('');
      sttDraftRef.current = null;
      lastSpeechMsRef.current = null;
      inputModeRef.current = 'TEXT';
    }
    setPhase('typing');
  }, [cancelPending, phase, recorder, stopSpeaking]);

  /** 글 입력은 한 번 누르면 바로 보낸다(Q-34 - 글 질문 이중 확인 제거). */
  const sendTyped = useCallback(() => {
    void send(draft, inputModeRef.current);
  }, [draft, send]);

  const cancelInput = useCallback(() => {
    if (recorder.isRecording) void recorder.stopRecording();
    cancelPending();
    setDraft('');
    setErrorMessage(null);
    setPhase('ready');
  }, [cancelPending, recorder]);

  // ── 도움 ──────────────────────────────────────────────────

  /**
   * 대화를 나눈 뒤의 도움 - 미리 쓴 도움 대사를 방향(hint)으로 보내 그레텔이 앞 대화에 이어지게 새로 말한다
   * (PM 피드백: 대화 중에 눌러도 처음 도움 멘트가 그대로 나왔다). 실패하면 false - 미리 쓴 대사로 돌아간다.
   * 도움 단계가 없으면(상시 대화 등) 자유 도움(total 0, hint 없음)으로 보낸다. 서버는 바로 앞 질문과 아이 답만 보고 돕는다.
   */
  const sayContextualHelp = useCallback(
    async (step: number) => {
      if (!sceneId) return false;
      const stepped = Boolean(anchorId) && helpSteps.length > 0;
      const seq = requestSeqRef.current;
      const controller = new AbortController();
      abortRef.current = controller;
      setPhase('thinking');
      const sentAt = Date.now();
      try {
        const prepared = await requestReply(
          {
            storyId: storyPackage.storyId,
            sceneId,
            conversationId,
            transcript: '도와줘',
            speakerId: character.speakerId,
            inputMode: 'TEXT',
            childId: conversationAttribution.childId,
            tutorStudentId,
            lessonId,
            history: turns.map(({ role, text }) => ({ role, text })),
            scene: buildDialogueScene(storyPackage, sceneId, heardClipId()),
            executedActions,
            anchorId,
            wrapUp: 'NONE',
            help: stepped
              ? { step, total: helpSteps.length, hint: helpSteps[step - 1] }
              : { step: Math.min(step, FREE_HELP_MAX_STEP), total: 0, hint: '' },
          },
          seq,
          controller,
        );
        if (!prepared || seq !== requestSeqRef.current) return true;
        const { reply } = prepared;
        lastReplyRef.current = reply.responseText;
        const played = await speakReply(prepared, seq);
        logTurn({
          role: 'CHARACTER',
          text: reply.responseText,
          latencyMs: prepared.shownAt - sentAt,
          characterSpeakerId: character.speakerId,
          replyKind: reply.dialogue.replyKind,
          replyAudioPlayed: played === true,
          helpStep: step,
          entryMode: 'HELP',
        });
        if (played !== null) setPhase('ready');
        return true;
      } catch {
        // 끊긴 요청이면 도움을 다시 말하지 않는다. 그 밖의 실패는 미리 쓴 대사로 돕는다.
        return controller.signal.aborted || seq !== requestSeqRef.current;
      }
    },
    [
      anchorId, character.speakerId, conversationAttribution.childId, conversationId, executedActions,
      heardClipId, helpSteps, lessonId, logTurn, requestReply, sceneId, speakReply, storyPackage, turns, tutorStudentId,
    ],
  );

  /**
   * 아이가 원할 때만 도움 대사를 한 단계씩 들려준다(시간이 지났다고 저절로 주지 않는다).
   * 단계를 다 써도 도와줘는 남는다(QA 12-03) - 그때부턴 마지막 단계를 방향으로 앞 대화에 이어 새로 돕는다.
   */
  const askHelp = useCallback(async (childLabel = '도와줘') => {
    cancelPending();
    stopSpeaking();
    // 아이가 누른 말을 아이 말풍선으로 먼저 보여 준 뒤 그레텔이 돕는다(대화처럼 읽히게). 기록엔 HELP 단계로 남는다.
    addTurn({ role: 'CHILD', text: childLabel });
    const press = helpStep + 1;
    setHelpStep(press);
    if (childTurnCountRef.current === 0) entryModeRef.current = 'HELP';
    if (!anchorId || helpSteps.length === 0) {
      // 미리 쓴 도움 대사가 없다(상시 대화 등). 처음부터 앞 대화에 맞춰 새로 돕는다(QA 12-11).
      logStep('HELP', { help_step: press });
      if (await sayContextualHelp(press)) return;
      await sayFixedLine('dialogue-free-help', FREE_HELP_LINE, press);
      return;
    }
    const step = helpStepForPress(press, helpSteps.length);
    logStep('HELP', { help_step: press });
    // 아이가 아직 아무 말도 안 했으면 이어 갈 맥락이 없다 - 미리 녹음한 도움 대사가 빠르고 정확하다.
    // 미리 쓴 대사를 이미 들려줬으면(다시 누름) 같은 말을 되풀이하지 않게 앞 대화에 이어 새로 돕는다.
    if ((childTurnCountRef.current > 0 || press > helpSteps.length) && (await sayContextualHelp(step))) return;
    await sayFixedLine(`dialogue-${anchorId}-help-${step}`, helpSteps[step - 1], step);
  }, [addTurn, anchorId, cancelPending, helpStep, helpSteps, logStep, sayContextualHelp, sayFixedLine, stopSpeaking]);

  /** 마지막 도움 단계에서 보여 주는 예시(C) - 고르면 바로 그 행동으로 이어 간다("예시 후 선택"). */
  const suggestions = helpStep >= helpSteps.length && helpSteps.length > 0 ? (inviteHelp?.suggestions ?? []) : [];

  // ── 행동 확인 ─────────────────────────────────────────────

  const runAction = useCallback(
    async (familyId: string, childMeaning: string, viaSuggestion: boolean, suggestionLabel?: string) => {
      cancelPending();
      stopSpeaking();
      if (recorder.isRecording) await recorder.stopRecording();
      logStep('CONFIRM', { family_id: familyId, via_suggestion: viaSuggestion, help_step: helpStep });
      logTurn({
        role: 'SYSTEM',
        event: 'ACTION_CONFIRMED',
        familyId,
        viaSuggestion,
        suggestionLabel: suggestionLabel ?? null,
        resultVisualId: storyPackage.branchIllustrationAssetId(familyId),
        ...(helpStep > 0 ? { helpStep } : {}),
      });
      inviteChildSpokeRef.current = true;
      setOpen(false);
      const confirmed = await runtime.confirmDialogueAction(familyId, childMeaning, { viaSuggestion, suggestionLabel });
      if (confirmed) return;
      // 런타임이 행동을 받지 않았다(이야기가 이미 다른 상태로 넘어갔거나, 이 지점에 없는 행동). 패널은 이미 닫혔으니
      // 그냥 두면 이야기가 질문 카드에 멈춘 채 남는다 - 실시간 분기를 못 만들 때처럼 이야기로 돌아간다.
      logStep('ERROR', { stage: 'ACTION', error_code: 'ACTION_REJECTED', family_id: familyId });
      reportClientError({
        kind: 'RUNTIME_FAILURE',
        message: `dialogue action rejected ${familyId}`,
        storyId: storyPackage.storyId,
        sceneId: sceneId ?? undefined,
      });
      await close('CONTINUE');
    },
    [cancelPending, close, helpStep, logStep, logTurn, recorder, runtime, sceneId, stopSpeaking, storyPackage],
  );

  /** 새 선택지 제안을 수락 - 대화를 닫고 런타임이 실시간 분기를 만들게 한다. 못 만들면 그냥 이야기로 돌아간다. */
  const runLiveBranch = useCallback(
    async (transcript: string, childMeaning: string) => {
      cancelPending();
      stopSpeaking();
      if (recorder.isRecording) await recorder.stopRecording();
      logStep('CONFIRM_NEW_BRANCH', { help_step: helpStep });
      inviteChildSpokeRef.current = true;
      setOpen(false);
      const started = await runtime.requestDialogueLiveBranch(transcript, childMeaning, conversationId);
      if (!started) await close('CONTINUE');
    },
    [cancelPending, close, conversationId, helpStep, logStep, recorder, runtime, stopSpeaking],
  );

  const acceptProposal = useCallback(() => {
    if (!proposal) return;
    if (proposal.kind === 'live') void runLiveBranch(proposal.transcript, proposal.childMeaning);
    else void runAction(proposal.familyId, proposal.childMeaning, false);
  }, [proposal, runAction, runLiveBranch]);

  const chooseSuggestion = useCallback(
    (familyId: string, label: string) => {
      void runAction(familyId, label, true, label);
    },
    [runAction],
  );

  /** 행동 제안·복귀 제안·도움 제안을 미루고 대화를 이어 간다. */
  const keepTalking = useCallback(() => {
    if (phase === 'suggest-return') setExtended(true);
    // 그레텔이 제안 답을 말하는 중에 눌렀으면(확인 카드는 말하는 동안에도 보인다) 말을 끊는다 - 끝난 뒤 다시
    // 제안 단계로 돌아가지 않게.
    if (phase === 'speaking') {
      cancelPending();
      stopSpeaking();
    }
    logStep('KEEP_TALKING', { reply_kind: phase });
    // 제안한 행동을 지금은 하지 않기로 함 - 제안과 실제 실행을 구분해 남긴다.
    if (proposal) {
      logTurn({ role: 'SYSTEM', event: 'ACTION_DECLINED', familyId: proposal.kind === 'family' ? proposal.familyId : null });
    }
    setProposal(null);
    setPhase('ready');
  }, [cancelPending, logStep, logTurn, phase, proposal, stopSpeaking]);

  // 이야기 화면을 떠나면 진행 중인 요청·음성을 멈춘다.
  useEffect(
    () => () => {
      abortRef.current?.abort();
      audioAbortRef.current?.abort();
      liveRef.current?.abort();
    },
    [],
  );

  const listenPrompt = autoStop.reprompted ? NO_SPEECH_REPROMPT_COPY : LISTEN_NOW_COPY;
  const meterPercent = Math.max(8, Math.min(100, (((recorder.meteringDb ?? -60) + 60) / 48) * 100));

  return {
    open,
    mode,
    anchorId,
    character,
    turns,
    phase,
    draft,
    setDraft: (value: string) => setDraft(value.slice(0, MAX_TEXT)),
    errorMessage,
    meterPercent,
    listenPrompt,
    livePartial,
    characterName,
    // 상시 대화(첫 '뭐가 궁금해?' 화면과 대화 중)에서도 도와줘를 쓸 수 있다(QA 12-11).
    canAskHelp: mode === 'CHAT' || mode === 'INVITE',
    helpStep,
    suggestions,
    // 행동 확인 카드 문구 - 아이에게 보이는 짧은 이름("잠깐 새 지켜보기")이 있으면 그것을, 없으면 행동 뜻 문장을 쓴다.
    // 뜻 문장("~지켜본다.")은 서버가 아이 말을 분류하는 기준이라 그대로 두고 화면에서만 바꾼다.
    proposalLabel: proposal
      ? proposal.kind === 'live'
        ? proposal.childMeaning
        : (inviteHelp?.suggestions?.find((suggestion) => suggestion.familyId === proposal.familyId)?.label
          ?? storyPackage.manifest.fallbackFamilies.find((family) => family.id === proposal.familyId)?.meaning
          ?? null)
      : null,
    openChat,
    openInvite,
    skipInvite,
    close,
    startTalking,
    stopTalking,
    confirmTranscript,
    startTyping,
    sendTyped,
    cancelInput,
    askHelp,
    acceptProposal,
    chooseSuggestion,
    keepTalking,
    stopSpeaking,
    replayLastLine,
    // 반 수업이 아닐 때만 보여 준다(반 수업은 늘 선생님 입력).
    canMarkGuardianProxy: !lessonId,
    guardianProxy,
    setGuardianProxy,
  };
}

export type UseDialogue = ReturnType<typeof useDialogue>;
export type { CompanionReplyKind };
