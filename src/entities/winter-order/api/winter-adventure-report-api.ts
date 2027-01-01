import { apiBaseUrl } from '@/shared/config';
import { requestJson, type PublicRequestOptions as RequestOptions } from '@/shared/api';

import type { AdventureStep } from './winter-adventure-api';
import { WinterOrderApiError } from './winter-order-api';

/**
 * 주간 보호자 리포트(BE winter-adventure report, 198).
 * - 그 주 6일 차 오전 9시 전에는 403 STORY_NOT_YET_OPEN과 "1월 9일 토요일 오전 9시에 열려요."가 온다.
 * - 이용권이 없으면 402다. 이용 기간이 끝난 뒤에도 읽힌다.
 * - insights는 큐돌이가 정리한 글이다. 아직 없으면 null이다.
 * - nextWeek는 4주차면 null이다.
 */

export type AdventureReportDay = {
  step: AdventureStep;
  opensOn: string;
  done: boolean;
  completedAt: string | null;
  payload: Record<string, unknown> | null;
};

export type AdventureReport = {
  childId: string;
  name: string;
  week: number;
  storyId: string | null;
  startsOn: string;
  opensAt: string;
  days: AdventureReportDay[];
  doneCount: number;
  insights: Record<string, unknown> | null;
  nextWeek: { week: number; opensOn: string } | null;
  /** 이 가정의 마지막 이용일 'YYYY-MM-DD'(1월 4일 개통이면 2027-02-03). 예전 서버는 주지 않는다. */
  accessEndsOn?: string | null;
};

export function fetchAdventureReport(token: string, childId: string, week: number, options?: RequestOptions): Promise<AdventureReport> {
  return requestJson(
    WinterOrderApiError,
    `/v1/winter-adventure/children/${encodeURIComponent(childId)}/weeks/${week}/report`,
    { method: 'GET' },
    { baseUrl: apiBaseUrl, ...options, token },
  );
}

/* -------------------------------------------------------------- 관리자: 리포트 정리 글 살펴보기 · 고치기 */

/** 한 주에 기록이 있는 아이. steps는 그 주에 마친 모험과 남긴 기록이다. */
export type AdminAdventureReportRow = {
  childId: string;
  name: string;
  steps: { step: AdventureStep; completedAt: string; payload: Record<string, unknown> | null }[];
  insights: Record<string, unknown> | null;
  insightsUpdatedAt: string | null;
};

export function fetchAdminAdventureReports(token: string, week: number, options?: RequestOptions): Promise<AdminAdventureReportRow[]> {
  return requestJson(WinterOrderApiError, `/v1/admin/winter-adventure/weeks/${week}/reports`, { method: 'GET' }, { baseUrl: apiBaseUrl, ...options, token });
}

/** AI로 지금 다시 정리한다. 손으로 고친 글도 덮어쓴다(source AUTO). */
export function generateAdminAdventureReport(token: string, childId: string, week: number, options?: RequestOptions): Promise<Record<string, unknown>> {
  return requestJson(WinterOrderApiError, `/v1/admin/winter-adventure/children/${encodeURIComponent(childId)}/weeks/${week}/report/generate`, { method: 'POST' }, { baseUrl: apiBaseUrl, ...options, token });
}

/**
 * 손으로 고친 정리 글을 저장한다. source를 MANUAL로 바꿔 두면 매시 자동 정리가 덮어쓰지 않는다.
 * 빈 객체를 보내면 보호자 화면에서 다시 숨는다.
 */
export function saveAdminAdventureReport(token: string, childId: string, week: number, insights: Record<string, unknown>, options?: RequestOptions): Promise<Record<string, unknown>> {
  const body = Object.keys(insights).length ? { ...insights, source: 'MANUAL' } : {};
  return requestJson(WinterOrderApiError, `/v1/admin/winter-adventure/children/${encodeURIComponent(childId)}/weeks/${week}/report`, { method: 'PUT', body: JSON.stringify({ insights: body }) }, { baseUrl: apiBaseUrl, ...options, token });
}
