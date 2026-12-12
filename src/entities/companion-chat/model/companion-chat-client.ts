import { learningRequest, rememberLearning, parseLearning, type LearningState } from '@/extensions/qstory-learning/learning-session';
import { apiBaseUrl } from '@/shared/config';
import { authorizationHeader } from '@/shared/api';
import type { BufferedResponseAudio } from '@/shared/lib';

export type CompanionChatSafetyMode = 'ANSWER' | 'GENTLE_REDIRECT';
/** STT의 식별자 계약에 맞춰 밑줄 대신 하이픈을 쓴다. */
export const PRE_READING_SCENE_ID = 'PRE-READING';

/**
 * 질문 초대 시도 장면(서버 스위치 QSTORY_TRY_AND_FAIL_ENABLED):
 * - TRY_FAIL: 아이가 낸 준비되지 않은 행동(창문으로 나가자, 몰래 가져가자 등)을 해 보다가 막히는 장면을 시작했다 -
 *   dialogue.attempt.scene(내레이터·인물 줄)을 먼저 들려준 뒤 그레텔이 그 상황에서 묻는다(responseText).
 * - ATTEMPT_END: 시도 장면을 마치고 "다른 방법을 찾아보자"며 원래 질문 지점으로 돌아왔다.
 * 이야기 진행은 어느 쪽도 바꾸지 않는다.
 */
export type CompanionReplyKind =
  | 'ANSWER'
  | 'EMPATHY'
  | 'WAIT'
  | 'CLOSE'
  | 'REDIRECT'
  | 'TRY_FAIL'
  | 'ATTEMPT_END'
  // 아이가 준비된 행동에 없는, 해 볼 만한 계획을 냈다 - 그레텔이 '그럼 그렇게 해 볼까?'라고 물었고, 수락하면 새 선택지를 만든다.
  | 'NEW_BRANCH';

/** 시도 장면 한 줄 - 내레이터 줄은 내레이터 목소리, 인물 줄은 그 인물 목소리로 읽는다. */
export type AttemptSceneLine = { speakerId: string; text: string };

/**
 * TRY_FAIL 답에만 - 장면 줄과 장면 안에서 아이가 말할 수 있는 횟수(서버 설정), 막힌 줄에서 보여 줄 배경 그림(요청에 실은
 * 후보 중 하나, 맞는 그림이 없거나 예전 서버면 null).
 */
export type CompanionAttemptStart = {
  scene: AttemptSceneLine[];
  maxTurns: number;
  backdropAssetId: string | null;
  /** 아이 말대로 실시간으로 만드는 막힌 그림의 작업 id(GET /v1/realtime-images/{id}) - 상한에 닿았거나 꺼져 있으면 null. */
  imageJobId: string | null;
};

/** Q-31 대화 표시 - 종료·도움·행동 확인 단계를 정하는 데 쓴다. 예전 서버면 기본값으로 채운다. */
export type CompanionDialogueSignal = {
  replyKind: CompanionReplyKind;
  childWantsToEnd: boolean;
  childMeaning: string;
  asksForHelp: boolean;
  /** 질문 초대에서 아이가 제안한 준비된 행동(뜻 확인 전). */
  proposedActionFamilyId: string | null;
  /** TRY_FAIL일 때만. */
  attempt?: CompanionAttemptStart;
  /** NEW_BRANCH일 때만 - 아이가 수락하면 이 말(transcript)로 실시간 분기를 만든다. meaning은 아이 말의 뜻(확인 카드 문구). */
  newBranch?: { transcript: string; meaning: string };
  /** 동화작가 활동에서 아이 답으로 그리기 시작한 그림의 작업 id(GET /v1/realtime-images/{id}). 그리지 않는 턴이면 없다. */
  imageJobId?: string;
  /** 받아 적은 아이 말을 맞춤법·띄어쓰기·끝 문장부호만 다듬은 글. 화면 말풍선에만 쓴다. 고칠 게 없으면 없다. */
  childTextCorrected?: string;
};

