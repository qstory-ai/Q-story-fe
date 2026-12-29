import { apiBaseUrl } from '@/shared/config';
import { requestJson, type PublicRequestOptions as RequestOptions } from '@/shared/api';

import type { AdventureStep } from './winter-adventure-api';
import { WinterOrderApiError } from './winter-order-api';

/**
 * 주간 보호자 리포트(BE winter-adventure report, 198).
 * - 그 주 일요일 오전 9시 전에는 403 STORY_NOT_YET_OPEN과 "1월 10일 일요일 오전 9시에 열려요."가 온다.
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
};

export function fetchAdventureReport(token: string, childId: string, week: number, options?: RequestOptions): Promise<AdventureReport> {
  return requestJson(
    WinterOrderApiError,
    `/v1/winter-adventure/children/${encodeURIComponent(childId)}/weeks/${week}/report`,
    { method: 'GET' },
    { baseUrl: apiBaseUrl, ...options, token },
  );
}
