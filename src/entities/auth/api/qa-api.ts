import { apiBaseUrl } from '@/shared/config';
import { requestJson } from '@/shared/api';
import { AuthApiError, type AuthResponse } from './auth-api';

export type QaStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
export type QaAccess = { status: QaStatus | 'NOT_REQUESTED'; canUseQa: boolean; canManageAccounts: boolean };
export type QaAccount = {
  id: string; loginId: string; displayName: string; email: string; status: QaStatus;
  requestedAt: string | null; reviewedAt: string | null; reviewedBy: string | null; canManageAccounts: boolean;
};

export function signupQa(input: { loginId: string; email: string; password: string; displayName: string }) {
  return requestJson<AuthResponse, AuthApiError>(AuthApiError, '/v1/auth/signup/qa', { method: 'POST', body: JSON.stringify(input) }, { baseUrl: apiBaseUrl });
}

export function fetchQaAccess(token: string, signal?: AbortSignal) {
  return requestJson<QaAccess, AuthApiError>(AuthApiError, '/v1/qa/access', { method: 'GET', signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15_000)]) : AbortSignal.timeout(15_000), cache: 'no-store' }, { baseUrl: apiBaseUrl, token });
}

export function requestQaAccess(token: string) {
  return requestJson<QaAccess, AuthApiError>(AuthApiError, '/v1/qa/access/request', { method: 'POST' }, { baseUrl: apiBaseUrl, token });
}

export function listQaAccounts(token: string, page: number, signal?: AbortSignal) {
  return requestJson<{ items: QaAccount[]; hasNext: boolean }, AuthApiError>(AuthApiError, `/v1/admin/qa/accounts?page=${page}`, { method: 'GET', signal, cache: 'no-store' }, { baseUrl: apiBaseUrl, token });
}

export function reviewQaAccount(token: string, account: QaAccount, status: Exclude<QaStatus, 'PENDING'>) {
  return requestJson<QaAccount, AuthApiError>(AuthApiError, `/v1/admin/qa/accounts/${encodeURIComponent(account.id)}/review`, {
    method: 'POST', body: JSON.stringify({ status, expectedStatus: account.status }),
  }, { baseUrl: apiBaseUrl, token });
}

/** 역할별 공용 테스트 계정 로그인. QA 승인을 받은 사람만 받는다. 서버가 계정이 없으면 만든다. */
export function fetchQaTestSession(token: string, role: 'PARENT' | 'PARENT_PASS' | 'TUTOR' | 'DIRECTOR') {
  return requestJson<{ role: string; auth: AuthResponse }, AuthApiError>(AuthApiError, '/v1/qa/test-session', {
    method: 'POST', body: JSON.stringify({ role }), signal: AbortSignal.timeout(15_000),
  }, { baseUrl: apiBaseUrl, token });
}
