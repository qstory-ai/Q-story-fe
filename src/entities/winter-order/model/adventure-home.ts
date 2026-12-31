import type { AdventureDoneStep, AdventureStep } from '../api/winter-adventure-api';
import type { WinterSchedule } from '../api/winter-order-api';

/**
 * 모험대 홈과 서재 1주차 화면이 쓰는 이번 주 상태(시안 HOME-08 · 09 · 11, LIB-13).
 * 서버 일정(schedule.weeks)으로 열린 날을 알고, 아이 기록(done)으로 마친 모험을 안다.
 *
 * - 이번 주: 월요일이 열린 주 가운데 가장 늦은 주. 아직 아무 주도 안 열렸으면 1주차.
 * - 오늘의 모험: 이번 주에서 열렸는데 아직 안 한 첫 모험. 카드 하나만 보라 테두리를 단다.
 * - 오늘의 모험이 없으면 다음에 열릴 모험을 기다린다(HOME-08). 세 모험을 다 마쳤으면 주간 완료다.
 */

export const ADVENTURE_STEPS: readonly AdventureStep[] = ['READ', 'TALK', 'CREATE'];

export const ADVENTURE_DAY: Record<AdventureStep, { weekday: string; title: string; short: string }> = {
  READ: { weekday: '월요일', title: '그림책 세계', short: '월' },
  TALK: { weekday: '수요일', title: '비밀 우체국', short: '수' },
  CREATE: { weekday: '금요일', title: '상상력 연구소', short: '금' },
};

/** 4주 걸음 이름(MY-18). */
export const ADVENTURE_WEEK_NAMES = ['꼬마 발명가', '마음을 잇는 친구', '구름 연구원', '그림책 작가'] as const;

const ORDINALS = ['첫 번째', '두 번째', '세 번째', '네 번째'];

export function adventureWeekName(week: number): string {
  return ADVENTURE_WEEK_NAMES[week - 1] ?? `${week}주차`;
}

export function adventureOrdinal(week: number): string {
  return ORDINALS[week - 1] ?? `${week}번째`;
}

export type AdventureDayState = 'done' | 'today' | 'open' | 'locked';

export type AdventureDay = {
  step: AdventureStep;
  weekday: string;
  title: string;
  opensOn: string;
  state: AdventureDayState;
};

export type AdventureFocus =
  | { kind: 'today'; step: AdventureStep }
  | { kind: 'waiting'; step: AdventureStep; opensOn: string; lastDone: AdventureStep | null }
  | { kind: 'weekDone'; reportOpensOn: string; nextWeekOpensOn: string | null };

export type AdventureWeek = {
  week: number;
  storyId: string | null;
  days: AdventureDay[];
  focus: AdventureFocus;
  /** 그 주 보호자 리포트가 열리는 날. 모험 6일 차(첫날 + 5일) 오전 9시에 열린다. 서버 Step.REVIEW와 같다. */
  reportOpensOn: string;
  doneCount: number;
};

type DoneKey = Pick<AdventureDoneStep, 'week' | 'step'>;

function isAdventureStep(step: string): step is AdventureStep {
  return step === 'READ' || step === 'TALK' || step === 'CREATE';
}

/** 'YYYY-MM-DD'에 days일을 더한다. 시간대와 상관없이 날짜만 센다. */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const value = new Date(Date.UTC(y, m - 1, d + days));
  return value.toISOString().slice(0, 10);
}

/** "1월 8일" */
export function monthDay(date: string): string {
  const [, m, d] = date.split('-').map(Number);
  return `${m}월 ${d}일`;
}

/** "2027. 1. 4" */
export function dottedDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return `${y}. ${m}. ${d}`;
}

/**
 * 이번 주. 월요일이 열린 주 가운데 가장 늦은 주이고, 아무 주도 안 열렸으면 1주차다.
 * 날짜(schedule.today)가 아직 안 된 주는 열려 있어도 이번 주로 치지 않는다. QA 테스트 계정과 dev는 요일 잠금 없이
 * 네 주가 다 열려서, 열림만 보면 홈이 준비 안 된 4주차를 띄웠다. 실제 보호자는 날짜가 되어야 열리므로 결과가 같다.
 */
