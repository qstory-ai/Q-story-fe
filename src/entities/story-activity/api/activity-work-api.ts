import { activityNoteContext } from './activity-note-context';
import { dialogueAgeBand } from '@/extensions/qstory-learning/learning-session';
import { parseIssuedCredential, type CredentialTemplates, type IssuedCredential } from '@/entities/credential';
import { authorizationHeader } from '@/shared/api';
import { parseActivityContent, type ActivityContent } from '../model/activity-copy';
import { apiBaseUrl } from '@/shared/config';

export type WorkActivity = 'REPORTER' | 'AUTHOR' | 'ROBOT';

/**
 * 후속 활동에서 큐돌이가 하는 말(안내, 질문, 읽어 주기)을 읽을 목소리.
 * 서버가 알려 준 안내자(guideId, 큐돌이 펜리르)를 먼저 쓴다. 인터뷰 대상 목록에는 큐돌이가 없어서
 * 예전에는 내레이터로 읽혔다. guideId가 없는 예전 서버는 -GUIDE 인물, 그것도 없으면 내레이터다.
 */
export function activityGuideVoice(context: Pick<ActivityContext, 'narratorId' | 'characters' | 'guideId'> | null | undefined): string | null {
  if (!context) return null;
  return context.guideId || context.characters.find((person) => person.id.endsWith('-GUIDE'))?.id || context.narratorId || null;
}
export type ActivityContext = {
  title: string; coverImageUrl: string | null; narratorId: string; activities: string[];
  /** 이야기 밖 안내자 큐돌이의 speakerId. 안내자가 없는 이야기와 예전 서버는 없다. */
  guideId?: string | null;
  /** intro는 인물 고르기 카드의 한 줄 소개(BE 117). 예전 서버나 소개가 없는 인물은 없다. */
  characters: { id: string; name: string; intro?: string | null }[];
  /** imageUrl은 장면 원래 삽화. 동화작가 그림을 기다리는 동안 흐리게 깔아 둔다(예전 서버·삽화 없는 장면은 없음). */
  scenes: { id: string; title: string; imageUrl?: string | null }[];
  /** 직업별 자격증 템플릿(BE 110). 예전 서버는 없다. 화면은 credentialTemplate으로 꺼내 쓰고 없으면 코드 문구로 그린다. */
  credentials?: CredentialTemplates;
  /** 활동 문구(BE 108 · 111). 화면은 mergeCopy로 기본 문구 위에 얹는다. */
  content?: ActivityContent;
};
/** 꼬마 기자단 신문 지면. 서버가 대화 원장의 인터뷰로 AI에 만들게 한 값이고 activity_work에 같이 남는다. */
export type ReporterPaper = {
  guestId: string; guestName: string; caption: string; sectionLabel: string;
  interviews: { question: string; answer: string }[]; thought: string; editorComment: string;
  articleNumber: number; articleLabel: string;
};
/** id는 서버 activity_work 행. */
/** credential은 이 작품으로 받은 자격증. 예전 서버나 발급 실패면 없다. */
/** panels는 동화작가 그림책 컷. turn이 null이면 이어 간 원작 장면, 숫자면 아이가 확인한 생각 번호(0부터). 예전 서버는 없다. */
export type AuthorPanel = { turn: number | null; text: string; imageUrl?: string };
export type ActivityWork = { id?: string; title: string; body: string; imageJobId: string | null; imageUrl?: string; paper?: ReporterPaper; credential?: IssuedCredential;
  panels?: AuthorPanel[] };
/** 원장에 남길 때 함께 보내는 선택 값. */
export type ActivityRecordAttribution = { childId?: string; tutorStudentId?: string; lessonId?: string };
/** owner는 자격증 이름 칸(예: 아름 기자). 40자 이내. */
export type ActivityWorkExtra = ActivityRecordAttribution & { selection?: string; thought?: string; owner?: string; readingSessionId?: string };

