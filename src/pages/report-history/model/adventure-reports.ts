import {
  ADVENTURE_DAY,
  ADVENTURE_STEPS,
  addDays,
  adventureWeek,
  adventureWeekName,
  currentAdventureWeek,
  monthDay,
  readAdventureRecord,
  todayKst,
  type AdventureDoneStep,
  type AdventureStep,
  type AdventureWeek,
  type WinterSchedule,
} from '@/entities/winter-order';
import { withParticle } from '@/shared/lib';

/**
 * 리포트 목록의 그림책 모험대 보기(시안 RPT-19 · 20 · 21 · 25 · 26).
 *
 * 한 주의 리포트는 그 주 모험 6일 차(첫날 + 5일) 오전 9시(한국 시각)에 열린다. 서버도 그 전에는 403을 준다.
 * 맨 위 카드는 한 장만 보인다.
 *  - complete(RPT-26): 모든 주의 리포트가 열렸다. 모험록으로 안내한다.
 *  - featured(RPT-19 · 25): 이번 주 리포트가 열렸고 기록이 있다. 이번 주가 아직이면 지난주 리포트를 대신 띄운다.
 *  - preparing(RPT-20): 이번 주 리포트가 아직이고 이번 주 기록이 있다.
 *  - empty(RPT-21): 이번 주 기록이 없다.
 * 지난 리포트는 열린 주 가운데 맨 위 카드에 띄운 주를 뺀 나머지(오름차순), 앞으로 열릴 리포트는 아직 안 열린 주다.
 */

type DoneKey = Pick<AdventureDoneStep, 'week' | 'step' | 'completedAt'>;

export type AdventureListWeek = { week: number; storyId: string | null; mondayOn: string; reportOpensOn: string };

export type AdventureTopCard =
  | { kind: 'complete'; firstMondayOn: string; lastSundayOn: string; weeks: number }
  | { kind: 'featured'; week: AdventureListWeek; fresh: boolean }
  | { kind: 'preparing'; week: AdventureWeek; mondayOn: string }
  | { kind: 'empty'; week: number };

export type AdventureReportList = {
  top: AdventureTopCard | null;
  past: AdventureListWeek[];
  upcoming: AdventureListWeek[];
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** 리포트가 열리는 날 오전 9시(한국 시각)의 시각 값. */
export function reportOpensAt(reportOpensOn: string): number {
  return Date.parse(`${reportOpensOn}T09:00:00+09:00`);
}

function listWeeks(schedule: WinterSchedule): AdventureListWeek[] {
  return (schedule.weeks ?? [])
    .flatMap((row) => {
      const read = row.steps.find((step) => step.step === 'READ');
      return read ? [{ week: row.week, storyId: row.storyId, mondayOn: read.opensOn, reportOpensOn: addDays(read.opensOn, 5) }] : [];
    })
    .sort((a, b) => a.week - b.week);
}

export function adventureReportList(schedule: WinterSchedule | null, done: readonly DoneKey[], now: number = Date.now()): AdventureReportList {
  if (!schedule) return { top: null, past: [], upcoming: [] };
  const weeks = listWeeks(schedule);
  if (weeks.length === 0) return { top: null, past: [], upcoming: [] };
  const opened = weeks.filter((week) => reportOpensAt(week.reportOpensOn) <= now);
  const upcoming = weeks.filter((week) => reportOpensAt(week.reportOpensOn) > now);
  const doneIn = (week: number) => done.some((item) => item.week === week);

  if (upcoming.length === 0) {
    return {
      top: { kind: 'complete', firstMondayOn: weeks[0].mondayOn, lastSundayOn: weeks[weeks.length - 1].reportOpensOn, weeks: weeks.length },
      past: opened,
      upcoming: [],
    };
  }

  const current = currentAdventureWeek(schedule);
  const currentRow = weeks.find((week) => week.week === current) ?? weeks[0];
  const currentOpen = opened.some((week) => week.week === currentRow.week);
  const featured = (week: AdventureListWeek): AdventureReportList => ({
    top: { kind: 'featured', week, fresh: now - reportOpensAt(week.reportOpensOn) < 7 * DAY_MS },
    past: opened.filter((item) => item.week !== week.week),
    upcoming,
  });

  if (currentOpen) {
    if (doneIn(currentRow.week)) return featured(currentRow);
    return { top: { kind: 'empty', week: currentRow.week }, past: opened.filter((item) => item.week !== currentRow.week), upcoming };
  }
  const waiting = upcoming.filter((item) => item.week !== currentRow.week);
  if (doneIn(currentRow.week)) {
    const week = adventureWeek(schedule, done, currentRow.week);
    if (week) return { top: { kind: 'preparing', week, mondayOn: currentRow.mondayOn }, past: opened, upcoming: waiting };
  }
  const previous = [...opened].reverse().find((item) => doneIn(item.week));
  if (previous) return featured(previous);
  return { top: { kind: 'empty', week: currentRow.week }, past: opened, upcoming: waiting };
}

/* ------------------------------------------------------------ 문구 */

const WEEKDAY_LONG = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];