export type CompanionChatReply = {
  learning?: LearningState;
  /** 독서 전 전용 응답인지 확인한다. 구버전 서버의 등장인물 답은 사용하지 않는다. */
  activity?: 'PRE_READING' | 'ROBOT' | 'REPORTER' | 'AUTHOR';
  responseText: string;
  safetyMode: CompanionChatSafetyMode;
  audio: BufferedResponseAudio | null;
  /** deferAudio로 보냈더니 서버가 음성 없이 글만 먼저 돌려줬다 - 음성은 따로 받는다(fetchLineNarration). */
  audioDeferred: boolean;
  /** 음성을 미뤘을 때 서버가 읽었을 목소리(캐스트 speakerId). 이 목소리로 음성을 따로 받는다. 예전 서버면 없다. */
  deferredSpeakerId?: string;
  dialogue: CompanionDialogueSignal;
  /**
   * 서버가 LLM 실패 대신 돌려준 준비된 한 줄이면 그 실패 코드(예: SPEECH_PIPELINE_FAILED). 보통 답처럼 보여 주되
   * 운영 지표(dialogue_step REPLY fallback_code)에 남긴다. 평소엔 null.
   */
  fallbackCode: string | null;
};

/**
 * 스트리밍으로 답 문장은 이미 받아 보여 줬는데 마지막 줄(태그·replyKind)이 실패했을 때 쓰는 답 - 보인 문장은 지우지
 * 않고, 대화 표시는 평범한 답(아이 차례로 돌아감)으로 둔다.
 */
export function textOnlyCompanionReply(responseText: string): CompanionChatReply {
  return {
    responseText,
    safetyMode: 'ANSWER',
    audio: null,
    audioDeferred: true,
    dialogue: { replyKind: 'ANSWER', childWantsToEnd: false, childMeaning: '', asksForHelp: false, proposedActionFamilyId: null },
    fallbackCode: null,
  };
}

/** 그레텔 대화가 한 턴마다 같이 보내는 맥락(BE DialogueInput). 모두 선택. */
export type CompanionDialogueContext = {
  /** sceneId는 아이가 고른 장면. 동화작가는 서버가 이 장면 삽화를 답마다 그리는 그림의 참고로 쓴다. */
  workshop?: { topic: string; notes: string[]; sceneId?: string };
  robot?: { topic: 'APPEARANCE' | 'JOB' | 'REASON'; notes: string[] };
  activity?: 'PRE_READING' | 'ROBOT' | 'REPORTER' | 'AUTHOR';
  history?: { role: 'CHILD' | 'CHARACTER'; text: string }[];
  scene?: { title: string; storySoFar: string[]; recentLines: string[]; visual: string } | null;
  executedActions?: string[];
  /** 질문 초대 중이면 그 앵커 id. */
  anchorId?: string | null;
  wrapUp?: 'NONE' | 'SUGGEST_RETURN' | 'CLOSE';
  /**
   * 질문 초대에서 "도와줘"를 눌렀을 때만 - 이번 도움 단계와 그 단계의 미리 쓴 도움 대사. 그레텔은 이 대사를
   * 방향으로 삼아 앞 대화에 이어지게 새로 말한다(BE DialogueInput.Help).
   */
  help?: { step: number; total: number; hint: string };
  /**
   * 질문 초대 시도 장면 상태(BE DialogueInput.Attempt) - 이 질문 지점에서 이미 만든 시도 장면 수와, 지금 장면 안이면
   * 그 장면(해 본 것, 장면 글, 이번 말이 장면 안 몇 번째인지).
   */
  attempt?: {
    tried: number;
    active: { tried: string; scene: string; turn: number } | null;
    /** 새 시도 장면을 만들 수 있을 때만 - 이 질문 지점의 배경 그림 후보(그림 id와 막힌 모습). 서버가 그중 하나를 고른다. */
    backdrops?: { id: string; description: string }[];
  };
  /** true면 서버가 음성을 만들지 않고 글 답만 바로 돌려준다 - 말풍선을 먼저 띄우려고(음성이 기다림의 대부분). */
  deferAudio?: boolean;
  /**
   * deferAudio와 함께 true면 서버가 답 문장을 먼저 한 줄로 보낸다(NDJSON) - 답의 나머지(태그·replyKind)를 기다리지
   * 않고 말풍선과 음성 요청을 시작하려고. 서버가 스트리밍을 꺼 두었으면 평소처럼 JSON 하나가 온다.
   */
  stream?: boolean;
};

/**
 * shared/api의 requestJson()을 쓰지 않는다 - 이 엔드포인트는 실패를 HTTP 200 + {ok:false} 봉투로도
 * 돌려주고 retryable을 함께 실어 보내서, 아래 readBody()가 직접 판별한다.
 */