export async function activityRequest<T>(path: string, signal: AbortSignal, input?: unknown): Promise<T> {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    signal, method: input === undefined ? 'GET' : 'POST',
    headers: { 'content-type': 'application/json', ...authorizationHeader() },
    ...(input === undefined ? {} : { body: JSON.stringify(input) }),
  });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body || body.ok === false) {
    const rateLimited = response.status === 429 || body?.failure?.code === 'RATE_LIMITED';
    // 요청 상한(429)의 서버 문구는 이야기와 상관없이 「그레텔이 잠깐 쉬고 있어」였다(QA 12-15). 활동 화면에서는 어느 책에서나 맞는 말로 바꾼다.
    const message = rateLimited ? ACTIVITY_RATE_LIMITED_COPY : body?.failure?.safeDetail ?? '연결하지 못했어. 잠시 뒤 다시 시도해 줘.';
    throw new ActivityRequestError(message, response.status, retryAfterMs(response.headers.get('retry-after')));
  }
  return body as T;
}

/** 활동 요청이 요청 상한(429)에 걸렸을 때 아이에게 보이는 말. 특정 인물 이름을 쓰지 않는다. */
export const ACTIVITY_RATE_LIMITED_COPY = '큐돌이가 잠깐 숨을 고르고 있어. 조금 뒤에 다시 해 줘.';

/** 활동 API 실패. status는 HTTP 상태(429면 요청 상한), retryAfterMs는 서버가 알려 준 기다릴 시간이다. */
export class ActivityRequestError extends Error {
  constructor(message: string, readonly status: number, readonly retryAfterMs: number | null = null) {
    super(message);
    this.name = 'ActivityRequestError';
  }
}

export function retryAfterMs(header: string | null): number | null {
  if (!header) return null;
  const seconds = Number(header.trim());
  if (Number.isFinite(seconds) && seconds >= 0) return Math.round(seconds * 1000);
  const at = Date.parse(header);
  return Number.isNaN(at) ? null : Math.max(0, at - Date.now());
}

/**
 * 실패한 요청을 다시 보내기 전에 기다릴 시간. 요청 상한(429)이면 서버가 말한 시간, 없으면 1.5초부터 두 배씩(최대 8초) 기다린다.
 * 그 밖의 실패는 첫 번째만 잠깐 기다려 다시 보내고, 더 보내지 않는다(null).
 */
export function activityRetryDelay(failure: unknown, attempt: number): number | null {
  if (failure instanceof ActivityRequestError && failure.status === 429) {
    if (attempt >= 4) return null;
    return Math.min(failure.retryAfterMs ?? 1500 * 2 ** attempt, 8000);
  }
  return attempt === 0 ? 400 : null;
}

export async function getActivityContext(storyId: string, signal: AbortSignal) {
  const context = await activityRequest<ActivityContext>(`/v1/stories/${encodeURIComponent(storyId)}/activity-context`, signal);
  if (!context.title || !context.narratorId || !Array.isArray(context.activities) || !Array.isArray(context.characters) || !Array.isArray(context.scenes)) throw new Error('이야기 정보를 확인하지 못했어.');
  return { ...context, content: parseActivityContent(context.content) };
}
export async function generateActivityWork(storyId: string, activity: WorkActivity, notes: string[], sessionId: string, signal: AbortSignal, extra: ActivityWorkExtra = {}) {
  const work = await activityRequest<ActivityWork>(`/v1/stories/${encodeURIComponent(storyId)}/activity-results`, signal, { activity, notes: activityNoteContext(notes), sessionId, ...extra });
  if (!work.title?.trim() || !work.body?.trim()) throw new Error('활동 결과를 확인하지 못했어. 다시 만들어 줘.');
  // 형식이 틀린 자격증은 버린다. 화면이 코드 문구로 그린다.
  return { ...work, credential: parseIssuedCredential(work.credential) ?? undefined, panels: parseAuthorPanels(work.panels) };
}

