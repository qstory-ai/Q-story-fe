import type { AdventureDoneStep, AdventureStep } from '../api/winter-adventure-api';
import type { WinterBookStage, WinterOrder } from '../api/winter-order-api';
import { addDays, adventureWeekName, monthDay } from './adventure-home';
import type { WinterPassState } from './winter-pass';

/**
 * 마이페이지 이용권 하위 화면이 쓰는 계산(시안 MY-19B · 20B · 22).
 * - 모험책 제작 단계: 서버 book.stage를 쓰고, 아직 비어 있으면 이용 중은 모으기, 끝났으면 편집으로 본다.
 * - 우리 집 모험 일정: 이용 시작일부터 7일씩 4주를 그린다. 1·3·5일 차가 모험, 7일 차 오전 9시가 주간 리포트다.
 */

export const WINTER_BOOK_STAGES: { stage: WinterBookStage; label: string }[] = [
  { stage: 'COLLECTING', label: '모험 기록 모으기' },
  { stage: 'EDITING', label: '책 편집' },
  { stage: 'PROOF', label: '원고 확인' },
  { stage: 'PRINTING', label: '인쇄' },
  { stage: 'SHIPPING', label: '배송' },
];

export function winterBookStage(order: Pick<WinterOrder, 'book'>, passState: WinterPassState): WinterBookStage {
  return order.book?.stage ?? (passState === 'ended' ? 'EDITING' : 'COLLECTING');
}

/** 원고 확인 단계이고 볼 원고가 있을 때만 '원고 확인하기'를 연다. */
export function winterBookProofReady(order: Pick<WinterOrder, 'book'>): boolean {
  return order.book?.stage === 'PROOF' && (order.book.proofPages?.length ?? 0) > 0;
}

