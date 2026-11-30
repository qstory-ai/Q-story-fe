import { authorizationHeader } from '@/shared/api';
import { apiBaseUrl } from '@/shared/config';

export type WorkActivity = 'REPORTER' | 'AUTHOR' | 'ROBOT';
export type ActivityContext = {
  title: string; coverImageUrl: string | null; narratorId: string; activities: string[];
  characters: { id: string; name: string }[]; scenes: { id: string; title: string }[];
};
export type ActivityWork = { title: string; body: string; imageJobId: string | null; imageUrl?: string };

export async function activityRequest<T>(path: string, signal: AbortSignal, input?: unknown): Promise<T> {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    signal, method: input === undefined ? 'GET' : 'POST',
    headers: { 'content-type': 'application/json', ...authorizationHeader() },
    ...(input === undefined ? {} : { body: JSON.stringify(input) }),
  });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body || body.ok === false) throw new Error(body?.failure?.safeDetail ?? '연결하지 못했어. 잠시 뒤 다시 시도해 줘.');
  return body as T;
}

export async function getActivityContext(storyId: string, signal: AbortSignal) {
  const context = await activityRequest<ActivityContext>(`/v1/stories/${encodeURIComponent(storyId)}/activity-context`, signal);
  if (!context.title || !context.narratorId || !Array.isArray(context.activities) || !Array.isArray(context.characters) || !Array.isArray(context.scenes)) throw new Error('이야기 정보를 확인하지 못했어.');
  return context;
}
export async function generateActivityWork(storyId: string, activity: WorkActivity, notes: string[], sessionId: string, signal: AbortSignal) {
  const work = await activityRequest<ActivityWork>(`/v1/stories/${encodeURIComponent(storyId)}/activity-results`, signal, { activity, notes, sessionId });
  if (!work.title?.trim() || !work.body?.trim()) throw new Error('활동 결과를 확인하지 못했어. 다시 만들어 줘.');
  return work;
}

export type QuestionActivity = WorkActivity | 'PRE_READING';
export type ActivityQuestionInput = { activity: QuestionActivity; topic: string; selection?: string; notes: string[]; previousQuestions: string[] };
export async function generateActivityQuestion(storyId: string, input: ActivityQuestionInput, signal: AbortSignal): Promise<string> {
  const result = await activityRequest<{ question: string; version: string }>(`/v1/stories/${encodeURIComponent(storyId)}/activity-questions`, signal, input);
  if (result.version !== 'QDORI_QUESTION_V1' || typeof result.question !== 'string' || !result.question.trim() || result.question.length > 240)
    throw new Error('질문을 확인하지 못했어. 다시 해 보거나 하고 싶은 말을 먼저 들려줘.');
  return result.question.trim();
}
