import { apiBaseUrl } from '@/shared/config';
import { requestJson, type PublicRequestOptions } from '@/shared/api';

export type ChildGender = 'BOY' | 'GIRL' | 'UNSPECIFIED';

export type LaunchNotificationSubmission = {
  trialId?: string;
  trialToken?: string;
  parentName: string;
  /** 연락 의사와 무관하게 선택 입력이다. */
  email?: string;
  /** "소식 받고 데모 시작"일 때만 보낸다 - "소식 없이 데모 시작"은 생략한다(서버도 저장하지 않는다). */
  phone?: string;
  childGender: ChildGender;
  /** "5세", "3개월"처럼 자유 텍스트다 - 돌 전 아이는 나이를 개월 수로 말하는 경우가 많아 숫자로 강제하지 않는다. */
  childAge: string;
  discoverySource: string;
  /** "소식 받고 데모 시작"=true, "소식 없이 데모 시작"=false - 거절은 전화번호 없이 나머지 정보만 받는다. */
  wantsContact: boolean;
};

/** auth-api.ts의 AuthApiError와 동일한 이유로, 백엔드 safeDetail을 폼 에러 메시지로 그대로 노출한다. */
export class LaunchNotificationApiError extends Error {
  constructor(
    message: string,
    public readonly code?: string,
    public readonly status?: number,
  ) {
    super(message);
  }
}

export function submitLaunchNotification(
  input: LaunchNotificationSubmission,
  options?: PublicRequestOptions,
): Promise<void> {
  return requestJson(
    LaunchNotificationApiError,
    '/v1/launch-notifications',
    { method: 'POST', body: JSON.stringify(input) },
    { baseUrl: apiBaseUrl, ...options, parseResponse: false },
  );
}
