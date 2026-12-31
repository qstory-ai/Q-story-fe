import type { WinterOrderMine, WinterOrderQuote, WinterOrderStatus, WinterProductPrice } from '../api/winter-order-api';

/**
 * 구매 화면(/winter?step=buy, 12/28부터)이 쓰는 판단과 글자 만들기. 서버 호출 없이 값만 받아 정하므로 테스트로 확인한다.
 */

/** 1/4 00:00 KST부터 1/11 23:59까지 판다(1/12 00:00 KST 마감, 피그마 PAY-01·PRE-13). 비회원처럼 quote를 못 부를 때 화면 판단에만 쓴다. */
export const WINTER_ORDER_OPENS_AT = '2027-01-04T00:00:00+09:00';
export const WINTER_ORDER_CLOSES_AT = '2027-01-12T00:00:00+09:00';

/**
 * 지금 판매 화면을 보일지. 보호자는 서버 quote.open을 그대로 따른다(QA 테스트 계정은 늘 열림).
 * quote가 없으면(비회원, 다른 역할, 아직 못 읽음) 기기 시각으로 고른다. 주문은 어차피 서버가 다시 막는다.
 */
export function winterSaleOpen(quote: Pick<WinterOrderQuote, 'open'> | null, now: Date = new Date()): boolean {
  if (quote) return quote.open;
  const t = now.getTime();
  return t >= Date.parse(WINTER_ORDER_OPENS_AT) && t < Date.parse(WINTER_ORDER_CLOSES_AT);
}

export type WinterOrderView =
  | 'loading'
  /** 비회원. 로그인이나 가입 뒤 산다. */
  | 'login'
  /** 판매가 끝난 뒤 들어온 비회원(ERR-03). 이미 산 보호자는 로그인해서 이용권을 본다. */
  | 'closed-login'
  /** 보호자가 아닌 회원. 서버가 403으로 막는다. */
  | 'not-parent'
  | 'before'
  | 'closed'
  /** 주문 전이거나 지난 주문이 취소·만료·환불됐다. 주문 확인 카드를 보인다. */
  | 'form'
  /** 입금 대기(PENDING)나 입금 확인 중(CHECKING). */
  | 'waiting'
  | 'paid'
  | 'refund';

const WAITING: ReadonlySet<WinterOrderStatus> = new Set(['PENDING', 'CHECKING']);

export function selectWinterOrderView(input: {
  auth: 'loading' | 'anonymous' | 'authenticated';
  parent: boolean;
  mine: WinterOrderMine | null;
  quote: WinterOrderQuote | null;
  now?: Date;
}): WinterOrderView {
  const { auth, parent, mine, quote, now = new Date() } = input;
  if (auth === 'loading') return 'loading';
  if (auth === 'anonymous') return now.getTime() >= Date.parse(WINTER_ORDER_CLOSES_AT) ? 'closed-login' : 'login';
  if (!parent) return 'not-parent';
  if (!mine || !quote) return 'loading';
  const status = mine.order?.status;
  if (status === 'PAID') return 'paid';
  if (status === 'REFUND_REQUESTED') return 'refund';
  if (status && WAITING.has(status)) return 'waiting';
  if (quote.open) return 'form';
  const closes = Date.parse(quote.closesAt);
  return Number.isFinite(closes) && now.getTime() >= closes ? 'closed' : 'before';
}

const PRODUCT_NAMES: Record<string, string> = { BASIC: '기본형', PREMIUM: '프리미엄' };

/** "PREMIUM" → "프리미엄". 모르는 값은 받은 글자 그대로. */
export function winterProductName(product: string): string {
  return PRODUCT_NAMES[product] ?? product;
}

/** 고를 수 있는 상품 금액. products가 없는 예전 서버면 맨 위 칸(기본형) 하나다. */
export function winterProductPrices(quote: WinterOrderQuote): WinterProductPrice[] {
  if (quote.products && quote.products.length > 0) return quote.products;
  return [{ product: 'BASIC', listPrice: quote.listPrice, discount: quote.discount, amount: quote.amount }];
}

const DAY_MS = 24 * 60 * 60 * 1000;
const KST_MS = 9 * 60 * 60 * 1000;

/** 한국 날짜 번호(1970-01-01부터 며칠째). 날짜끼리 빼서 D-day를 센다. */
function kstDayNumber(t: number): number {
  return Math.floor((t + KST_MS) / DAY_MS);
}

