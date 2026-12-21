import { apiBaseUrl } from '@/shared/config';
import { requestJson } from '@/shared/api';

/**
 * 관리자 기록 열람(BE adminrecords). 승인 관리자만 부를 수 있고 읽기만 한다.
 * 예전 그라파나 연락처·UT 회차 대시보드에 있던 사람별 기록을 같은 SQL로 돌려준다.
 * 응답은 열 이름(한국어)과 줄 목록이라 화면은 표 하나로 그린다. 한 번에 최대 500줄이고 넘으면 truncated가 true다.
 */
export class AdminRecordsApiError extends Error {
  constructor(message: string, public readonly code?: string, public readonly status?: number) {
    super(message);
    this.name = 'AdminRecordsApiError';
  }
}

export type RecordKind = 'SIGNUPS' | 'SURVEYS' | 'TRIAL_SIGNUPS' | 'LAUNCH_REQUESTS' | 'PARTNERSHIPS' | 'REVIEWS' | 'RESPONSES' | 'SESSIONS';
export type RecordCell = string | number | boolean | null;
export type RecordTable = { columns: string[]; rows: RecordCell[][]; truncated: boolean };
export type RecordFilter = { days: number; allContacts: boolean; includeTest: boolean };

// 경로를 글자 그대로 적어 두면 프록시 허용 목록 테스트가 종류마다 열려 있는지 확인한다.
const LIST_PATHS: Record<RecordKind, string> = {
  SIGNUPS: '/v1/admin/records/SIGNUPS',
  SURVEYS: '/v1/admin/records/SURVEYS',
  TRIAL_SIGNUPS: '/v1/admin/records/TRIAL_SIGNUPS',
  LAUNCH_REQUESTS: '/v1/admin/records/LAUNCH_REQUESTS',
  PARTNERSHIPS: '/v1/admin/records/PARTNERSHIPS',
  REVIEWS: '/v1/admin/records/REVIEWS',
  RESPONSES: '/v1/admin/records/RESPONSES',
  SESSIONS: '/v1/admin/records/SESSIONS',
};

const options = (token: string) => ({ baseUrl: apiBaseUrl, token });

/** 회차 코드는 6자리 16진수. 서버도 같은 규칙으로 거르지만 화면에서 먼저 막아 헛요청을 줄인다. */
export function normalizeSessionCode(value: string) {
  const code = value.trim().toUpperCase();
  return /^[0-9A-F]{6}$/.test(code) ? code : null;
}

export function listRecords(token: string, kind: RecordKind, filter: RecordFilter, signal?: AbortSignal) {
  const params = new URLSearchParams({ days: String(filter.days), allContacts: String(filter.allContacts), includeTest: String(filter.includeTest) });
  return requestJson<RecordTable, AdminRecordsApiError>(AdminRecordsApiError, `${LIST_PATHS[kind]}?${params}`, { method: 'GET', signal, cache: 'no-store' }, options(token));
}

export function sessionTurns(token: string, code: string, signal?: AbortSignal) {
  return requestJson<RecordTable, AdminRecordsApiError>(AdminRecordsApiError, `/v1/admin/records/sessions/${code}/turns`, { method: 'GET', signal, cache: 'no-store' }, options(token));
}

export function sessionJourney(token: string, code: string, signal?: AbortSignal) {
  return requestJson<RecordTable, AdminRecordsApiError>(AdminRecordsApiError, `/v1/admin/records/sessions/${code}/journey`, { method: 'GET', signal, cache: 'no-store' }, options(token));
}
