import { apiBaseUrl } from '@/shared/config';
import { requestJson, type PublicRequestOptions } from '@/shared/api';

/** 오늘 누가 체험했는지(FB-01). be 142부터 저장된다. 그 전 서버는 모르는 필드라 무시한다. */
export type SurveyExperiencedBy = 'CHILD' | 'GUARDIAN_ONLY';

/**
 * 1분 후기 제출(SHORT_V1, 웹사이트 개편 시안 05 수정안). be 160부터 받는다.
 * 그 전 서버는 surveySchema를 모르고 예전 12문항 검사로 거절한다. 그래서 서버가 먼저 배포돼야 한다.
 */
export type CompletionSurveySubmission = {
  surveySchema: 'SHORT_V1';
  storyId: string;
  experiencedBy: SurveyExperiencedBy;
  /** 선택 문항. 이미 아는 아이 나이면 묻지 않고 그 값을 보낸다. */
  childAgeBand: string | null;
  childEnjoyment: string;
  helpNeeded: string;
  bestAspect: string;
  disruptions: string[];
  retryInterest: string;
  /** 자유 의견(선택). */
  oneLineReview?: string;
  interviewParticipation: 'YES' | 'NO' | 'SKIPPED';
  interviewPhone?: string;
  interviewContactConsent: boolean;
  /** 접속 구분(beta/qa/dev). QA 주소나 QA·STAFF 계정의 후기는 통계에서 뺀다. */
  trafficType?: 'beta' | 'qa' | 'dev';
};

/** auth-api.ts의 AuthApiError와 동일한 이유로, 백엔드 safeDetail을 폼 에러 메시지로 그대로 노출한다. */
export class CompletionSurveyApiError extends Error {
  constructor(
    message: string,
    public readonly code?: string,
    public readonly status?: number,
  ) {
    super(message);
  }
}

export function submitCompletionSurvey(
  input: CompletionSurveySubmission,
  options?: PublicRequestOptions,
): Promise<void> {
  return requestJson(
    CompletionSurveyApiError,
    '/v1/completion-surveys',
    { method: 'POST', body: JSON.stringify(input) },
    { baseUrl: apiBaseUrl, ...options, parseResponse: false },
  );
}
