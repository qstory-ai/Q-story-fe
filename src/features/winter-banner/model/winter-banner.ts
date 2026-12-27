import { childNickname, withParticle } from '@/shared/lib';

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
