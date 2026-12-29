import { apiBaseUrl } from '@/shared/config';
import { requestJson, type PublicRequestOptions as RequestOptions } from '@/shared/api';

/**
 * 겨울방학 그림책 모험대 1기 구매(BE winter-order, 189). 보호자 계정으로만 부른다. 결제는 계좌이체만 받는다.
 * - 주문 기간은 서버 시각으로 정한다(quote.open). QA 테스트 계정은 기간 밖에서도 열린다.
 * - 입금 대기 주문이 있는데 다시 주문하면 서버가 200 { created: false }로 그 주문을 돌려준다.
 */

export type WinterOrderStatus = 'PENDING' | 'CHECKING' | 'PAID' | 'CANCELED' | 'EXPIRED' | 'REFUND_REQUESTED' | 'REFUNDED';

export type WinterProduct = 'BASIC' | 'PREMIUM';

/** 상품 하나의 금액. 사전신청한 계정이면 discount가 붙어 있다. */
export type WinterProductPrice = {
  product: WinterProduct;
  listPrice: number;
  discount: number;
  amount: number;
};

/** product·listPrice·discount·amount는 기본형 값이다. 고를 수 있는 상품 전부는 products에 있다. */
export type WinterOrderQuote = {
  open: boolean;
  opensAt: string;
  closesAt: string;
  product: string;
  listPrice: number;
  discount: number;
  amount: number;
  preregApplied: boolean;
  accountEmail: string | null;
  cohort: 'REGULAR' | 'ENCORE';
  /** 지금 주문하고 바로 입금이 확인되면 받는 1일 차와 마지막 날(한 달 뒤 전날). 실제 날짜는 입금 확인 날로 정해진다. */
  accessStartsOn: string;
  accessEndsOn: string;
  depositHours: number;
  /** 프리미엄을 붙이기 전 서버는 보내지 않는다. 그때는 맨 위 칸(기본형)만 판다. */
  products?: WinterProductPrice[];
};

export type WinterOrderBank = {
  ready: boolean;
  bankName: string | null;
  accountNumber: string | null;
  holder: string | null;
};

export type WinterOrder = {
  id: string;
  orderNo: string;
  status: WinterOrderStatus;
  product: string;
  listPrice: number;
  discount: number;
  amount: number;
  cohort: 'REGULAR' | 'ENCORE';
  accessStartsOn: string;
  accessEndsOn: string;
  accountEmail: string | null;
  depositDeadlineAt: string;
  createdAt: string;
  paidAt: string | null;
  refundRequestedAt: string | null;
  /** 프리미엄 실물책을 만들 아이. 기본형은 null이다. */
  bookChildId?: string | null;
  bookChildName?: string | null;
  /** 프리미엄 실물책 배송지. 기본형이거나 아직 받지 않았으면 null이다. */
  shipping?: WinterShipping | null;
  /** 환불 요청 때 고른 사유. 고르지 않았으면 null이다. */
  refundReason?: WinterRefundReason | null;
  /** 프리미엄 실물 모험책 제작 상태(MY-19B · 20B · 25). 기본형이거나 예전 서버면 없다. */
  book?: WinterBook | null;
};

/** 모험책 제작 단계. 관리자가 바꾼다. 아직 손대지 않았으면 null이다. */
export type WinterBookStage = 'COLLECTING' | 'EDITING' | 'PROOF' | 'PRINTING' | 'SHIPPING';

/** 관리자가 올린 원고 한 쪽. url은 그림 주소다. */
export type WinterProofPage = { label: string; url: string };

export type WinterBook = {
  stage: WinterBookStage | null;
  proofPages: WinterProofPage[] | null;
  proofDueOn: string | null;
  shipExpectedOn: string | null;
  proofConfirmedAt: string | null;
  proofNote: string | null;
  proofNotedAt: string | null;
};

export type WinterShipping = {
  name: string;
  phone: string;
  zip: string;
  address: string;
  addressDetail: string | null;
};

/** 배송지 입력. agreed는 배송 정보 수집·이용 동의(필수)다. */
export type WinterShippingInput = WinterShipping & { agreed: true };

export type WinterRefundReason = 'SCHEDULE' | 'NOT_INTERESTED' | 'HARD_TO_USE' | 'OTHER';

/** 환불 사유 칩(RFD-01). 고르지 않아도 된다. */
export const WINTER_REFUND_REASONS: { value: WinterRefundReason; label: string }[] = [
  { value: 'SCHEDULE', label: '일정이 맞지 않아요' },
  { value: 'NOT_INTERESTED', label: '아이가 흥미를 느끼지 않아요' },
  { value: 'HARD_TO_USE', label: '사용하기 어려워요' },
  { value: 'OTHER', label: '다른 이유가 있어요' },
];