/**
 * 오픈 안내 카드의 D-day(피그마 card/오픈 안내 3579:12463). 한국 날짜로 센다.
 * - open: 여는 날까지. 1/4 00:00이면 12/28에 7, 1/3에 1, 1/4부터 0.
 * - close: 마지막 날까지. 마감이 1/12 00:00이면 마지막 날은 1/11이라 1/4에 7, 1/11에 0.
 * 시각을 못 읽으면 null. 지난 날은 0으로 둔다.
 */
export function winterDaysLeft(iso: string, kind: 'open' | 'close', now: Date = new Date()): number | null {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return null;
  const target = kstDayNumber(kind === 'close' ? t - 1 : t);
  return Math.max(0, target - kstDayNumber(now.getTime()));
}

/**
 * ISO 시각을 한국 날짜 "1월 4일"로. close면 마감 직전 날("1/12 00:00" → "1월 11일")이다. 못 읽으면 빈 글자.
 */
export function formatWinterDay(iso: string | null | undefined, kind: 'open' | 'close' = 'open'): string {
  if (!iso) return '';
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '';
  const kst = new Date((kind === 'close' ? t - 1 : t) + KST_MS);
  return `${kst.getUTCMonth() + 1}월 ${kst.getUTCDate()}일`;
}

/**
 * 그날 열린 이용권의 마지막 날. 한 달 뒤 전날이다(1월 4일 → 2월 3일). 서버 WinterAdventure.lastDay와 같다.
 * 다음 달에 같은 날이 없으면 그달 마지막 날에서 하루 뺀다(1월 31일 → 2월 27일). 못 읽으면 빈 글자.
 */
export function formatWinterAccessEnd(iso: string | null | undefined, kind: 'open' | 'close'): string {
  const t = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(t)) return '';
  const kst = new Date((kind === 'close' ? t - 1 : t) + KST_MS);
  const y = kst.getUTCFullYear();
  const m = kst.getUTCMonth();
  const lastOfNext = new Date(Date.UTC(y, m + 2, 0)).getUTCDate();
  const end = new Date(Date.UTC(y, m + 1, Math.min(kst.getUTCDate(), lastOfNext)) - DAY_MS);
  return `${end.getUTCMonth() + 1}월 ${end.getUTCDate()}일`;
}

/** "2027-01-04" → "2027. 1. 4"(피그마 PAY-04 영수증). 모양이 다르면 받은 글자 그대로. */
export function formatWinterDotDate(day: string | null | undefined): string {
  if (!day) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!m) return day;
  return `${m[1]}. ${Number(m[2])}. ${Number(m[3])}`;
}

/** 19900 → "19,900원" */
export function formatWon(amount: number): string {
  return `${Math.round(amount).toLocaleString('en-US')}원`;
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** "2027-01-05" → "1월 5일(화)". 모양이 다르면 받은 글자 그대로. */
export function formatWinterDate(day: string | null | undefined): string {
  if (!day) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!m) return day;
  const date = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return `${date.getUTCMonth() + 1}월 ${date.getUTCDate()}일(${WEEKDAYS[date.getUTCDay()]})`;
}

/** ISO 시각을 한국 시간으로 "1월 5일(화) 오후 3:05". 못 읽으면 받은 글자 그대로. */
export function formatWinterDateTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return iso;
  const kst = new Date(t + 9 * 60 * 60 * 1000);
  const hour = kst.getUTCHours();
  const minute = String(kst.getUTCMinutes()).padStart(2, '0');
  const half = hour < 12 ? '오전' : '오후';
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${kst.getUTCMonth() + 1}월 ${kst.getUTCDate()}일(${WEEKDAYS[kst.getUTCDay()]}) ${half} ${hour12}:${minute}`;
}

/** 입금 대기·확인 중 주문 화면이 서버를 다시 읽는 간격. 관리자가 입금 확인을 누르면 새로고침 없이 개통 카드로 바뀐다. */
export const WINTER_ORDER_POLL_MS = 15_000;

/** 입금을 기다리는 주문이면 화면을 열어 둔 동안 주기적으로 다시 읽는다. 그 밖의 상태는 보호자가 움직여야 바뀌어서 읽지 않는다. */
export function shouldPollWinterOrder(status: WinterOrderStatus | null | undefined): boolean {
  return status === 'PENDING' || status === 'CHECKING';
}
