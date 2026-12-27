import { winterProgramHref, type WinterEntryFrom } from '@/entities/analytics';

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
 * "한 주 동안 어떻게 놀아요?"는 랜딩 프로그램 소개로 보낸다. 랜딩 첫 슬라이드가 겨울 프로그램 안내다.
 * from은 사전신청 경로 통계용이다(winter-entry.ts). 랜딩이 읽어 사전신청 이벤트에 싣는다.
 */
export function winterProgramMoreUrl(from: WinterEntryFrom): string {
  return winterProgramHref('https://qstory.ai.kr', from);
}
