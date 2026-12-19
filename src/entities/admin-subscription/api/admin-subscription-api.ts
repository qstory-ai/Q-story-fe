import { apiBaseUrl } from '@/shared/config';
import { requestJson } from '@/shared/api';

/**
 * 관리자 이용권 관리(BE adminsubscription, db/schema 168). 승인 관리자만 부를 수 있다.
 * 개인(보호자·선생님)과 기관 이용권을 찾아보고 새로 주기·연장·끝내기를 한다.
 * 바꿀 때 화면에서 본 만료 시각(expectedExpiresAt)을 같이 보내서, 그 사이 다른 관리자나 결제가 바꿨으면 서버가 409로 막는다.
 */
export class AdminSubscriptionApiError extends Error {
  constructor(message: string, public readonly code?: string, public readonly status?: number) {
    super(message);
    this.name = 'AdminSubscriptionApiError';
  }
}

export type SubscriptionTarget = 'PERSONAL' | 'ORGANIZATION';
export type SubscriptionAction = 'GRANT' | 'EXTEND' | 'TERMINATE';
export type SubscriptionStatus = 'NONE' | 'TRIALING' | 'ACTIVE' | 'EXPIRED';
export type AdminPage<T> = { items: T[]; hasNext: boolean };
export type SubscriptionItem = {
  kind: SubscriptionTarget; id: string; name: string | null; detail: string | null; status: SubscriptionStatus;
  active: boolean; expiresAt: string | null; seats: number | null; updatedAt: string | null; qaTestAccount: boolean;
};
export type SubscriptionLog = {
  id: string; kind: SubscriptionTarget; targetId: string; targetName: string | null; action: SubscriptionAction; days: number | null;
  beforeStatus: SubscriptionStatus; beforeExpiresAt: string | null; beforeSeats: number | null;
  afterStatus: SubscriptionStatus; afterExpiresAt: string | null; afterSeats: number | null;
  reason: string; actorName: string | null; createdAt: string;
};
export type SubscriptionChange = { action: SubscriptionAction; days?: number | null; seats?: number | null; reason: string };

const options = (token: string) => ({ baseUrl: apiBaseUrl, token });

export function listSubscriptions(token: string, kind: SubscriptionTarget, query: string, page: number, signal?: AbortSignal) {
  const params = new URLSearchParams({ kind, page: String(page) });
  if (query.trim()) params.set('q', query.trim());
  return requestJson<AdminPage<SubscriptionItem>, AdminSubscriptionApiError>(AdminSubscriptionApiError, `/v1/admin/subscriptions?${params}`, { method: 'GET', signal, cache: 'no-store' }, options(token));
}

export function changeSubscription(token: string, item: Pick<SubscriptionItem, 'kind' | 'id' | 'expiresAt'>, change: SubscriptionChange) {
  const terminate = change.action === 'TERMINATE';
  // 경로를 글자 그대로 적어 두면 프록시 허용 목록 테스트가 두 경로를 모두 확인한다.
  const path = item.kind === 'ORGANIZATION'
    ? `/v1/admin/subscriptions/ORGANIZATION/${item.id}/changes`
    : `/v1/admin/subscriptions/PERSONAL/${item.id}/changes`;
  return requestJson<SubscriptionItem, AdminSubscriptionApiError>(AdminSubscriptionApiError, path, {
    method: 'POST',
    body: JSON.stringify({
      action: change.action, reason: change.reason,
      days: terminate ? null : change.days ?? null,
      seats: terminate || item.kind !== 'ORGANIZATION' ? null : change.seats ?? null,
      expectedExpiresAt: item.expiresAt,
    }),
  }, options(token));
}

export function listSubscriptionLogs(token: string, page: number, target?: Pick<SubscriptionItem, 'kind' | 'id'>, signal?: AbortSignal) {
  const params = new URLSearchParams({ page: String(page) });
  if (target) { params.set('kind', target.kind); params.set('targetId', target.id); }
  return requestJson<AdminPage<SubscriptionLog>, AdminSubscriptionApiError>(AdminSubscriptionApiError, `/v1/admin/subscriptions/logs?${params}`, { method: 'GET', signal, cache: 'no-store' }, options(token));
}
