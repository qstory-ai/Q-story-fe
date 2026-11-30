import { apiBaseUrl } from '@/shared/config';
import { requestJson, type PublicRequestOptions as RequestOptions } from '@/shared/api';

/** 아이가 한 독서 전 · 후 활동 결과를 남기고 읽는 REST 클라이언트(보호자 전용). */

export type StoryActivityType = 'PRE_READING' | 'REPORTER' | 'AUTHOR' | 'ROBOT';

/** 활동마다 모양이 다르다. 직렬화해서 16KB 이하여야 한다(model/activity-payload). */
export type StoryActivityPayload = Record<string, unknown>;

export type StoryActivityRecord = {
  id: string;
  storyId: string;
  activityType: StoryActivityType;
  payload: StoryActivityPayload;
  createdAt: string;
};

export type CreateStoryActivityInput = {
  storyId: string;
  activityType: StoryActivityType;
  payload: StoryActivityPayload;
};

export class StoryActivityApiError extends Error {
  constructor(
    message: string,
    public readonly code?: string,
    public readonly status?: number,
  ) {
    super(message);
  }
}

function request<T>(path: string, init: RequestInit, token: string, options: RequestOptions = {}): Promise<T> {
  return requestJson(StoryActivityApiError, path, init, { baseUrl: apiBaseUrl, ...options, token });
}

function basePath(childId: string): string {
  return `/v1/parents/me/children/${encodeURIComponent(childId)}/story-activities`;
}

/** POST /v1/parents/me/children/{childId}/story-activities - 활동 결과 하나를 남긴다(201). */
export function createStoryActivity(
  token: string,
  childId: string,
  input: CreateStoryActivityInput,
  options?: RequestOptions,
): Promise<StoryActivityRecord> {
  return request(basePath(childId), { method: 'POST', body: JSON.stringify(input) }, token, options);
}

/** GET /v1/parents/me/children/{childId}/story-activities?storyId= - 최신 순. storyId를 빼면 이 아이의 전체 목록. */
export function listStoryActivities(
  token: string,
  childId: string,
  storyId?: string,
  options?: RequestOptions,
): Promise<StoryActivityRecord[]> {
  const query = storyId ? `?storyId=${encodeURIComponent(storyId)}` : '';
  return request(`${basePath(childId)}${query}`, { method: 'GET' }, token, options);
}

export function createTutorStoryActivity(token: string, input: CreateStoryActivityInput & { lessonId?: string; tutorStudentId?: string }): Promise<StoryActivityRecord> {
  return request('/v1/tutor/story-activities', { method: 'POST', body: JSON.stringify(input) }, token);
}
export function listTutorStoryActivities(token: string, storyId: string): Promise<(StoryActivityRecord & { lessonId?: string; tutorStudentId?: string })[]> {
  return request(`/v1/tutor/story-activities?storyId=${encodeURIComponent(storyId)}`, { method: 'GET' }, token);
}
