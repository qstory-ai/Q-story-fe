import { requestJson } from '@/shared/api';
import { apiBaseUrl } from '@/shared/config';
import type { QaCheckStatus, QaMessage, QaScreen } from '@/shared/qa';

export class QaApiError extends Error {
  status?: number;
  constructor(message: string, _code?: string, status?: number) { super(message || '요청을 처리하지 못했어요. 다시 시도해 주세요.'); this.status = status; }
}
export type QaCheck = { path: string; screen: QaScreen; status: QaCheckStatus; version: number; updatedBy: string; updatedAt: string; release: string };
export type QaIssue = { id: string; path: string; screen: QaScreen; description: string; transcript: QaMessage[]; release: string; status: Exclude<QaCheckStatus, 'UNREVIEWED'>; version: number; reporter: string; updatedBy: string; createdAt: string; updatedAt: string;
  /** 12-12부터. 예전 제보와 예전 서버는 없다. */
  situation?: string | null; environment?: Record<string, string>; screenshot?: boolean };
export type QaSavedScreen = { path: string; screen: QaScreen; favorite: boolean; visitedAt: string | null };
export type QaScreens = { favorites: QaSavedScreen[]; recent: QaSavedScreen[] };
const endpoints = new Map([
  ['checks', '/v1/qa/checks'], ['issues', '/v1/qa/issues'], ['screens', '/v1/qa/screens'],
  ['screens/visit', '/v1/qa/screens/visit'], ['screens/favorite', '/v1/qa/screens/favorite'],
]);
export function qaEndpoint(path: string) {
  const [route, query] = path.split('?');
  const id = route.startsWith('issues/') ? route.slice(7) : '';
  const endpoint = endpoints.get(route) ?? (/^[0-9a-f-]{36}$/i.test(id) ? `/v1/qa/issues/${encodeURIComponent(id)}` : null);
  if (!endpoint) throw new Error('지원하지 않는 QA 요청이에요.');
  return endpoint + (query ? '?' + query : '');
}
export function qaRequest<T>(token: string, path: string, body?: unknown, method = body === undefined ? 'GET' : 'POST', signal?: AbortSignal) {
  return requestJson<T, QaApiError>(QaApiError, qaEndpoint(path), {
    method, ...(body === undefined ? {} : { body: JSON.stringify(body) }), cache: 'no-store',
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15_000)]) : AbortSignal.timeout(15_000),
  }, { baseUrl: apiBaseUrl, token, parseResponse: !path.startsWith('screens/') });
}