/** 동화작가 시작 계획. 서버가 읽기 대화에서 이어 갈 장면을 고르고 첫 말(recap)과 첫 질문을 만든다. 기록이 없으면 이야기 마지막 뒤. */
export type AuthorPlan = { sceneId: string; sceneTitle: string; imageUrl: string | null; recap: string; question: string; fromReading: boolean };
export type AuthorPlanInput = { readingSessionId?: string; betaSessionId?: string; childId?: string; tutorStudentId?: string };
export async function getAuthorPlan(storyId: string, input: AuthorPlanInput, signal: AbortSignal): Promise<AuthorPlan> {
  const plan = await activityRequest<AuthorPlan & { version?: string }>(`/v1/stories/${encodeURIComponent(storyId)}/author-plan`, signal, input);
  // 서버는 프롬프트를 고치면 버전 숫자를 올린다(12-02에 V2). 숫자까지 맞추면 그때부터 계획을 늘 버려 기본 흐름만 나왔다(QA 12-13).
  if (!/^AUTHOR_PLAN_V\d+$/.test(plan.version ?? '') || !plan.sceneId || !plan.recap?.trim() || !plan.question?.trim()) throw new Error('이어 갈 장면을 고르지 못했어.');
  return { sceneId: plan.sceneId, sceneTitle: plan.sceneTitle || '이야기의 마지막 뒤', imageUrl: plan.imageUrl ?? null,
    recap: plan.recap.trim(), question: plan.question.trim(), fromReading: Boolean(plan.fromReading) };
}
/** 서버가 준 컷만 남긴다. 형식이 틀리면 버리고 화면은 예전처럼 글로 보여 준다. */
export function parseAuthorPanels(value: unknown): AuthorPanel[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const panels = value.flatMap((item): AuthorPanel[] => {
    if (!item || typeof item !== 'object') return [];
    const { turn, text } = item as { turn?: unknown; text?: unknown };
    if (typeof text !== 'string' || !text.trim()) return [];
    if (turn === null || turn === undefined) return [{ turn: null, text: text.trim() }];
    return typeof turn === 'number' && Number.isInteger(turn) && turn >= 0 ? [{ turn, text: text.trim() }] : [];
  });
  return panels.length ? panels : undefined;
}

export type ActivityMailStatus = 'NONE' | 'PENDING' | 'SENT' | 'FAILED' | 'SKIPPED';
/**
 * 활동 마치기. 서버는 세션(activity_session)을 마친 것으로 두고, 꼬마 기자단이면 마지막 기사를 PDF로 만들어
 * 보호자 메일로 보낸다. 받는 사람은 서버가 계정 연결로 정한다. 같은 기사는 한 번만 간다.
 */
export async function finishActivitySession(sessionId: string, signal: AbortSignal) {
  const result = await activityRequest<{ mail?: ActivityMailStatus }>(`/v1/activity-sessions/${encodeURIComponent(sessionId)}/finish`, signal, {});
  return result.mail ?? 'NONE';
}

export type QuestionActivity = WorkActivity | 'PRE_READING';
export type ActivityQuestionInput = ActivityRecordAttribution & {
  activity: QuestionActivity; topic: string; selection?: string; notes: string[]; previousQuestions: string[]; sessionId?: string;
};
export type GeneratedActivityQuestion = {
  question: string;
  /** 서버가 알려 주는 큐돌이 목소리(이야기의 내레이터 캐스트). 예전 서버는 보내지 않는다. */
  speakerId: string | null;
};

export async function generateActivityQuestion(storyId: string, input: ActivityQuestionInput, signal: AbortSignal): Promise<GeneratedActivityQuestion> {
  const result = await activityRequest<{ question: string; version: string; speakerId?: unknown }>(`/v1/stories/${encodeURIComponent(storyId)}/activity-questions`, signal, { ...input, ageBand: dialogueAgeBand(input) });
  if (result.version !== 'QDORI_QUESTION_V1' || typeof result.question !== 'string' || !result.question.trim() || result.question.length > 240)
    throw new Error('질문을 확인하지 못했어. 다시 해 보거나 하고 싶은 말을 먼저 들려줘.');
  const speakerId = typeof result.speakerId === 'string' && result.speakerId.trim() ? result.speakerId.trim() : null;
  return { question: result.question.trim(), speakerId };
}