export class CompanionChatError extends Error {
  constructor(
    message: string,
    public readonly code?: string,
    public readonly retryable?: boolean,
  ) {
    super(message);
  }
}

/**
 * 요청 상한(서버 429 - 보안 점검 M1)에 걸렸을 때 그레텔이 하는 짧은 말. 글로만 보여 주고 기기 음성으로 읽지 않는다
 * (목소리가 달라지고, 음성을 또 만들면 같은 상한에 걸린다).
 */
export const RATE_LIMITED_CHILD_COPY = '큐돌이가 잠깐 쉬고 있어. 잠시 후에 다시 말해 줘.';

export function isRateLimitedError(error: unknown): boolean {
  return (
    error instanceof CompanionChatError &&
    (error.code === 'RATE_LIMITED' || error.code === 'COMPANION_CHAT_RATE_LIMITED')
  );
}

type FailureEnvelope = {
  ok?: boolean;
  failure?: { code?: string; retryable?: boolean; safeDetail?: string };
};

/**
 * 컴패니언 챗 백엔드(CompanionChatPipelineService)는 STT·LLM 실패를 HTTP 오류가 아니라
 * HTTP 200 + {ok:false, failure:{code, stage, retryable, safeDetail}} 봉투로 돌려준다 -
 * /v1/transcriptions·/v1/questions/route가 쓰는 것과 같은 관례다. 그래서 response.ok만 보면
 * 실패 본문을 성공 응답으로 읽게 되므로, 상태 코드와 무관하게 본문의 ok를 먼저 확인한다.
 * 프록시/게이트웨이가 JSON이 아닌 오류 페이지(502/503 등)를 돌려줄 수 있으니 response.json()이
 * 원시 SyntaxError를 던지지 않도록 감싼다 (다른 API client들의 request<T>()가 이미 하는 것과 같은 방어).
 */
async function readBody<T extends FailureEnvelope>(
  response: Response,
  fallbackMessage: string,
): Promise<T> {
  let body: T | undefined;
  try {
    body = (await response.json()) as T;
  } catch {
    // 실패 응답 본문을 읽지 못하면 아래 기본 메시지로 대체한다.
  }
  if (!response.ok || !body || body.ok === false) {
    const failure = body?.failure;
    throw new CompanionChatError(
      failure?.safeDetail ?? fallbackMessage,
      failure?.code,
      failure?.retryable,
    );
  }
  return body;
}

async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const chunkSize = 0x8000;
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

/**
 * 백엔드 대화 원장(conversation_record) 귀속용 선택 식별자 - 질문 파이프라인의
 * ConversationAttributionInput과 같은 뜻. 없으면 익명으로 기록된다.
 */
export type CompanionChatAttribution = {
  childId?: string;
  tutorStudentId?: string;
  lessonId?: string;
};

/**
 * base64 업로드 방식이다 - apiBaseUrl은 항상
 * same-origin 프록시 경로라 raw binary 업로드가 필요 없다. 컴패니언 챗에는 anchor/questionRound가
 * 없어 전용 엔드포인트를 쓰고, 텍스트만 돌려받는다.
 */
export async function transcribeCompanionChatAudio(
  input: { storyId: string; sceneId: string; audioBlob: Blob; mimeType: string; sessionId?: string } & CompanionChatAttribution,
  signal?: AbortSignal,
): Promise<string> {
  if (!apiBaseUrl) {
    throw new CompanionChatError('VITE_QSTORY_API_URL is not configured.');
  }
  const response = await fetch(`${apiBaseUrl}/v1/companion-chat/transcriptions/base64`, {
    method: 'POST',
    signal,
    headers: { 'content-type': 'application/json', ...authorizationHeader() },
    body: JSON.stringify({
      audioBase64: await blobToBase64(input.audioBlob),
      mimeType: input.mimeType,
      storyId: input.storyId,
      sceneId: input.sceneId,
      sessionId: input.sessionId,
      childId: input.childId,
      tutorStudentId: input.tutorStudentId,
      lessonId: input.lessonId,
    }),
  });

  const body = await readBody<FailureEnvelope & { transcript?: string }>(
    response,
    '지금은 목소리를 인식하지 못했어요.',
  );
  if (!body.transcript) {
    throw new CompanionChatError('이번에는 말소리를 문장으로 확인하지 못했어요.');
  }
  return body.transcript;
}

