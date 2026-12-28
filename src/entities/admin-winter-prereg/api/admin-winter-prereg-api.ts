import { apiBaseUrl } from '@/shared/config';
import { requestJson } from '@/shared/api';

/**
 * 관리자 사전신청 목록(BE GET /v1/admin/winter-preregs). 승인 관리자만 부를 수 있다.
 * 목록은 한 번에 다 온다. includeCanceled를 켜면 취소한 신청도 온다. 숫자(summary)는 늘 취소하지 않은 신청 기준이다.
 */
export class AdminWinterPreregApiError extends Error {
  constructor(message: string, public readonly code?: string, public readonly status?: number) {
    super(message);
    this.name = 'AdminWinterPreregApiError';
  }
}

export type WinterOrderStatus = 'PENDING' | 'CHECKING' | 'PAID' | 'CANCELED' | 'EXPIRED' | 'REFUND_REQUESTED' | 'REFUNDED';

export type AdminPreregItem = {
  id: string;
  email: string;
  member: boolean;
  product: string | null;
  purchaseMailOptIn: boolean;
  entryFrom: string | null;
  utmSource: string | null;
  createdAt: string | null;
  canceledAt: string | null;
  confirmationSent: boolean;
  orderNo: string | null;
  orderStatus: WinterOrderStatus | null;
};

export type AdminPreregSummary = {
  active: number; canceled: number; members: number; guests: number; mailOptIn: number; ordered: number; mailTargets: number;
};

export type AdminPreregList = { items: AdminPreregItem[]; summary: AdminPreregSummary };

export function listWinterPreregs(token: string, includeCanceled: boolean, signal?: AbortSignal) {
  const params = new URLSearchParams({ includeCanceled: String(includeCanceled) });
  return requestJson<AdminPreregList, AdminWinterPreregApiError>(AdminWinterPreregApiError, `/v1/admin/winter-preregs?${params}`,
    { method: 'GET', signal, cache: 'no-store' }, { baseUrl: apiBaseUrl, token });
}
