import {
  ADVENTURE_DAY,
  readAdventureRecord,
  type AdventureRecord,
  type AdventureReport,
  type AdventureReportDay,
  type AdventureStep,
} from '@/entities/winter-order';

/** 주간 보호자 리포트(시안 RPT-15 · 18 · 22 · 23 · 24 · 27) 문구와 숫자. */

export type ReportDay = AdventureReportDay & { record: AdventureRecord };

export function reportDays(report: Pick<AdventureReport, 'days'>): ReportDay[] {
  return report.days.map((day) => ({ ...day, record: readAdventureRecord(day.done ? day.payload : null) }));
}

const COUNT = ['', '한', '두', '세'];

/** 02 이번 주 모험 기록 첫 줄. 안 한 모험은 이용 기간 안에 이어 할 수 있다고 알려 준다. */
export function reportSummaryLine(days: readonly Pick<ReportDay, 'step' | 'done'>[]): string {
  const done = days.filter((day) => day.done).length;
  if (done === 0) return '이번 주에는 아직 모험을 하지 않았어요. 열린 모험은 이용 기간 안에 언제든 할 수 있어요.';
  if (done >= days.length) return `${COUNT[done] ?? done} 번의 모험을 모두 마쳤어요.`;
  const missing = days.filter((day) => !day.done).map((day) => ADVENTURE_DAY[day.step].title);
  const names = missing.map((name, index) => (index < missing.length - 1 ? `${name}${endsWithBatchim(name) ? '과' : '와'}` : name)).join(' ');
  const last = missing[missing.length - 1];
  return `${COUNT[done] ?? done} 번의 모험을 마쳤어요. ${names}${endsWithBatchim(last) ? '은' : '는'} 주말에 이어 할 수 있어요.`;
}

function endsWithBatchim(word: string): boolean {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return code >= 0 && code <= 11171 && code % 28 !== 0;
}

export type ReportStat = { key: 'read' | 'questions' | 'talk' | 'gifts' | 'minutes'; label: string; value: string; empty: boolean };

/** 02 타일 다섯 개. 기록이 없는 칸은 empty로 두고 회색으로 그린다. */
export function reportStats(days: readonly ReportDay[]): ReportStat[] {
  const read = days.find((day) => day.step === 'READ')?.done ?? false;
  const talk = days.find((day) => day.step === 'TALK')?.done ?? false;
  const done = days.filter((day) => day.done);
  const questions = done.reduce((sum, day) => sum + day.record.questions.length, 0);
  const giftValues = done.map((day) => day.record.gifts).filter((value): value is number => value !== null);
  const minuteValues = done.map((day) => day.record.minutes).filter((value): value is number => value !== null);
  const gifts = giftValues.reduce((a, b) => a + b, 0);
  const minutes = minuteValues.reduce((a, b) => a + b, 0);
  return [
    { key: 'read', label: '그림책', value: read ? '완독' : '읽기 전', empty: !read },
    { key: 'questions', label: '아이의 질문', value: `${questions}개`, empty: questions === 0 },
    { key: 'talk', label: '비밀 우체국', value: talk ? '참여 완료' : '참여 전', empty: !talk },
    { key: 'gifts', label: '보낸 선물', value: giftValues.length ? `${gifts}개` : '기록 전', empty: gifts === 0 },
    { key: 'minutes', label: '활동 시간', value: minuteValues.length ? `${minutes}분` : '기록 전', empty: minutes === 0 },
  ];
}

const CONTEXT: Record<AdventureStep, string> = {
  READ: '그림책을 읽으며',
  TALK: '동글이 편지에 답하며',
  CREATE: '완성한 작품',
};

const MISSING: Record<AdventureStep, string> = {
  READ: '주말에 그림책을 펼쳐 볼 수 있어요',
  TALK: '주말에 동글이의 편지를 열어 볼 수 있어요',
  CREATE: '주말에 동글이에게 줄 여름을 만들 수 있어요',
};

/** 03 아이의 일주일 한 줄. 안 한 날은 이어 할 수 있다고, 마쳤는데 남긴 말이 없으면 그렇다고 쓴다. */
export function timelineLine(day: ReportDay): { context: string; text: string; missing: boolean } {
  if (!day.done) return { context: '아직 참여하지 않았어요', text: MISSING[day.step], missing: true };
  const text = day.step === 'CREATE' ? day.record.title ?? day.record.quote : day.record.quote;
  return { context: day.record.context ?? CONTEXT[day.step], text: text ?? '모험을 마쳤어요. 남긴 말은 없어요.', missing: false };
}

/** 01 한 장면. 정리 글이 없으면 아이가 마지막으로 남긴 말을 쓴다. 아무 말도 없으면 null. */
export function fallbackHighlight(days: readonly ReportDay[]): { context: string; quote: string } | null {
  const day = [...days].reverse().find((item) => item.done && item.record.quote);
  if (!day || !day.record.quote) return null;
  return { context: day.record.context ?? `${ADVENTURE_DAY[day.step].weekday}, ${ADVENTURE_DAY[day.step].title}에서`, quote: day.record.quote };
}

/** 06 상태. 금요일 작품이 담겼는지, 마쳤는데 그림이 없는지, 아직 안 했는지. */
export type BookState = { kind: 'filled'; title: string; leftImage: string | null; rightImage: string } | { kind: 'notSaved'; title: string | null } | { kind: 'filling'; next: AdventureStep };

export function reportBookState(days: readonly ReportDay[]): BookState {
  const create = days.find((day) => day.step === 'CREATE');
  if (create?.done) {
    if (create.record.imageUrl) {
      const read = days.find((day) => day.step === 'READ');
      return { kind: 'filled', title: create.record.title ?? '내가 더한 이야기', leftImage: read?.record.imageUrl ?? null, rightImage: create.record.imageUrl };
    }
    return { kind: 'notSaved', title: create.record.title };
  }
  return { kind: 'filling', next: days.find((day) => !day.done)?.step ?? 'CREATE' };
}
