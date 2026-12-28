import { apiBaseUrl } from '@/shared/config';
import { requestJson } from '@/shared/api';

/**
 * 관리자 모험대 이용권(BE winterorder WinterOrderAdminController). 승인 관리자만 부를 수 있다.
 * 보호자 계정을 찾아 이용권을 바로 주고(결제 완료 주문을 만든다), 열린 이용권의 1일 차·상품을 바꾸거나 끝낸다.
 * 줄 때는 목록에서 본 최근 주문 id, 바꿀 때는 목록에서 본 주문 상태를 같이 보낸다. 그새 바뀌었으면 서버가 409로 막는다.
 */
export class AdminWinterPassApiError extends Error {
  constructor(message: string, public readonly code?: string, public readonly status?: number) {
    super(message);
    this.name = 'AdminWinterPassApiError';
  }
}

export type WinterProduct = 'BASIC' | 'PREMIUM';
export type WinterOrderStatus = 'PENDING' | 'CHECKING' | 'PAID' | 'CANCELED' | 'EXPIRED' | 'REFUND_REQUESTED' | 'REFUNDED';

/** 주문 한 건(BE AdminItem). 날짜는 YYYY-MM-DD, 시각은 +09:00가 붙은 ISO 문자열이다. */
export type WinterOrderItem = {
  id: string; orderNo: string; status: WinterOrderStatus; product: WinterProduct; accountEmail: string | null;
  amount: number; discount: number; accessStartsOn: string; accessEndsOn: string; createdAt: string | null;
  paidAt: string | null; adminNote: string | null; entryFrom: string | null;
  /** 입금 기한과 보호자가 보낸 입금 정보(ORD-03). 보내지 않았으면 null이다. */
  depositDeadlineAt?: string | null; depositorName?: string | null; depositedAt?: string | null; depositedAmount?: string | null;
  /** 프리미엄 실물책을 만들 아이. 기본형이나 관리자 부여 주문은 null이다. */
  bookChildName?: string | null;
  /** 프리미엄 실물책 배송지와 동의 시각. 기본형이거나 아직 받지 않았으면 null이다. */
  shipping?: { name: string; phone: string; zip: string; address: string; addressDetail: string | null } | null;
  shippingAgreedAt?: string | null;
  /** 보호자가 환불 요청 때 고른 사유 코드(SCHEDULE 등). 고르지 않았으면 null이다. */
  refundReason?: string | null;
};
export type WinterPassItem = {
  userId: string; name: string | null; detail: string | null; qaTestAccount: boolean; prereg: boolean; passOpen: boolean;
  order: WinterOrderItem | null;
};
/** discount는 사전신청 할인, amount는 할인을 뺀 금액이다. 사전신청하지 않은 계정은 listPrice를 낸다. */
export type WinterProductPrice = { product: WinterProduct; listPrice: number; discount: number; amount: number };
export type WinterPassPage = { items: WinterPassItem[]; hasNext: boolean; products: WinterProductPrice[] };

export type WinterPassGrant = { product: WinterProduct; note: string; startsOn: string | null; expectedOrderId: string | null };
export type WinterOrderAction =
  | { action: 'CONFIRM'; note?: string | null }
  | { action: 'CANCEL'; note?: string | null }
  | { action: 'SET_START'; startsOn: string }
  | { action: 'CHANGE_PRODUCT'; product: WinterProduct }
  | { action: 'REFUND'; note?: string | null };

const options = (token: string) => ({ baseUrl: apiBaseUrl, token });

export function listWinterPasses(token: string, query: string, page: number, signal?: AbortSignal) {
  return requestJson<WinterPassPage, AdminWinterPassApiError>(AdminWinterPassApiError, `/v1/admin/winter-passes?${winterPassQuery(query, page)}`,
    { method: 'GET', signal, cache: 'no-store' }, options(token));
}

export function grantWinterPass(token: string, userId: string, grant: WinterPassGrant) {
  return requestJson<WinterOrderItem, AdminWinterPassApiError>(AdminWinterPassApiError, `/v1/admin/winter-passes/${userId}/grant`, {
    method: 'POST',
    body: JSON.stringify(grant),
  }, options(token));
}

export function actOnWinterOrder(token: string, order: Pick<WinterOrderItem, 'id' | 'status'>, request: WinterOrderAction) {
  return requestJson<WinterOrderItem, AdminWinterPassApiError>(AdminWinterPassApiError, `/v1/admin/winter-orders/${order.id}/actions`, {
    method: 'POST',
    body: JSON.stringify(winterActionBody(order.status, request)),
  }, options(token));
}

/** 주문 동작 본문. 지금 상태(expectedStatus)와 그 동작에 쓰는 값만 채우고 나머지는 null이다. */
export function winterActionBody(status: WinterOrderStatus, request: WinterOrderAction) {
  return {
    action: request.action,
    expectedStatus: status,
    note: request.action === 'REFUND' || request.action === 'CONFIRM' || request.action === 'CANCEL' ? request.note ?? null : null,
    startsOn: request.action === 'SET_START' ? request.startsOn : null,
    product: request.action === 'CHANGE_PRODUCT' ? request.product : null,
  };
}

/** 보호자 찾기 쿼리. 검색어가 있을 때만 q를 붙인다. */
export function winterPassQuery(query: string, page: number) {
  const params = new URLSearchParams({ page: String(page) });
  if (query.trim()) params.set('q', query.trim());
  return params.toString();
}

/**
 * 1일 차부터 한 달. 서버 WinterAdventure.lastDay(firstDay.plusMonths(1).minusDays(1))와 같다.
 * 다음 달에 같은 날이 없으면 그 달 마지막 날로 맞춘 뒤 하루 뺀다(1/31 → 2/27, java plusMonths와 같다).
 */
export function winterLastDay(startsOn: string) {
  const [year, month, day] = startsOn.split('-').map(Number);
  const daysInNext = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const end = new Date(Date.UTC(year, month, Math.min(day, daysInNext) - 1));
  return end.toISOString().slice(0, 10);
}
