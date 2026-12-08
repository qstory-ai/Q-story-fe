import { newestFirst } from './report-order';

/**
 * 리포트 탭(PAR-10A~E)에서 쓰는 계산. 서버 기록을 화면용으로 묶기만 하고 새 문장은 만들지 않는다.
 */

/** 기록 한 줄의 상태 칩 - 중도 종료 · 독후 활동 완료 · 본편 완료. */
export type RecordStatus = 'exited' | 'activity' | 'completed';

type RecordLike = { id: string; storyId: string; completedAt: string; durationSeconds: number | null; endStatus?: string | null };
type ActivityLike = { storyId: string; activityType: string; createdAt: string };

const DAY = 24 * 60 * 60 * 1000;

/**
 * 이 회차 뒤에 한 독후 활동(읽기 전 활동 제외). 리포트 상세의 활동 고르기(selectReadingActivities)와 같은 창을 쓴다.
 * 읽기 시작부터 다 읽고 하루 뒤까지 남긴 같은 이야기 활동이면 이 회차 것으로 본다.
 */
export function afterActivitiesFor<A extends ActivityLike>(record: RecordLike, activities: readonly A[]): A[] {
  const completed = Date.parse(record.completedAt);
  if (Number.isNaN(completed)) return [];
  const started = completed - Math.max(0, record.durationSeconds ?? 0) * 1000;
  return activities.filter((activity) => {
    if (activity.storyId !== record.storyId || activity.activityType === 'PRE_READING') return false;
    const at = Date.parse(activity.createdAt);
    return !Number.isNaN(at) && at >= started && at <= completed + DAY;
  });
}

export function recordStatus(record: RecordLike, activities: readonly ActivityLike[]): RecordStatus {
  if (record.endStatus === 'EXITED') return 'exited';
  return afterActivitiesFor(record, activities).length > 0 ? 'activity' : 'completed';
}

export type StoryGroup<R extends RecordLike> = {
  storyId: string;
  /** 최신순. 회차 번호는 오래된 것부터 1회차. */
  records: { record: R; round: number }[];
  lastReadAt: string;
};

/** 작품별 보기 - 이야기마다 회차를 모은다. 가장 최근에 읽은 이야기가 먼저 온다. */
export function groupByStory<R extends RecordLike>(records: readonly R[]): StoryGroup<R>[] {
  const groups = new Map<string, R[]>();
  for (const record of newestFirst(records)) {
    const bucket = groups.get(record.storyId);
    if (bucket) bucket.push(record);
    else groups.set(record.storyId, [record]);
  }
  return [...groups.entries()].map(([storyId, items]) => ({
    storyId,
    records: items.map((record, index) => ({ record, round: items.length - index })),
    lastReadAt: items[0].completedAt,
  }));
}

/** 이 이야기의 몇 번째 회차인지(오래된 것부터 1). */
export function roundOf(records: readonly RecordLike[], target: RecordLike): number {
  const same = newestFirst(records.filter((record) => record.storyId === target.storyId));
  const index = same.findIndex((record) => record.id === target.id);
  return index < 0 ? 1 : same.length - index;
}

export type ReadingSummary = {
  readCount: number;
  completedCount: number;
  resultCount: number;
  totalMinutes: number;
  firstAt: string | null;
  lastAt: string | null;
};

/** 사이드바 "OO의 독서 기록"과 종합 리포트 01 숫자. 결과물은 읽기 전 활동을 빼고 센다. */
export function readingSummary(records: readonly RecordLike[], activities: readonly ActivityLike[]): ReadingSummary {
  const ordered = newestFirst(records);
  const seconds = ordered.reduce((sum, record) => sum + Math.max(0, record.durationSeconds ?? 0), 0);
  return {
    readCount: ordered.length,
    completedCount: ordered.filter((record) => record.endStatus !== 'EXITED').length,
    resultCount: activities.filter((activity) => activity.activityType !== 'PRE_READING').length,
    totalMinutes: Math.round(seconds / 60),
    firstAt: ordered[ordered.length - 1]?.completedAt ?? null,
    lastAt: ordered[0]?.completedAt ?? null,
  };
}

const COUNT_WORD = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];

/** "다섯 번" - 열 번까지는 우리말로, 그 뒤는 숫자로. */
export function countWord(count: number): string {
  return count > 0 && count < COUNT_WORD.length ? `${COUNT_WORD[count]} 번` : `${count}번`;
}

/** 같은 날(로컬 날짜)인지. */
export function sameLocalDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** 일요일 시작 6주 달력 칸. */
export function monthCells(month: Date): Date[] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const start = new Date(first.getFullYear(), first.getMonth(), 1 - first.getDay());
  return Array.from({ length: 42 }, (_, index) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + index));
}

/** 마지막 주가 모두 다음 달이면 잘라 5주로 보여 준다. */
export function visibleMonthCells(month: Date): Date[] {
  const cells = monthCells(month);
  const lastWeek = cells.slice(35);
  return lastWeek.every((day) => day.getMonth() !== month.getMonth()) ? cells.slice(0, 35) : cells;
}
