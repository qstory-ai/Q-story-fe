import { apiBaseUrl } from '@/shared/config';
import { requestJson, type PublicRequestOptions } from '@/shared/api';

/** 오늘 누가 체험했는지(FB-01). be 142부터 저장된다. 그 전 서버는 모르는 필드라 무시한다. */
export type SurveyExperiencedBy = 'CHILD' | 'GUARDIAN_ONLY';

export type CompletionSurveySubmission = {
  storyId: string;
  experiencedBy?: SurveyExperiencedBy;
  childAgeBand: string;
  /** 2~6번 아이 관찰 문항. 보호자만 체험했으면(GUARDIAN_ONLY) 묻지 않고 null로 보낸다(12-12). */
  childEngagement: number | null;
  inputUnderstanding: string | null;
  helpNeeded: string | null;
  childReactions: string[] | null;
  disruptions: string[] | null;
  reportHelpfulness: number;
  bestAspect: string;
  /** 선택 입력. */
  topPriority?: string;
  retryInterest: string;
  /** 선택 입력. */
  oneLineReview?: string;
  reviewUsageConsent: string;
  interviewParticipation: 'YES' | 'NO' | 'SKIPPED';
  interviewPhone?: string;
  interviewContactConsent: boolean;
  /** 화면이 그린 서버 문항 버전. 기본 문항으로 그렸으면 보내지 않는다. */
  formVersion?: number;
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

/** 지금 쓰는 설문 문항({version, content}). 저장된 문항이 없으면 서버가 204를 주고 여기서는 null이다. */
export async function fetchCompletionSurveyForm(options?: PublicRequestOptions): Promise<unknown> {
  const body = await requestJson<unknown, CompletionSurveyApiError>(
    CompletionSurveyApiError,
    '/v1/completion-surveys/form?schema=PHONE_INTERVIEW_V1',
    { method: 'GET' },
    { baseUrl: apiBaseUrl, ...options },
  );
  return body ?? null;
}