/** "1월 16일 토요일 오전 9시" */
export function reportOpensLabel(reportOpensOn: string): string {
  const weekday = WEEKDAY_LONG[new Date(`${reportOpensOn}T00:00:00Z`).getUTCDay()];
  return `${monthDay(reportOpensOn)} ${weekday} 오전 9시`;
}

/** "1월 4일 – 1월 10일" */
export function weekRangeLabel(fromOn: string, toOn: string): string {
  return `${monthDay(fromOn)} – ${monthDay(toOn)}`;
}

/** "2주차 · 마음을 잇는 친구". 이야기 제목을 알면 제목을, 모르면 걸음 이름을 쓴다. */
export function weekRowLabel(week: number, storyTitle?: string | null): string {
  return `${week}주차 · ${storyTitle || adventureWeekName(week)}`;
}

/** 준비 중 카드 셋째 줄. 첫 주는 "첫 리포트는", 그다음부터는 "2주차 리포트는". */
export function preparingLine(week: number, reportOpensOn: string): string {
  return `${week === 1 ? '첫 리포트는' : `${week}주차 리포트는`} ${reportOpensLabel(reportOpensOn)}에 열려요.`;
}

/** 모험 기록 카드 첫 문장. 처음 마친 모험 날짜(한국 날짜)다. 기록이 없으면 null. */
export function adventureStartedLine(done: readonly DoneKey[]): string | null {
  const first = done.map((item) => Date.parse(item.completedAt)).filter(Number.isFinite).sort((a, b) => a - b)[0];
  return first === undefined ? null : `${monthDay(todayKst(new Date(first)))}에 모험을 시작했어요.`;
}

const COUNT_WORDS = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟'];

function countWord(n: number): string {
  return COUNT_WORDS[n] ?? String(n);
}

/** 모험록 완성 카드 한 줄. "네 권의 그림책과 아름이가 만든 네 작품을 담았어요." */
export function completeLine(nickname: string, books: number, works: number): string {
  if (books === 0 && works === 0) return '이번 모험대의 리포트를 다시 볼 수 있어요.';
  if (works === 0) return `${countWord(books)} 권의 그림책을 담았어요.`;
  if (books === 0) return `${withParticle(nickname, '이/가')} 만든 ${countWord(works)} 작품을 담았어요.`;
  return `${countWord(books)} 권의 그림책과 ${withParticle(nickname, '이/가')} 만든 ${countWord(works)} 작품을 담았어요.`;
}

export type FeaturedStory = {
  quote: string | null;
  line: string | null;
  imageUrl: string | null;
  doneSteps: AdventureStep[];
};

/**
 * 열린 리포트 카드의 큰 따옴표 문장과 한 줄, 그림.
 * - 문장: 리포트 정리 글의 한 장면(insights.highlight.quote). 없으면 아이가 마지막으로 남긴 말.
 * - 한 줄: 금요일 작품 이름이 있으면 "아름이가 동글이에게 수박 수영장을 선물했어요." 없으면 정리 글 본문.
 *   작품 이름 앞의 "동글이의"는 뗀다.
 * - 그림: 금요일 그림, 없으면 월요일 그림. 둘 다 없으면 null(화면이 표지로 채운다).
 */
export function featuredStory(
  done: readonly (Pick<AdventureDoneStep, 'week' | 'step'> & { payload?: Record<string, unknown> | null })[],
  week: number,
  nickname: string,
  highlight: { quote: string; body: string | null } | null,
): FeaturedStory {
  const rows = done.filter((item) => item.week === week);
  const record = (step: AdventureStep) => {
    const row = rows.find((item) => item.step === step);
    return row ? readAdventureRecord(row.payload) : null;
  };
  const read = record('READ');
  const create = record('CREATE');
  // 작품 이름이 "동글이의 수박 수영장"이면 "동글이에게 동글이의 ..."가 되지 않게 앞의 "동글이의"를 뗀다(시안 RPT-19).
  const gift = create?.title?.replace(/^동글이의\s+/, '') || null;
  const lastQuote = [...ADVENTURE_STEPS].reverse().map((step) => record(step)?.quote ?? null).find((quote) => quote) ?? null;
  return {
    quote: highlight?.quote ?? lastQuote,
    line: gift ? `${withParticle(nickname, '이/가')} 동글이에게 ${withParticle(gift, '을/를')} 선물했어요.` : highlight?.body ?? null,
    imageUrl: create?.imageUrl ?? read?.imageUrl ?? null,
    doneSteps: ADVENTURE_STEPS.filter((step) => rows.some((item) => item.step === step)),
  };
}

/** "월 완료" */
export function doneChipLabel(step: AdventureStep): string {
  return `${ADVENTURE_DAY[step].short} 완료`;
}
