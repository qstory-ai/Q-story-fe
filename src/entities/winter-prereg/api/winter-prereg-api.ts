import { apiBaseUrl } from '@/shared/config';
import { requestJson, type PublicRequestOptions as RequestOptions } from '@/shared/api';

/**
 * 겨울방학 그림책 모험대 1기 사전신청(BE winter-prereg).
 * - 열렸는지는 서버 시각으로 정한다(status.open). 기기 시간이 틀려도 신청 버튼이 일찍 열리지 않는다.
 * - 회원은 로그인 토큰으로, 비회원은 이메일 인증 토큰(verificationToken)으로 신청한다.
 * - 같은 사람이 다시 신청하면 서버가 200 { created: false }로 기존 신청을 돌려준다.
 */

export type WinterPreregProduct = 'BASIC' | 'PREMIUM' | 'UNDECIDED';

export type WinterPreregStatus = {
  eventCode: string;
  open: boolean;
  opensAt: string;
  closesAt: string;
  /** 비회원 이메일 인증 신청을 받는지. false면 회원가입이나 로그인 뒤 신청하게 한다. */
  guestVerificationAvailable: boolean;
};

export type WinterPreregApplication = {
  id: string;
  eventCode: string;
  email: string;
  product: string | null;
  purchaseMailOptIn: boolean;
  createdAt: string;
  member: boolean;
};

export type WinterPreregMe = {
  applied: boolean;
  application: WinterPreregApplication | null;
};

export type WinterPreregSubmitResult = {
  created: boolean;
  application: WinterPreregApplication;
};

/** 신청 본문 공통 칸. entryFrom·utmSource는 winterPreregEntryBody(analytics)에서 가져온다. */
export type WinterPreregSubmitInput = {
  product: WinterPreregProduct | null;
  privacyAgreed: true;
  purchaseMailOptIn: boolean;
  entryFrom: string | null;
  utmSource: string | null;
};

export class WinterPreregApiError extends Error {
  constructor(
    message: string,
    public readonly code?: string,
    public readonly status?: number,
  ) {
    super(message);
  }
}

function request<T>(path: string, init: RequestInit, token: string | null, options: RequestOptions = {}): Promise<T> {
  return requestJson(WinterPreregApiError, path, init, { baseUrl: apiBaseUrl, ...options, token });
}

export function fetchWinterPreregStatus(options?: RequestOptions): Promise<WinterPreregStatus> {
  return request('/v1/winter-prereg/status', { method: 'GET' }, null, options);
}

export function fetchMyWinterPrereg(token: string, options?: RequestOptions): Promise<WinterPreregMe> {
  return request('/v1/winter-prereg/me', { method: 'GET' }, token, options);
}

export function submitWinterPrereg(token: string, input: WinterPreregSubmitInput, options?: RequestOptions): Promise<WinterPreregSubmitResult> {
  return request('/v1/winter-prereg', { method: 'POST', body: JSON.stringify(input) }, token, options);
}

export function submitGuestWinterPrereg(
  input: WinterPreregSubmitInput & { email: string; verificationToken: string },
  options?: RequestOptions,
): Promise<WinterPreregSubmitResult> {
  return request('/v1/winter-prereg/guest', { method: 'POST', body: JSON.stringify(input) }, null, options);
}

/** 할인 구매 안내 메일(광고성)을 받을지 바꾼다. 할인 자격과는 상관없다. 신청이 없으면 404. */
export function updateMyWinterPreregMail(token: string, purchaseMailOptIn: boolean, options?: RequestOptions): Promise<WinterPreregMe> {
  return request('/v1/winter-prereg/me', { method: 'PATCH', body: JSON.stringify({ purchaseMailOptIn }) }, token, options);
}

/** 204로 끝난다. 빈 본문은 requestJson이 읽지 않는다. */
export function cancelMyWinterPrereg(token: string, options?: RequestOptions): Promise<void> {
  return request('/v1/winter-prereg/me', { method: 'DELETE' }, token, options);
}

/**
 * 비회원 신청 내역 찾기(피그마 PRE-15). 이메일 인증 토큰을 확인한 뒤에만 신청 여부를 알려 준다.
 * 토큰은 한 번 쓰면 없어진다. 다시 찾으려면 인증번호를 새로 받는다.
 */
export function lookupGuestWinterPrereg(
  input: { email: string; verificationToken: string },
  options?: RequestOptions,
): Promise<WinterPreregMe> {
  return request('/v1/winter-prereg/guest/lookup', { method: 'POST', body: JSON.stringify(input) }, null, options);
}
