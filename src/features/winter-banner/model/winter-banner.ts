import { childNickname, withParticle } from '@/shared/lib';
import { formatWinterDay } from '@/entities/winter-order';

/** 겨울방학 모험대 안내는 사전 신청 시작 전부터 1월 프로그램이 끝날 때까지만 보인다(기기 시간 기준). */
export const WINTER_BANNER_UNTIL = new Date(2027, 1, 1);

export function isWinterBannerOn(now: Date = new Date()): boolean {
  return now < WINTER_BANNER_UNTIL;
}

/**
 * 배너를 볼 사람. 보호자 홈과 같게 로그인한 보호자(PARENT)에게만, 기간 안에만 보인다.
 * 가입 전 체험·선생님·기관 화면에는 띄우지 않는다.
 */
export function shouldShowWinterBanner(role: string | null | undefined, now: Date = new Date()): boolean {
  return role === 'PARENT' && isWinterBannerOn(now);
}

/**
 * 완독 리포트 배너 제목(피그마 A-04 3208:20939). 아이 이름을 다정하게 불러 "아름이가 만든 이야기,"로 시작한다.
 * 이름을 모르면 "아이가"로 쓴다.
 */
export function winterReportTitle(childName: string | null | undefined): string {
  const nickname = childNickname(childName);
  const who = nickname ? withParticle(nickname, '이/가') : '아이가';
  return `${who} 만든 이야기,\n한 권에 모아 볼까요?`;
}

/**
 * 배너 날짜 문구. 날짜는 서버가 준 시각(사전 신청 상태, 구매 견적)으로 만든다(피그마 HOME-00B · 07B 빨간 칸).
 * 시각을 못 읽으면 빈 글자를 돌려주고, 부르는 쪽이 문구를 통째로 뺀다.
 */
export function winterPreregStartText(opensAt: string | null | undefined): string {
  const day = formatWinterDay(opensAt, 'open');
  return day ? `${day} 사전 신청 시작` : '';
}

export function winterPreregUntilText(closesAt: string | null | undefined): string {
  const day = formatWinterDay(closesAt, 'close');
  return day ? `${day}까지 사전 신청` : '';
}

/**
 * 접수 후 배너 제목과 본문(HOME-07B 3176:10725). 판매 시작일과 마지막 날로 만든다.
 * 마지막 날이 시작일과 같은 달이면 "11일"처럼 날만 쓴다.
 */
export function winterAppliedBannerText(saleOpensAt: string, saleClosesAt: string): { title: string; body: string } {
  const start = formatWinterDay(saleOpensAt, 'open');
  const end = formatWinterDay(saleClosesAt, 'close');
  const sameMonth = start && end && start.split(' ')[0] === end.split(' ')[0];
  const endText = sameMonth ? end.split(' ')[1] : end;
  return {
    title: start ? `${start}부터 할인가로 구매할 수 있어요.` : '할인가로 구매할 수 있어요.',
    body: endText ? `사전 신청한 보호자 이메일로 로그인하면 ${endText}까지 할인이 적용돼요.` : '사전 신청한 보호자 이메일로 로그인하면 할인이 적용돼요.',
  };
}
