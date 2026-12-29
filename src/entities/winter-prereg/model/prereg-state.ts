import type { WinterPreregStatus } from '../api/winter-prereg-api';

/**
 * 사전신청 화면과 배너가 함께 쓰는 판단. 서버 호출 없이 값만 받아 정하므로 테스트로 확인한다.
 */

/** 12/28 00:00 KST 오픈, 1/3까지 신청(1/4 00:00 KST 마감, 그날 구매가 열린다. 피그마 PRE-13). 상태 API를 못 읽었을 때만 쓴다. */
export const WINTER_PREREG_OPENS_AT = '2026-12-28T00:00:00+09:00';
export const WINTER_PREREG_CLOSES_AT = '2027-01-04T00:00:00+09:00';

export type WinterPreregPhase = 'before' | 'open' | 'closed';

/**
 * 상태 API를 못 읽었을 때 쓰는 값. 기기 시간 기준이라 배너 문구에만 믿고 쓴다.
 * 신청은 어차피 서버가 다시 막는다(409 WINTER_PREREG_CLOSED).
 */
export function fallbackWinterPreregStatus(now: Date = new Date()): WinterPreregStatus {
  const t = now.getTime();
  return {
    eventCode: 'winter-2027-1',
    open: t >= Date.parse(WINTER_PREREG_OPENS_AT) && t < Date.parse(WINTER_PREREG_CLOSES_AT),
    opensAt: WINTER_PREREG_OPENS_AT,
    closesAt: WINTER_PREREG_CLOSES_AT,
    guestVerificationAvailable: true,
  };
}

/**
 * 열림은 서버 값(open)을 그대로 따른다. 닫혀 있을 때 오픈 전인지 마감 뒤인지만 시각으로 나눈다.
 * 기기 시간이 틀려도 신청 버튼이 잘못 열리지는 않는다(문구만 달라질 수 있다).
 */
export function winterPreregPhase(status: Pick<WinterPreregStatus, 'open' | 'closesAt'>, now: Date = new Date()): WinterPreregPhase {
  if (status.open) return 'open';
  const closes = Date.parse(status.closesAt);
  return Number.isFinite(closes) && now.getTime() >= closes ? 'closed' : 'before';
}

export type WinterPreregView =
  | 'loading'
  | 'before'
  | 'closed'
  /** 회원이 이미 신청함. 폼 없이 신청 내역을 보여 준다. */
  | 'applied'
  | 'member-form'
  /** 보호자가 아닌 회원(선생님·원장 등). 서버가 403으로 막으니 폼 대신 안내를 보인다. */
  | 'not-parent'
  | 'guest-form'
  /** 비회원 인증을 받지 않는 서버. 회원가입이나 로그인 뒤 신청하게 한다. */
  | 'guest-login-only';

/**
 * 화면 상태 고르기.
 * - 이미 신청한 회원은 마감 뒤에도 신청 내역을 본다.
 * - 회원의 /me를 아직 못 받았으면 기다린다. /me가 실패하면(applied=false로 넘긴다) 폼을 보인다. 다시 신청해도 서버가 기존 신청을 돌려준다.
 * - 보호자가 아닌 회원은 신청할 수 없다(서버 403 FORBIDDEN). /me도 늘 applied=false라 부르지 않고, 열린 기간에는 안내만 보인다.
 */
export function selectWinterPreregView(input: {
  auth: 'loading' | 'anonymous' | 'authenticated';
  phase: WinterPreregPhase | null;
  /** 회원의 /me 결과. null이면 아직 모름. */
  applied: boolean | null;
  guestVerificationAvailable: boolean;
  /** 로그인한 계정이 보호자(PARENT)인지. 비회원이면 보지 않는다. */
  parent: boolean;
}): WinterPreregView {
  const { auth, phase, applied, guestVerificationAvailable, parent } = input;
  if (auth === 'loading' || phase === null) return 'loading';
  if (auth === 'authenticated' && !parent) {
    if (phase === 'before') return 'before';
    if (phase === 'closed') return 'closed';
    return 'not-parent';
  }
  if (auth === 'authenticated') {
    if (applied === null) return 'loading';
    if (applied) return 'applied';
  }
  if (phase === 'before') return 'before';
  if (phase === 'closed') return 'closed';
  if (auth === 'authenticated') return 'member-form';
  return guestVerificationAvailable ? 'guest-form' : 'guest-login-only';
}

