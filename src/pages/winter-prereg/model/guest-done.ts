import type { WinterPreregApplication } from '@/entities/winter-prereg';

/**
 * 비회원이 방금 신청했거나 인증해서 찾은 신청을 같은 탭에 잠깐 기억해 둔다.
 * - 신청 내역 찾기(/winter?view=find)를 다시 열면 인증번호 없이 완료 화면(PRE-03C·03D)을 바로 보인다.
 * - sessionStorage라 탭을 닫으면 사라지고, 다른 탭이나 다른 기기에서는 인증을 다시 받는다.
 * - 조회 열쇠(guestKey)와 같은 30분만 둔다. 시간이 지나면 지우고 인증부터 다시 한다.
 * - 비회원 조회 화면이 인증을 빼지 않는 이유: 이메일만으로 남의 신청을 보거나 취소하면 안 된다.
 */
export const GUEST_DONE_KEY = 'qstory.winter.guestDone';
export const GUEST_DONE_TTL_MS = 30 * 60 * 1000;

export type GuestDone = {
  application: WinterPreregApplication;
  /** 조회로 받은 열쇠. 방금 신청한 경우에는 없어서 메일 설정과 취소 링크를 숨긴다. */
  guestKey: string | null;
  /** 이 시각(ms)이 지나면 버린다. */
  until: number;
};

export function guestDoneUntil(now: number, expiresAt?: string | null): number {
  const limit = now + GUEST_DONE_TTL_MS;
  const parsed = expiresAt ? Date.parse(expiresAt) : NaN;
  return Number.isFinite(parsed) ? Math.min(parsed, limit) : limit;
}

export function parseGuestDone(raw: string | null | undefined, now: number): GuestDone | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<GuestDone> | null;
    if (!parsed || typeof parsed !== 'object') return null;
    const { application, guestKey, until } = parsed;
    if (typeof until !== 'number' || until <= now || until > now + GUEST_DONE_TTL_MS) return null;
    if (!application || typeof application !== 'object' || typeof application.email !== 'string') return null;
    return { application, guestKey: typeof guestKey === 'string' && guestKey ? guestKey : null, until };
  } catch {
    return null;
  }
}

export function readGuestDone(now = Date.now()): GuestDone | null {
  try {
    const found = parseGuestDone(globalThis.sessionStorage?.getItem(GUEST_DONE_KEY), now);
    if (!found) globalThis.sessionStorage?.removeItem(GUEST_DONE_KEY);
    return found;
  } catch {
    return null;
  }
}

/** 렌더 중에 읽는 용도. 지난 값을 지우지 않고 읽기만 한다. */
export function peekGuestDone(now = Date.now()): GuestDone | null {
  try {
    return parseGuestDone(globalThis.sessionStorage?.getItem(GUEST_DONE_KEY), now);
  } catch {
    return null;
  }
}

export function writeGuestDone(done: GuestDone) {
  try {
    globalThis.sessionStorage?.setItem(GUEST_DONE_KEY, JSON.stringify(done));
  } catch {
    // 저장소가 없으면 다음에 다시 인증한다.
  }
}

/** 메일 설정을 바꾸면 기억한 신청도 같이 바꾼다. 시간은 늘리지 않는다. */
export function updateGuestDoneApplication(application: WinterPreregApplication, now = Date.now()) {
  const current = readGuestDone(now);
  if (current) writeGuestDone({ ...current, application });
}

export function clearGuestDone() {
  try {
    globalThis.sessionStorage?.removeItem(GUEST_DONE_KEY);
  } catch {
    // 지울 저장소가 없으면 그대로 둔다.
  }
}