/** 꼬마 기자단 힌트. 서버가 이 세션에서 이미 한 질문을 원장에서 읽고 겹치지 않는 예시 질문을 AI로 만든다. */
export async function generateReporterHints(storyId: string, selection: string, sessionId: string, signal: AbortSignal, angle?: string): Promise<string[]> {
  const result = await activityRequest<{ hints: unknown; version: string }>(`/v1/stories/${encodeURIComponent(storyId)}/activity-hints`, signal,
    { activity: 'REPORTER', selection, sessionId, angle: angle?.trim().slice(0, 240) });
  const hints = Array.isArray(result.hints) ? result.hints.filter((hint): hint is string => typeof hint === 'string' && Boolean(hint.trim())) : [];
  if (!hints.length) throw new Error('힌트를 준비하지 못했어. 궁금한 걸 그대로 물어봐도 좋아.');
  return hints.slice(0, 2).map(hint => hint.trim());
}

/** 로봇 만들기 도와줘 큐돌이. 지금 질문과 설계 노트를 보고 서버가 대답 예시 두 개를 만든다. AI가 실패하면 서버가 기본 예시를 준다. */
export type RobotHintInput = ActivityRecordAttribution & { topic: 'APPEARANCE' | 'JOB' | 'REASON'; question: string; notes: string[] };
export async function generateRobotHints(storyId: string, input: RobotHintInput, signal: AbortSignal): Promise<string[]> {
  const result = await activityRequest<{ hints: unknown; version: string }>(`/v1/stories/${encodeURIComponent(storyId)}/robot-hints`, signal,
    { topic: input.topic, question: input.question.slice(0, 240), notes: activityNoteContext(input.notes, 3, 1000), ageBand: dialogueAgeBand(input) });
  const hints = Array.isArray(result.hints) ? result.hints.filter((hint): hint is string => typeof hint === 'string' && Boolean(hint.trim())) : [];
  if (!hints.length) throw new Error('힌트를 준비하지 못했어. 떠오르는 대로 말해도 좋아.');
  return hints.slice(0, 2).map(hint => hint.trim());
}
/**
 * 동화 작가 도와줘(QA 12-02). 지금 질문과 장면, 아이가 이미 말한 생각을 보고 서버가 대답 후보 세 개를 만든다.
 * AI가 실패하면 서버가 기본 후보를 준다.
 */
export type AuthorHintInput = ActivityRecordAttribution & { topic: string; question: string; notes: string[] };
export async function generateAuthorHints(storyId: string, input: AuthorHintInput, signal: AbortSignal): Promise<string[]> {
  const result = await activityRequest<{ hints: unknown; version: string }>(`/v1/stories/${encodeURIComponent(storyId)}/author-hints`, signal,
    { topic: input.topic.slice(0, 240), question: input.question.slice(0, 240), notes: activityNoteContext(input.notes, 8, 1000), ageBand: dialogueAgeBand(input) });
  const hints = Array.isArray(result.hints) ? result.hints.filter((hint): hint is string => typeof hint === 'string' && Boolean(hint.trim())) : [];
  if (!hints.length) throw new Error('후보를 준비하지 못했어. 떠오르는 대로 말해도 좋아.');
  return hints.slice(0, 3).map(hint => hint.trim());
}
/**
 * 꼬마 기자단 취재 방향(QA 12-02). 고른 인물이 책에서 한 일을 짚는 방향 세 개. AI가 실패하면 서버가 기본 방향을 준다.
 */
export async function getReporterAngles(storyId: string, selection: string, signal: AbortSignal): Promise<string[]> {
  const result = await activityRequest<{ angles: unknown; version: string }>(`/v1/stories/${encodeURIComponent(storyId)}/reporter-angles`, signal,
    { activity: 'REPORTER', selection });
  const angles = Array.isArray(result.angles) ? result.angles.filter((angle): angle is string => typeof angle === 'string' && Boolean(angle.trim())) : [];
  if (!angles.length) throw new Error('취재 방향을 준비하지 못했어.');
  return angles.slice(0, 3).map(angle => angle.trim());
}
/** 꼬마 기자단 취재거리 카드 한 장(BE reporter-topics, 2차 수정안 23-2). guestId는 인터뷰할 인물의 speakerId다. */
export type ReporterTopic = {
  guestId: string; guestName: string; title: string; description: string;
  /** 기획이 정한 카드에만 있다(QA 12-03). 아이콘 한 글자, 카드 삽화 주소, 인물이 주제로 여는 첫 인사. */
  icon?: string; imageUrl?: string; opening?: string;
  /** 카드 이름(BE 161). 화면은 이 값으로 피그마 카드 그림을 고른다. */
  key?: string;
  /** 인물이 둘인 카드(헨젤과 그레텔). 고르면 둘 중 누구를 인터뷰할지 한 번 더 묻는다. guestId는 첫 인물이다. */
  guests?: ReporterTopicGuest[];
};
export type ReporterTopicGuest = { id: string; name: string; intro?: string };
/**
 * 꼬마 기자단 취재거리. 서버가 책에서 일어난 일 세 개를 고르고 그 일을 아는 인물을 붙인다.
 * AI가 실패하면 서버가 인물마다 기본 카드를 준다. 형식이 맞지 않는 카드는 버린다.
 */
