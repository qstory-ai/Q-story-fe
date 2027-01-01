import type { AdventureDoneStep } from '../api/winter-adventure-api';
import type { WinterOrder, WinterSchedule } from '../api/winter-order-api';
import { addDays, dottedDate, monthDay } from './adventure-home';
import { winterProductName } from './order-state';

/**
 * 마이페이지 홈과 이용권 화면의 모험대 이용권 요약(시안 MY-18 · 19 · 20).
 * 이용 기간은 주문의 accessStartsOn ~ accessEndsOn이고, 오늘은 서버 일정의 today(한국 날짜)를 쓴다.
 */

export type WinterPassState = 'upcoming' | 'active' | 'ended';

export type WinterPassSummary = {
  state: WinterPassState;
  /** "4주 기본형" */
  productLabel: string;
  /** "2027. 1. 4 – 2. 3" */
  rangeLabel: string;
  /** "2월 3일까지" */
  untilLabel: string;
  /** 이용 기간 날짜 수(1월 4일 ~ 2월 3일이면 31). */
  totalDays: number;
  /** 오늘이 며칠째인지. 시작 전이면 0, 끝났으면 totalDays다. */
  dayIndex: number;
  /** 남은 날. 오늘을 빼고 마지막 이용일까지 센다(1월 7일이면 27일, 2월 3일이면 0). */
  daysLeft: number;
  /** 이용 중 남은 날 표기. "27일 남음", 마지막 날은 "오늘까지 이용 가능". 마지막 날 다음 날 0시부터는 ended라 "이용 종료"다. */
  leftLabel: string;
  /** 진행 막대 비율(0~1). */
  progress: number;
};

function daysBetween(from: string, to: string): number {
  const [fy, fm, fd] = from.split('-').map(Number);
  const [ty, tm, td] = to.split('-').map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86_400_000);
}

/** 한국 날짜 'YYYY-MM-DD'. 일정이 없을 때만 쓴다. */
export function todayKst(now: Date = new Date()): string {
  return new Date(now.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** "2027. 1. 4 – 2. 3". 해가 바뀌면 끝 날짜에도 해를 쓴다. */
export function winterPassRange(startsOn: string, endsOn: string): string {
  const sameYear = startsOn.slice(0, 4) === endsOn.slice(0, 4);
  const [, m, d] = endsOn.split('-').map(Number);
  return `${dottedDate(startsOn)} – ${sameYear ? `${m}. ${d}` : dottedDate(endsOn)}`;
}

export function winterPassSummary(
  order: Pick<WinterOrder, 'product' | 'accessStartsOn' | 'accessEndsOn'>,
  today: string,
): WinterPassSummary {
  const totalDays = Math.max(1, daysBetween(order.accessStartsOn, order.accessEndsOn) + 1);
  const raw = daysBetween(order.accessStartsOn, today) + 1;
  const state: WinterPassState = raw < 1 ? 'upcoming' : raw > totalDays ? 'ended' : 'active';
  const dayIndex = Math.min(totalDays, Math.max(0, raw));
  const daysLeft = state === 'upcoming' ? totalDays : totalDays - dayIndex;
  return {
    state,
    productLabel: `${Math.round(totalDays / 7)}주 ${winterProductName(order.product)}`,
    rangeLabel: winterPassRange(order.accessStartsOn, order.accessEndsOn),
    untilLabel: `${monthDay(order.accessEndsOn)}까지`,
    totalDays,
    dayIndex,
    daysLeft,
    leftLabel: state === 'active' && daysLeft === 0 ? '오늘까지 이용 가능' : `${daysLeft}일 남음`,
    progress: dayIndex / totalDays,
  };
}

/** 시작 전이면 시작까지 남은 날(1월 4일이 내일이면 1). */
export function daysUntilStart(startsOn: string, today: string): number {
  return Math.max(0, daysBetween(today, startsOn));
}

export type WinterPassRecord = { books: number; adventures: number; works: number; reports: number };

/**
 * 이용이 끝난 뒤 "4주 동안 남긴 것"(MY-20).
 * 읽은 그림책은 월요일 모험을 마친 주, 마친 모험은 월·수·금 모험 수, 만든 작품은 금요일 모험 수다.
 * 받은 리포트는 그 주 첫날에서 5일 뒤(6일 차)가 오늘이거나 지난 주 수다.
 */
export function winterPassRecord(done: readonly Pick<AdventureDoneStep, 'week' | 'step'>[], schedule: WinterSchedule | null): WinterPassRecord {
  const adventureSteps = done;
  const books = new Set(adventureSteps.filter((item) => item.step === 'READ').map((item) => item.week)).size;
  const works = adventureSteps.filter((item) => item.step === 'CREATE').length;
  const reports = schedule
    ? (schedule.weeks ?? []).filter((week) => {
        const read = week.steps.find((step) => step.step === 'READ');
        return read ? addDays(read.opensOn, 5) <= schedule.today : false;
      }).length
    : 0;
  return { books, adventures: adventureSteps.length, works, reports };
}