type CompanionChatBody = FailureEnvelope & {
  learning?: LearningState;
  activity?: 'PRE_READING' | 'ROBOT' | 'REPORTER' | 'AUTHOR';
  responseText: string;
  safety: { mode: CompanionChatSafetyMode };
  audio?: { mimeType: string; dataBase64: string };
  audioDeferred?: boolean;
  speakerId?: string;
  dialogue?: Partial<CompanionDialogueSignal>;
  /** LLM 실패를 준비된 한 줄로 대신했을 때 - 어떤 실패였는지. */
  fallback?: { code?: string; stage?: string };
};

const REPLY_FAILED_COPY = '지금은 대답을 준비하지 못했어요.';

/**
 * 스트리밍 응답(NDJSON)을 읽는다 - {type:'text'} 줄은 onText로 바로 넘기고, 마지막 줄({type:'result', ...})이
 * 평소 응답 본문이다. 실패도 마지막 줄의 ok:false로 온다.
 */
async function readStreamedBody(
  response: Response,
  onText: ((responseText: string) => void) | undefined,
): Promise<CompanionChatBody> {
  if (!response.ok || !response.body) {
    return readBody<CompanionChatBody>(response, REPLY_FAILED_COPY);
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffered = '';
  let last: (CompanionChatBody & { type?: string }) | null = null;
  const take = (line: string) => {
    if (!line.trim()) return;
    let parsed: (CompanionChatBody & { type?: string; responseText?: string }) | null = null;
    try {
      parsed = JSON.parse(line) as CompanionChatBody & { type?: string };
    } catch {
      return;
    }
    if (parsed.type === 'text') {
      if (typeof parsed.responseText === 'string' && parsed.responseText) onText?.(parsed.responseText);
      return;
    }
    last = parsed;
  };
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffered += decoder.decode(value, { stream: true });
    let newline = buffered.indexOf('\n');
    while (newline >= 0) {
      take(buffered.slice(0, newline));
      buffered = buffered.slice(newline + 1);
      newline = buffered.indexOf('\n');
    }
  }
  take(buffered + decoder.decode());
  const body = last as (CompanionChatBody & { type?: string }) | null;
  if (!body || body.ok === false || typeof body.responseText !== 'string') {
    const failure = body?.failure;
    throw new CompanionChatError(failure?.safeDetail ?? REPLY_FAILED_COPY, failure?.code, failure?.retryable);
  }
  return body;
}

/**
 * @param onText stream:true일 때 서버가 답 문장을 먼저 보내면 한 번 불린다(최종 답과 같은 문장). 스트리밍이 아니면
 *               불리지 않는다 - 호출부는 반환된 responseText로 말풍선을 띄운다.
 */
export async function sendCompanionChatMessage(
  input: {
    storyId: string;
    sceneId: string;
    conversationId: string;
    transcript: string;
    /**
     * 아이가 대화 중인 캐릭터(companion-character.ts가 고른 헨젤/그레텔의 speakerId). 백엔드는 이
     * 값으로 story_persona(personas.yaml 임포트본)의 페르소나와 TTS 보이스를 고르므로, 화면의
     * 아바타와 답변의 말투·목소리가 같은 인물이 된다. 안 보내면 백엔드가 장면의 앵커 화자나
     * 내레이터로 정한다.
     */
    speakerId?: string;
    /** VOICE = 방금 STT로 받아 적은 문장을 그대로 보냄, TEXT = 글로 입력. */
    inputMode?: 'VOICE' | 'TEXT';
  } & CompanionChatAttribution & CompanionDialogueContext,
  signal?: AbortSignal,
  onText?: (responseText: string) => void,
): Promise<CompanionChatReply> {
  if (!apiBaseUrl) {
    throw new CompanionChatError('VITE_QSTORY_API_URL is not configured.');
  }
  const response = await fetch(`${apiBaseUrl}/v1/companion-chat/messages`, {
    method: 'POST',
    signal,
    headers: { 'content-type': 'application/json', ...authorizationHeader() },
    body: JSON.stringify({ ...input, ...learningRequest(input) }),
  });
  const reply = await readCompanionReply(response, onText);
  if (!signal?.aborted) rememberLearning(input, reply.learning);
  return reply;
}

