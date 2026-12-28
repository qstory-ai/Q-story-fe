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
};

export type WinterScheduleNext = { week: number; step: string; label: string; opensOn: string };

export type WinterSchedule = {
  startsOn: string;
  endsOn: string;
  today: string;
  day: number | null;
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

export function requestWinterRefund(token: string, options?: RequestOptions): Promise<WinterOrderMine> {
  return request('/v1/winter-order/me/refund', { method: 'POST' }, token, options);
}
