import { apiBaseUrl } from '@/shared/config';
import { requestJson, type PublicRequestOptions as RequestOptions } from '@/shared/api';

/**
 * 아이별 읽기 진행 REST 클라이언트(보호자 전용). 기기에 남는 이어 읽기 기록과 달리 서버에 남아서
 * 다른 기기의 서재와 챕터 보기에도 보인다.
 */

export type ReadingProgressStatus = 'IN_PROGRESS' | 'COMPLETED';

export type ReadingProgressEntry = {
  storyId: string;
  /** 마지막으로 읽던 장면. 모르면 null. */
  sceneId: string | null;
  status: ReadingProgressStatus;
  updatedAt: string;
  /** 한 번이라도 끝까지 읽었으면 다시 읽는 중이어도 남는다. */
  completedAt: string | null;
};

export type ReadingProgressInput = {
  sceneId?: string;
  status: ReadingProgressStatus;
};

export class ReadingProgressApiError extends Error {
  constructor(
    message: string,
    public readonly code?: string,
    public readonly status?: number,
  ) {
    super(message);
  }
}

function request<T>(path: string, init: RequestInit, token: string, options: RequestOptions = {}): Promise<T> {
  return requestJson(ReadingProgressApiError, path, init, { baseUrl: apiBaseUrl, ...options, token });
}

function basePath(childId: string): string {
  return `/v1/parents/me/children/${encodeURIComponent(childId)}/reading-progress`;
}

/** GET /v1/parents/me/children/{childId}/reading-progress - 이 아이가 읽은 이야기별 진행. */
export function listReadingProgress(token: string, childId: string, options?: RequestOptions): Promise<ReadingProgressEntry[]> {
  return request(basePath(childId), { method: 'GET' }, token, options);
}

/** PUT /v1/parents/me/children/{childId}/reading-progress/{storyId} - 이 이야기의 진행을 덮어쓴다. */
export function saveReadingProgress(
  token: string,
  childId: string,
  storyId: string,
  input: ReadingProgressInput,
  options?: RequestOptions,
): Promise<ReadingProgressEntry> {
  return request(`${basePath(childId)}/${encodeURIComponent(storyId)}`, { method: 'PUT', body: JSON.stringify(input) }, token, options);
}