/** 인쇄를 시작하면 배송지는 고객지원으로만 바꾼다. */
export function winterBookLocked(order: Pick<WinterOrder, 'book'>): boolean {
  const stage = order.book?.stage;
  return stage === 'PRINTING' || stage === 'SHIPPING';
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

function weekdayIndex(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** "월" */
export function weekdayShort(date: string): string {
  return WEEKDAYS[weekdayIndex(date)];
}

/** "1월 7일 목요일" */
export function monthDayWeekday(date: string): string {
  return `${monthDay(date)} ${WEEKDAYS[weekdayIndex(date)]}요일`;
}

function daysBetween(from: string, to: string): number {
  const [fy, fm, fd] = from.split('-').map(Number);
  const [ty, tm, td] = to.split('-').map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86_400_000);
}

export type WinterScheduleKind = AdventureStep | 'REPORT' | 'EMPTY';

/** 시안 MY-22 칸 이름. 모험 이름은 일정 칸에서만 '그림책 읽기'로 쓴다. */
export const WINTER_SCHEDULE_LABEL: Record<Exclude<WinterScheduleKind, 'EMPTY'>, string> = {
  READ: '그림책 읽기',
  TALK: '비밀 우체국',
  CREATE: '상상력 연구소',
  REPORT: '주간 리포트',
};

const DAY_KIND: Partial<Record<number, Exclude<WinterScheduleKind, 'EMPTY'>>> = { 0: 'READ', 2: 'TALK', 4: 'CREATE', 6: 'REPORT' };

export type WinterScheduleCell = {
  date: string;
  /** 첫 칸은 "1/4", 나머지는 날짜 숫자. */
  dateLabel: string;
  kind: WinterScheduleKind;
  label: string | null;
  done: boolean;
  today: boolean;
};

export type WinterScheduleRow = { week: number; name: string; current: boolean; cells: WinterScheduleCell[] };

export type WinterScheduleGrid = { weekdays: string[]; rows: WinterScheduleRow[] };

/** 4주 달력. done은 한 아이의 기록이다. 오늘이 기간 밖이면 이번 주 표시가 없다. */
export function winterScheduleGrid(
  startsOn: string,
  endsOn: string,
  today: string,
  done: readonly Pick<AdventureDoneStep, 'week' | 'step'>[],
): WinterScheduleGrid {
  const weeks = Math.max(1, Math.ceil((daysBetween(startsOn, endsOn) + 1) / 7));
  const doneKeys = new Set(done.map((item) => `${item.week}:${item.step}`));
  const offset = daysBetween(startsOn, today);
  const currentWeek = offset >= 0 && offset < weeks * 7 ? Math.floor(offset / 7) + 1 : null;
  const rows: WinterScheduleRow[] = [];
  for (let week = 1; week <= weeks; week += 1) {
    const cells: WinterScheduleCell[] = [];
    for (let day = 0; day < 7; day += 1) {
      const date = addDays(startsOn, (week - 1) * 7 + day);
      const kind: WinterScheduleKind = DAY_KIND[day] ?? 'EMPTY';
      const [, m, d] = date.split('-').map(Number);
      cells.push({
        date,
        dateLabel: week === 1 && day === 0 ? `${m}/${d}` : String(d),
        kind,
        label: kind === 'EMPTY' ? null : WINTER_SCHEDULE_LABEL[kind],
        done: kind !== 'EMPTY' && kind !== 'REPORT' && doneKeys.has(`${week}:${kind}`),
        today: date === today,
      });
    }
    rows.push({ week, name: adventureWeekName(week), current: week === currentWeek, cells });
  }
  return { weekdays: rows[0].cells.map((cell) => weekdayShort(cell.date)), rows };
}

export type WinterScheduleBox = { value: string; sub: string };

export type WinterScheduleSummary = { today: WinterScheduleBox; next: WinterScheduleBox; report: WinterScheduleBox };

/** 요약 세 칸(오늘 · 다음 모험 · 주간 리포트). */
export function winterScheduleSummary(startsOn: string, endsOn: string, today: string): WinterScheduleSummary {
  const total = daysBetween(startsOn, endsOn) + 1;
  const offset = daysBetween(startsOn, today);
  const todayBox: WinterScheduleBox =
    offset < 0
      ? { value: `${-offset}일 뒤 시작`, sub: monthDayWeekday(today) }
      : offset >= total
        ? { value: `${total}일 완료`, sub: monthDayWeekday(today) }
        : { value: `${total}일 중 ${offset + 1}일째`, sub: monthDayWeekday(today) };

  let next: WinterScheduleBox = { value: '모두 열렸어요', sub: `${monthDay(endsOn)}까지 할 수 있어요` };
  let report: WinterScheduleBox = { value: '모두 열렸어요', sub: '모험록에서 다시 볼 수 있어요' };
  let nextFound = false;
  let reportFound = false;
  // 리포트 날 당일은 오전 9시에 열리니 오늘부터 찾는다. 모험은 내일부터 찾는다.
  for (let day = Math.max(0, offset); day < total && !(nextFound && reportFound); day += 1) {
    const kind = DAY_KIND[day % 7];
    if (!kind) continue;
    const date = addDays(startsOn, day);
    if (kind === 'REPORT') {
      if (!reportFound) report = { value: monthDayWeekday(date), sub: '오전 9시에 열려요' };
      reportFound = true;
    } else if (!nextFound && day > offset) {
      next = { value: WINTER_SCHEDULE_LABEL[kind], sub: `${monthDayWeekday(date)}에 열려요` };
      nextFound = true;
    }
  }
  return { today: todayBox, next, report };
}

/** 입금 마감 "1월 11일 23:59"(시안 MY-18C). 자정 마감은 전날 23:59로 쓴다. 못 읽으면 빈 글자. */
export function winterDeadlineLabel(iso: string | null | undefined): string {
  if (!iso) return '';
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '';
  let kst = new Date(t + 9 * 60 * 60 * 1000);
  if (kst.getUTCHours() === 0 && kst.getUTCMinutes() === 0) kst = new Date(kst.getTime() - 60 * 1000);
  const hh = String(kst.getUTCHours()).padStart(2, '0');
  const mm = String(kst.getUTCMinutes()).padStart(2, '0');
  return `${kst.getUTCMonth() + 1}월 ${kst.getUTCDate()}일 ${hh}:${mm}`;
}

/** ISO 시각을 한국 날짜로 "2027. 1. 4"(시안 MY-23 주문한 날·입금 확인). 못 읽으면 빈 글자. */
export function kstDottedDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '';
  const kst = new Date(t + 9 * 60 * 60 * 1000);
  return `${kst.getUTCFullYear()}. ${kst.getUTCMonth() + 1}. ${kst.getUTCDate()}`;
}

export const WINTER_INQUIRY_TOPICS = ['입금했는데 이용권이 안 열려요', '할인 금액이 달라요', '책과 배송', '환불', '다른 문의'] as const;

/** 주문 문의(시안 MY-26)를 고객 의견 한 통으로 보낼 글. 서버 의견 길이(2000자) 안에서 자른다. */
export function winterInquiryMessage(orderNo: string, topic: string, detail: string): string {
  const head = `[주문 문의 ${orderNo} · ${topic}]`;
  const body = detail.trim();
  return (body ? `${head} ${body}` : head).slice(0, 2000);
}
