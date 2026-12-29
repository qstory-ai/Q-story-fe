import { apiBaseUrl } from '@/shared/config';
import { requestJson, type PublicRequestOptions as RequestOptions } from '@/shared/api';

import { WinterOrderApiError } from './winter-order-api';

/**
 * 모험대 아이별 모험 기록(BE winter-adventure, 196).
 * - 목록은 홈과 이용권 화면용이라 payload가 없다. 이용권이 없으면 passOpen=false와 빈 목록이다.
 * - 한 아이 조회는 모험록용이라 payload가 있고, 이용 기간이 끝나도 읽힌다.
 * - 마치기는 이용권이 있고 그 요일이 열린 뒤에만 된다. 없으면 402, 열리기 전이면 403과 "1월 8일에 열려요."가 온다.
 *   같은 모험을 다시 하면 처음 마친 시각은 두고 payload만 바뀐다.
 */

export type AdventureStep = 'READ' | 'TALK' | 'CREATE';

export type AdventureDoneStep = {
  week: number;
  step: AdventureStep;
  storyId: string | null;
  completedAt: string;
  payload?: Record<string, unknown> | null;
};

export type AdventureChildProgress = { childId: string; name: string; done: AdventureDoneStep[] };

export type AdventureProgress = { passOpen: boolean; children: AdventureChildProgress[] };

function request<T>(path: string, init: RequestInit, token: string, options: RequestOptions = {}): Promise<T> {
  return requestJson(WinterOrderApiError, path, init, { baseUrl: apiBaseUrl, ...options, token });
}

export function fetchAdventureProgress(token: string, options?: RequestOptions): Promise<AdventureProgress> {
  return request('/v1/winter-adventure/progress', { method: 'GET' }, token, options);
}

export function fetchAdventureChild(token: string, childId: string, options?: RequestOptions): Promise<AdventureChildProgress> {
  return request(`/v1/winter-adventure/children/${encodeURIComponent(childId)}`, { method: 'GET' }, token, options);
}

export function completeAdventureStep(
  token: string,
  childId: string,
  input: { week: number; step: AdventureStep; payload?: Record<string, unknown> },
  options?: RequestOptions,
): Promise<AdventureDoneStep> {
  return request(
    `/v1/winter-adventure/children/${encodeURIComponent(childId)}/steps`,
    { method: 'POST', body: JSON.stringify(input) },
    token,
    options,
  );
}