export function currentAdventureWeek(schedule: WinterSchedule): number {
  const weeks = schedule.weeks ?? [];
  const today = schedule.today;
  let current = 1;
  for (const week of weeks) {
    const started = week.steps.some((step) => step.step === 'READ' && step.open && (!today || step.opensOn <= today));
    if (started) current = Math.max(current, week.week);
  }
  return current;
}

/** 한 주의 요일 카드 세 장과 오늘 할 일. 일정에 그 주가 없으면 null이다. */
export function adventureWeek(schedule: WinterSchedule, done: readonly DoneKey[], week = currentAdventureWeek(schedule)): AdventureWeek | null {
  const row = (schedule.weeks ?? []).find((item) => item.week === week);
  if (!row) return null;
  const doneSet = new Set(done.filter((item) => item.week === week).map((item) => item.step));
  const steps = row.steps.filter((item): item is typeof item & { step: AdventureStep } => isAdventureStep(item.step));
  let todayGiven = false;
  const days: AdventureDay[] = ADVENTURE_STEPS.flatMap((stepName) => {
    const step = steps.find((item) => item.step === stepName);
    if (!step) return [];
    let state: AdventureDayState;
    if (doneSet.has(stepName)) state = 'done';
    else if (!step.open) state = 'locked';
    else if (!todayGiven) {
      state = 'today';
      todayGiven = true;
    } else state = 'open';
    return [{ step: stepName, ...ADVENTURE_DAY[stepName], opensOn: step.opensOn, state }];
  });
  const readOpensOn = days.find((day) => day.step === 'READ')?.opensOn ?? schedule.startsOn;
  const reportOpensOn = addDays(readOpensOn, 5);
  const doneCount = days.filter((day) => day.state === 'done').length;
  const today = days.find((day) => day.state === 'today');
  const locked = days.find((day) => day.state === 'locked');
  const lastDone = [...days].reverse().find((day) => day.state === 'done')?.step ?? null;
  let focus: AdventureFocus;
  if (today) focus = { kind: 'today', step: today.step };
  else if (locked) focus = { kind: 'waiting', step: locked.step, opensOn: locked.opensOn, lastDone };
  else {
    const nextWeek = (schedule.weeks ?? []).find((item) => item.week === week + 1);
    focus = { kind: 'weekDone', reportOpensOn, nextWeekOpensOn: nextWeek?.steps.find((item) => item.step === 'READ')?.opensOn ?? null };
  }
  return { week, storyId: row.storyId, days, focus, reportOpensOn, doneCount };
}

/** 한 아이가 이용 기간 동안 마친 모험 수와 이번 주 몇 번째까지 했는지(MY-19 "세 번의 모험 중 두 번을 마쳤어요"). */
export function adventureChildSummary(schedule: WinterSchedule | null, done: readonly DoneKey[]) {
  const week = schedule ? currentAdventureWeek(schedule) : 1;
  const weekDone = done.filter((item) => item.week === week && isAdventureStep(item.step)).length;
  return { week, weekDone, total: done.length };
}

const COUNT_WORDS = ['', '한', '두', '세'];

/** "1주차 · 세 번의 모험 중 두 번을 마쳤어요". 아직 하나도 안 했으면 null이다. */
export function adventureChildLine(summary: { week: number; weekDone: number; total: number }): string | null {
  if (summary.total === 0) return null;
  if (summary.weekDone >= 3) return `${summary.week}주차 · 세 번의 모험을 모두 마쳤어요`;
  if (summary.weekDone === 0) return `${summary.week}주차 · 이번 주 모험을 기다리고 있어요`;
  return `${summary.week}주차 · 세 번의 모험 중 ${COUNT_WORDS[summary.weekDone]} 번을 마쳤어요`;
}

/** 요일 모험 화면 주소. 월요일은 그림책 세계, 수요일은 비밀 우체국, 금요일은 상상력 연구소다. */
export function adventureStepPath(week: number, step: AdventureStep, childId?: string | null): string {
  const base = `/adventure/${week}/${step.toLowerCase()}`;
  return childId ? `${base}?child=${encodeURIComponent(childId)}` : base;
}

/** 서재 주차 화면(LIB-13). */
export function adventureWeekPath(week: number): string {
  return `/library/adventure/${week}`;
}

/** 주간 보호자 리포트(RPT) 주소. */
export function adventureReportPath(week: number, childId?: string | null): string {
  const base = `/library/adventure/${week}/report`;
  return childId ? `${base}?child=${encodeURIComponent(childId)}` : base;
}