/** 사전신청 페이지 주소. from과 utm만 이어 붙인다. 구매 카드(step=buy)에서 로그인하러 갔으면 구매 카드로 돌아온다. */
const CARRIED_KEYS = ['from', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content'];

export function winterPreregPath(search = ''): string {
  const params = new URLSearchParams(search);
  const kept = new URLSearchParams();
  for (const key of CARRIED_KEYS) {
    const value = params.get(key);
    if (value) kept.set(key, value);
  }
  if (params.get('step') === 'buy') kept.set('step', 'buy');
  const qs = kept.toString();
  return qs ? `/winter?${qs}` : '/winter';
}

/** 로그인하고 사전신청 페이지로 돌아오는 주소. from과 utm을 지킨다. */
export function winterLoginPath(search = ''): string {
  return `/?${new URLSearchParams({ flow: 'sign-in', next: winterPreregPath(search) }).toString()}`;
}

/** 보호자로 가입하고 사전신청 페이지로 돌아오는 주소. utm은 가입 첫 유입 기록에도 쓰이게 같이 넘긴다. */
export function winterSignupPath(search = ''): string {
  const qs = new URLSearchParams({ role: 'parent', next: winterPreregPath(search) });
  const params = new URLSearchParams(search);
  for (const key of CARRIED_KEYS.slice(1)) {
    const value = params.get(key);
    if (value) qs.set(key, value);
  }
  return `/signup?${qs.toString()}`;
}

export type WinterBannerCta =
  /** 오픈 전. "12월 28일 사전 신청 시작" 예고만 둔다. */
  | { kind: 'teaser' }
  | { kind: 'apply'; label: string; path: string }
  | { kind: 'applied'; label: string; path: string }
  | { kind: 'closed'; label: string; path: string };

/** 신청 내역 화면에서 돌아갈 자리. 배너가 있던 곳으로 돌려보낸다. */
export type WinterBackTo = 'home' | 'report';

export function winterBackTo(search = ''): WinterBackTo | null {
  const back = new URLSearchParams(search).get('back');
  return back === 'home' || back === 'report' ? back : null;
}

/** 신청 내역 화면 주소. 통계용 from과 섞이지 않게 돌아갈 자리는 back으로 넘긴다. */
export function winterHistoryPath(back: WinterBackTo | null = null): string {
  return back ? `/winter?view=me&back=${back}` : '/winter?view=me';
}

/**
 * 앱 안 배너(보호자 홈 등)의 버튼. 열리면 앱 안 /winter 상세로 보낸다.
 * from은 들어온 자리 통계용이다(winter-entry.ts). 신청 내역 확인은 통계에 섞이지 않게 from 대신 back을 붙인다.
 * 리포트 배너는 문구가 조금 다르다(피그마 A-04).
 */
export function winterBannerCta(phase: WinterPreregPhase, applied: boolean, from: string): WinterBannerCta {
  const back: WinterBackTo = from === 'report' ? 'report' : 'home';
  if (applied) return { kind: 'applied', label: '내 신청 내역 확인하기', path: winterHistoryPath(back) };
  if (phase === 'before') return { kind: 'teaser' };
  if (phase === 'closed') return { kind: 'closed', label: '겨울 모험대 안내 보기', path: `/winter?from=${encodeURIComponent(from)}` };
  const label = from === 'report' ? '4주 프로그램과 할인 혜택 보기' : '4주 일정과 사전 신청 혜택 보기';
  return { kind: 'apply', label, path: `/winter?from=${encodeURIComponent(from)}` };
}

/** 희망 상품 표시 이름. */
export function winterProductLabel(product: string | null | undefined): string {
  if (product === 'BASIC') return '기본형';
  if (product === 'PREMIUM') return '프리미엄';
  if (product === 'UNDECIDED') return '아직 고민 중';
  return '고르지 않음';
}
