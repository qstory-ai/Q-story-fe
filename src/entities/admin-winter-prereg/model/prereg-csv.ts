import type { AdminPreregItem, WinterOrderStatus } from '../api/admin-winter-prereg-api';

export const orderStatusLabels: Record<WinterOrderStatus, string> = {
  PENDING: '입금 대기', CHECKING: '입금 확인 중', PAID: '결제 완료', CANCELED: '주문 취소', EXPIRED: '기한 지남',
  REFUND_REQUESTED: '환불 요청', REFUNDED: '환불 끝',
};

export const productLabels: Record<string, string> = { BASIC: '기본형', PREMIUM: '프리미엄', UNDECIDED: '미정' };

/** 살아 있는 주문(BE WinterOrderStatus.ACTIVE). 이 주문이 있으면 1월 4일 안내 메일 대상에서 뺀다. */
export const LIVE_ORDER: ReadonlySet<WinterOrderStatus> = new Set(['PENDING', 'CHECKING', 'PAID', 'REFUND_REQUESTED']);

/** 1월 4일 구매 안내 메일 대상. 취소하지 않았고, 받기로 했고, 살아 있는 주문이 없다. */
export function isMailTarget(item: AdminPreregItem): boolean {
  return !item.canceledAt && item.purchaseMailOptIn && !(item.orderStatus && LIVE_ORDER.has(item.orderStatus));
}

/** 2026-12-28T10:05:00+09:00 → 2026-12-28 10:05. 서버가 KST로 보내므로 글자만 자른다. */
export function kstText(value: string | null): string {
  if (!value) return '';
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(value);
  return match ? `${match[1]} ${match[2]}` : value;
}

function cell(value: string): string {
  // 엑셀이 =, +, -, @로 시작하는 칸을 수식으로 읽지 않게 앞에 '를 붙인다.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** 화면에 보이는 목록 그대로 CSV를 만든다. 엑셀에서 한글이 깨지지 않게 맨 앞에 BOM을 붙인다. */
export function preregCsv(items: AdminPreregItem[]): string {
  const header = ['신청 시각', '이메일', '회원', '상품', '1월 4일 안내 메일', '메일 대상', '유입 경로', 'utm_source', '상태', '취소 시각', '확인 메일', '주문번호', '주문 상태'];
  const rows = items.map(item => [
    kstText(item.createdAt), item.email, item.member ? '회원' : '비회원', item.product ? productLabels[item.product] ?? item.product : '',
    item.purchaseMailOptIn ? '받기' : '안 받기', isMailTarget(item) ? 'O' : '', item.entryFrom ?? '', item.utmSource ?? '',
    item.canceledAt ? '취소' : '신청 중', kstText(item.canceledAt), item.confirmationSent ? '보냄' : '못 보냄',
    item.orderNo ?? '', item.orderStatus ? orderStatusLabels[item.orderStatus] : '',
  ]);
  return '﻿' + [header, ...rows].map(row => row.map(cell).join(',')).join('\r\n') + '\r\n';
}