export async function getReporterTopics(storyId: string, signal: AbortSignal): Promise<ReporterTopic[]> {
  const result = await activityRequest<{ topics: unknown; version: string }>(`/v1/stories/${encodeURIComponent(storyId)}/reporter-topics`, signal,
    { activity: 'REPORTER' });
  return parseReporterTopics(result.topics);
}
export function parseReporterTopics(value: unknown): ReporterTopic[] {
  if (!Array.isArray(value)) return [];
  const text = (item: unknown) => (typeof item === 'string' ? item.trim() : '');
  return value.flatMap((item): ReporterTopic[] => {
    if (!item || typeof item !== 'object') return [];
    const row = item as Record<string, unknown>;
    const topic: ReporterTopic = { guestId: text(row.guestId), guestName: text(row.guestName), title: text(row.title), description: text(row.description) };
    if (!topic.guestId || !topic.title) return [];
    const icon = text(row.icon);
    const imageUrl = text(row.imageUrl);
    const opening = text(row.opening);
    if (icon) topic.icon = icon;
    if (/^https?:\/\//.test(imageUrl)) topic.imageUrl = imageUrl;
    if (opening) topic.opening = opening;
    const key = text(row.key);
    if (key) topic.key = key;
    const guests = Array.isArray(row.guests) ? row.guests.flatMap((guest): ReporterTopicGuest[] => {
      if (!guest || typeof guest !== 'object') return [];
      const value = guest as Record<string, unknown>;
      const entry: ReporterTopicGuest = { id: text(value.id), name: text(value.name) };
      if (!entry.id || !entry.name) return [];
      if (text(value.intro)) entry.intro = text(value.intro);
      return [entry];
    }) : [];
    if (guests.length > 1) topic.guests = guests;
    return [topic];
  }).slice(0, 3);
}
/** 동화 작가 재료 카드 값(BE author-recap, 2차 수정안 25-1). 서버가 줄이지 못했으면 null이다. */
export type AuthorRecap = { sceneOne: string; sceneTwo: string; line: string };
export async function getAuthorRecap(storyId: string, input: { sceneOne: string; theme: string; sceneTwo: string }, signal: AbortSignal): Promise<AuthorRecap | null> {
  const result = await activityRequest<Record<string, unknown>>(`/v1/stories/${encodeURIComponent(storyId)}/author-recap`, signal,
    { sceneOne: input.sceneOne.slice(0, 1000), theme: input.theme.slice(0, 120), sceneTwo: input.sceneTwo.slice(0, 1000) });
  return parseAuthorRecap(result);
}
export function parseAuthorRecap(result: Record<string, unknown>): AuthorRecap | null {
  if (result.version !== 'AUTHOR_RECAP_V1' || result.summarized !== true) return null;
  const value = (key: string) => (typeof result[key] === 'string' ? (result[key] as string).trim() : '');
  const recap = { sceneOne: value('sceneOne'), sceneTwo: value('sceneTwo'), line: value('line') };
  return recap.sceneOne && recap.sceneTwo && recap.line ? recap : null;
}
/**
 * 꼬마 기자단 짧은 요약(BE activity-summaries, 2차 수정안 31 · 32).
 * NOTE는 인물의 답을 노트 한 줄로, THOUGHT는 아이 생각을 큐돌이가 "아까 ~했지?"로 되짚는 말로 바꾼다.
 * 서버가 줄이지 못했으면(summarized=false) null이다. 화면은 답 원문이나 고쳐 쓰는 칸을 그대로 쓴다.
 */
export type ReporterSummaryKind = 'NOTE' | 'THOUGHT';
export async function summarizeReporterText(storyId: string, input: { selection: string; kind: ReporterSummaryKind; text: string; question?: string; sessionId?: string },
  signal: AbortSignal): Promise<string | null> {
  const result = await activityRequest<{ summary?: unknown; summarized?: unknown; version?: string }>(`/v1/stories/${encodeURIComponent(storyId)}/activity-summaries`, signal,
    { activity: 'REPORTER', ...input });
  return parseReporterSummary(result);
}
export function parseReporterSummary(result: { summary?: unknown; summarized?: unknown; version?: string }): string | null {
  if (result.version !== 'REPORTER_SUMMARY_V1' || result.summarized !== true || typeof result.summary !== 'string') return null;
  return result.summary.trim() || null;
}

/**
 * 기자의 생각 되짚기(THOUGHT). offTopic이면 아이 말이 생각이 아니라 옆 어른이나 기계에게 한 부탁 같은 말뿐이다(파일럿 12-16).
 * text가 null이면 되짚지 못한 것이다. 화면은 고쳐 쓰는 칸을 보인다.
 */
export type ReporterThoughtRecap = { text: string | null; offTopic: boolean };
export async function recapReporterThought(storyId: string, input: { selection: string; text: string; sessionId?: string },
  signal: AbortSignal): Promise<ReporterThoughtRecap> {
  const result = await activityRequest<{ summary?: unknown; summarized?: unknown; offTopic?: unknown; version?: string }>(
    `/v1/stories/${encodeURIComponent(storyId)}/activity-summaries`, signal, { activity: 'REPORTER', kind: 'THOUGHT', ...input });
  return parseReporterThoughtRecap(result);
}
export function parseReporterThoughtRecap(result: { summary?: unknown; summarized?: unknown; offTopic?: unknown; version?: string }): ReporterThoughtRecap {
  const offTopic = result.version === 'REPORTER_SUMMARY_V1' && result.summarized === true && result.offTopic === true;
  return { text: offTopic ? null : parseReporterSummary(result), offTopic };
}

/** 활동 세션 원장 한 줄(GET /v1/activity-sessions). 부모 계정이면 연결된 학생이 선생님과 한 세션도 들어 있다. */
export type ActivitySessionSummary = {
  readingSessionRef?: string | null;
  id: string; storyId: string; activity: string; childId?: string | null; tutorStudentId?: string | null; lessonId?: string | null;
  status: string; startedAt: string; finishedAt?: string | null;
};
/** 한 세션의 턴과 결과(GET /v1/activity-sessions/{id}). 꼬마 기자단 layout은 ReporterPaper와 같은 칸을 쓴다. */
export type ActivitySessionDetail = ActivitySessionSummary & {
  images?: { id: string; createdAt: string; status: 'QUEUED' | 'GENERATING' | 'READY' | 'FAILED'; imageUrl?: string | null }[];
  thought?: string | null;
  turns?: { question?: string | null; child?: string | null }[];
  works?: { id: string; createdAt: string; title?: string | null; body?: string | null; layout?: Record<string, unknown> | null; mail?: ActivityMailStatus }[];
};
export async function listActivitySessions(signal: AbortSignal, filter: { activity?: WorkActivity; childId?: string; tutorStudentId?: string; readingSessionRef?: string } = {}) {
  const query = new URLSearchParams(Object.entries(filter).filter((entry): entry is [string, string] => Boolean(entry[1])));
  const result = await activityRequest<{ sessions?: ActivitySessionSummary[] }>(`/v1/activity-sessions${query.size ? `?${query}` : ''}`, signal);
  return Array.isArray(result.sessions) ? result.sessions : [];
}
export function getActivitySession(id: string, signal: AbortSignal) {
  return activityRequest<ActivitySessionDetail>(`/v1/activity-sessions/${encodeURIComponent(id)}`, signal);
}