export function winterRefundReasonLabel(reason: string | null | undefined): string | null {
  return WINTER_REFUND_REASONS.find((item) => item.value === reason)?.label ?? null;
}

export type WinterScheduleNext = { week: number; step: string; label: string; opensOn: string };

/** 한 주의 요일 활동. step은 READ(월) TALK(수) CREATE(금) REVIEW(토)다. */
export type WinterScheduleStep = { step: string; label: string; opensOn: string; open: boolean };

/** storyId는 그 주의 그림책이다. 아직 정하지 않은 주차는 null이다. */
export type WinterScheduleWeek = { week: number; storyId: string | null; steps: WinterScheduleStep[] };

export type WinterSchedule = {
  startsOn: string;
  endsOn: string;
  today: string;
  day: number | null;
  /** 예전 서버는 보내지 않았다. 없으면 빈 목록으로 본다. */
  weeks?: WinterScheduleWeek[];
  next: WinterScheduleNext | null;
};

export type WinterOrderMine = {
  order: WinterOrder | null;
  bank: WinterOrderBank | null;
  passOpen: boolean;
  schedule: WinterSchedule | null;
};

export type WinterOrderPlaceResult = { created: boolean; order: WinterOrder; bank: WinterOrderBank | null };

/** 주문 본문. 경로 칸은 winterPreregEntryBody(analytics)에서 가져온다. 없으면 null. */
export type WinterOrderPlaceInput = {
  termsAgreed: true;
  product: WinterProduct;
  entryFrom: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  /** 프리미엄 맞춤 PDF·실물책을 만들 아이. 프리미엄이면 필수, 기본형은 보내지 않는다. */
  childId?: string | null;
  /** 프리미엄 실물책 배송지. 프리미엄이면 필수다. */
  shipping?: WinterShippingInput | null;
};

export type WinterDepositInput = { depositorName: string; depositedAt?: string; amount?: string };

export class WinterOrderApiError extends Error {
  constructor(
    message: string,
    public readonly code?: string,
    public readonly status?: number,
  ) {
    super(message);
  }
}

function request<T>(path: string, init: RequestInit, token: string, options: RequestOptions = {}): Promise<T> {
  return requestJson(WinterOrderApiError, path, init, { baseUrl: apiBaseUrl, ...options, token });
}

export function fetchWinterOrderQuote(token: string, options?: RequestOptions): Promise<WinterOrderQuote> {
  return request('/v1/winter-order/quote', { method: 'GET' }, token, options);
}

export function fetchMyWinterOrder(token: string, options?: RequestOptions): Promise<WinterOrderMine> {
  return request('/v1/winter-order/me', { method: 'GET' }, token, options);
}

export function placeWinterOrder(token: string, input: WinterOrderPlaceInput, options?: RequestOptions): Promise<WinterOrderPlaceResult> {
  return request('/v1/winter-order', { method: 'POST', body: JSON.stringify(input) }, token, options);
}

export function cancelMyWinterOrder(token: string, options?: RequestOptions): Promise<WinterOrderMine> {
  return request('/v1/winter-order/me/cancel', { method: 'POST' }, token, options);
}

export function sendWinterDepositCheck(token: string, input: WinterDepositInput, options?: RequestOptions): Promise<WinterOrderMine> {
  return request('/v1/winter-order/me/deposit-check', { method: 'POST', body: JSON.stringify(input) }, token, options);
}

export function requestWinterRefund(token: string, reason: WinterRefundReason | null = null, options?: RequestOptions): Promise<WinterOrderMine> {
  return request('/v1/winter-order/me/refund', { method: 'POST', body: JSON.stringify({ reason }) }, token, options);
}

/** 프리미엄 배송지 넣기·고치기. 입금 대기, 확인 중, 이용 중 주문만 된다. */
export function saveWinterShipping(token: string, input: WinterShippingInput, options?: RequestOptions): Promise<WinterOrderMine> {
  return request('/v1/winter-order/me/shipping', { method: 'PUT', body: JSON.stringify(input) }, token, options);
}

/** 원고를 그대로 인쇄하기로 한다(MY-25 '이대로 책 만들기'). 원고 확인 단계에서만 된다. */
export function confirmWinterBook(token: string, options?: RequestOptions): Promise<WinterOrderMine> {
  return request('/v1/winter-order/me/book/confirm', { method: 'POST' }, token, options);
}

/** 고칠 곳을 보내 원고를 편집 단계로 돌린다(MY-25 '고칠 곳 보내기'). */
export function sendWinterBookFix(token: string, note: string, options?: RequestOptions): Promise<WinterOrderMine> {
  return request('/v1/winter-order/me/book/fix', { method: 'POST', body: JSON.stringify({ note }) }, token, options);
}