/** 답 응답 읽기 - 스트리밍(NDJSON)이면 답 문장 줄을 onText로 먼저 넘기고, 아니면 평소 JSON 하나. */
export async function readCompanionReply(
  response: Response,
  onText?: (responseText: string) => void,
): Promise<CompanionChatReply> {
  const streamed = (response.headers.get('content-type') ?? '').includes('application/x-ndjson');
  const body = streamed
    ? await readStreamedBody(response, onText)
    : await readBody<CompanionChatBody>(response, REPLY_FAILED_COPY);
  return {
    ...(parseLearning(body.learning) ? { learning: parseLearning(body.learning) } : {}),
    ...(body.activity === 'PRE_READING' || body.activity === 'ROBOT' || body.activity === 'REPORTER' || body.activity === 'AUTHOR' ? { activity: body.activity } : {}),
    responseText: body.responseText,
    safetyMode: body.safety.mode,
    audio: body.audio ? { mimeType: body.audio.mimeType, dataBase64: body.audio.dataBase64 } : null,
    // 예전 서버는 deferAudio를 모르고 음성을 같이 보낸다 - 그때는 false라 그 음성을 그대로 쓴다.
    audioDeferred: body.audioDeferred === true && !body.audio,
    ...(body.audioDeferred === true && !body.audio && typeof body.speakerId === 'string' && body.speakerId.trim()
      ? { deferredSpeakerId: body.speakerId.trim() } : {}),
    dialogue: {
      replyKind: body.dialogue?.replyKind ?? (body.safety.mode === 'GENTLE_REDIRECT' ? 'REDIRECT' : 'ANSWER'),
      childWantsToEnd: body.dialogue?.childWantsToEnd ?? false,
      childMeaning: body.dialogue?.childMeaning ?? '',
      asksForHelp: body.dialogue?.asksForHelp ?? false,
      proposedActionFamilyId: body.dialogue?.proposedActionFamilyId ?? null,
      ...attemptOf(body.dialogue?.attempt),
      ...newBranchOf(body.dialogue?.newBranch),
      ...(typeof body.dialogue?.imageJobId === 'string' && body.dialogue.imageJobId.trim()
        ? { imageJobId: body.dialogue.imageJobId.trim() } : {}),
      ...(typeof body.dialogue?.childTextCorrected === 'string' && body.dialogue.childTextCorrected.trim()
        ? { childTextCorrected: body.dialogue.childTextCorrected.trim() } : {}),
    },
    fallbackCode: typeof body.fallback?.code === 'string' && body.fallback.code ? body.fallback.code : null,
  };
}

/** 새 선택지 제안 정보 - transcript가 없으면(예전 서버) 제안으로 보지 않는다. */
function newBranchOf(value: unknown): { newBranch?: { transcript: string; meaning: string } } {
  if (!value || typeof value !== 'object') return {};
  const raw = value as { transcript?: unknown; meaning?: unknown };
  if (typeof raw.transcript !== 'string' || !raw.transcript.trim()) return {};
  return { newBranch: { transcript: raw.transcript, meaning: typeof raw.meaning === 'string' ? raw.meaning : '' } };
}

/** 시도 장면 시작 정보 - 형식이 어긋난 줄은 버린다. 장면 줄이 없어도 시작은 한다(그레텔 말로 이어 간다). */
function attemptOf(value: unknown): { attempt?: CompanionAttemptStart } {
  if (!value || typeof value !== 'object') return {};
  const raw = value as { scene?: unknown; maxTurns?: unknown; backdropAssetId?: unknown; imageJobId?: unknown };
  const scene = Array.isArray(raw.scene)
    ? raw.scene.filter(
        (line): line is AttemptSceneLine =>
          Boolean(line) &&
          typeof (line as AttemptSceneLine).speakerId === 'string' &&
          typeof (line as AttemptSceneLine).text === 'string' &&
          (line as AttemptSceneLine).text.trim().length > 0,
      )
    : [];
  const maxTurns = typeof raw.maxTurns === 'number' && raw.maxTurns >= 1 ? Math.floor(raw.maxTurns) : 4;
  const backdropAssetId =
    typeof raw.backdropAssetId === 'string' && raw.backdropAssetId.trim() ? raw.backdropAssetId.trim() : null;
  const imageJobId = typeof raw.imageJobId === 'string' && raw.imageJobId.trim() ? raw.imageJobId.trim() : null;
  return { attempt: { scene, maxTurns, backdropAssetId, imageJobId } };
}
