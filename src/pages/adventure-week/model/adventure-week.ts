import { type AdventureDay, type AdventureStep } from '@/entities/winter-order';

/** 서재 모험 주차 화면(LIB-13) 문구. */

export const DAY_DESCRIPTION: Record<AdventureStep, string> = {
  READ: '표지를 보고 상상한 다음, 그림책을 끝까지 읽어요.',
  TALK: '동글이가 보낸 편지를 열고 여름 이야기를 나눠요.',
  CREATE: '동글이에게 선물할 여름을 직접 만들어요.',
};

const TODAY_LABEL: Record<AdventureStep, string> = {
  READ: '그림책 펼쳐 보기',
  TALK: '편지 열어 보기',
  CREATE: '여름 만들러 가기',
};

const WEEKDAY_LONG = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];

function parts(date: string) {
  const [y, m, d] = date.split('-').map(Number);
  return { y, m, d, weekday: new Date(Date.UTC(y, m - 1, d)).getUTCDay() };
}

/** 요일 줄 오른쪽 글. 마친 날은 다시 보기, 안 열린 날은 여는 날짜다. */
export function dayActionLabel(day: Pick<AdventureDay, 'step' | 'state' | 'opensOn'>): string {
  if (day.state === 'done') return '다시 보기';
  if (day.state === 'locked') {
    const { m, d } = parts(day.opensOn);
    return `${m}월 ${d}일에 열려요`;
  }
  return TODAY_LABEL[day.step];
}

/** "2027. 1. 4 (월) – 1. 10 (일)". 리포트 화면도 쓰므로 엔티티에 둔다. */
export { adventureWeekRange as weekRangeLabel } from '@/entities/winter-order';

/** 리포트는 그 주 6일 차 오전 9시(한국 시각)에 열린다. */
export function reportOpensAt(reportOpensOn: string): Date {
  return new Date(`${reportOpensOn}T09:00:00+09:00`);
}

export function reportOpenLine(reportOpensOn: string, now: Date): string {
  if (now.getTime() >= reportOpensAt(reportOpensOn).getTime()) return '이번 주 리포트가 도착했어요.';
  const { m, d, weekday } = parts(reportOpensOn);
  return `${m}월 ${d}일 ${WEEKDAY_LONG[weekday]} 오전 9시에 열려요.`;
}

/** 주간 보호자 리포트(RPT) 주소는 이용권 화면도 쓰므로 엔티티에 둔다. */
export { adventureReportPath } from '@/entities/winter-order';
