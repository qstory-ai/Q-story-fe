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
  /** 선택 문항. 이미 아는 아이 나이면 묻지 않고 그 값을 보낸다. 보호자만 둘러봤으면 null. */
  childAgeBand: string | null;
  /** 아이가 직접 이용했을 때만 보낸다. */
  childEnjoyment: string | null;
  helpNeeded: string | null;
  /** 아이: 가장 가치 있게 느낀 경험. 보호자: 가장 관심이 간 기능. */
  bestAspect: string;
  disruptions: string[];
  /** 불편을 골랐을 때 무엇이 나아지면 좋을지(선택). */
  topPriority?: string;
  /** 아이: 다음 이용에 대한 생각. 보호자: 아이와 이용해 볼 의향. */
  retryInterest: string;
  /** 다른 부모님께 한 문장 소개(선택). */
  oneLineReview?: string;
  /** 한 문장 소개를 적었을 때 어떻게 써도 되는지. */
  reviewUsageConsent?: string;
  interviewParticipation: 'YES' | 'NO' | 'SKIPPED';
  interviewPhone?: string;
  /** 설문 첫머리 보호자 성함(be 179부터 인터뷰와 상관없이 저장). 그 전 서버는 인터뷰 신청 때만 저장한다. */
  interviewName?: string;
  interviewContactConsent: boolean;
  /** 접속 구분(beta/qa/dev). QA 주소나 QA·STAFF 계정의 후기는 통계에서 뺀다. */
  trafficType?: 'beta' | 'qa' | 'dev';
  /** 체험 화면에서 낸 후기면 체험 번호와 토큰(be 170). 서버는 토큰이 맞을 때만 후기를 체험에 잇는다. 그 전 서버는 무시한다. */
  trialId?: string;
  trialToken?: string;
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
