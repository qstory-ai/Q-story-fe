import { authStorages } from '@/shared/qa';

/**
 * 비밀번호를 한 번 맞히면 이 탭에서 잠깐 동안 다시 묻지 않는다. 리포트 목록과 상세를 오갈 때마다 묻지 않기 위해서다.
 * sessionStorage라 탭을 닫으면 사라진다. 다른 계정으로 바꾸면 계정 id가 달라 다시 묻는다.
 */
export const PIN_UNLOCK_MS = 10 * 60 * 1000;
const KEY = 'qstory.parentPin.unlocked.v1';
type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem' | 'removeItem'>;

function storage(): Storage | null {
  try { return authStorages().session() ?? null; } catch { return null; }
}

export function isPinUnlocked(userId: string, now = Date.now(), target: Storage | null = storage()): boolean {
  try {
    const saved = JSON.parse(target?.getItem(KEY) ?? 'null') as { userId?: unknown; until?: unknown } | null;
    return saved?.userId === userId && typeof saved.until === 'number' && saved.until > now && saved.until - now <= PIN_UNLOCK_MS;
  } catch { return false; }
}

export function rememberPinUnlock(userId: string, now = Date.now(), target: Storage | null = storage()): void {
  try { target?.setItem(KEY, JSON.stringify({ userId, until: now + PIN_UNLOCK_MS })); } catch { /* 저장 못 하면 다음에 다시 묻는다 */ }
}

export function forgetPinUnlock(target: Storage | null = storage()): void {
  try { target?.removeItem(KEY); } catch { /* 없으면 그만 */ }
}

/** verify 결과를 화면 문구로. remaining은 서버가 4부터 1까지 준다. */
export function wrongPinMessage(remaining?: number): string {
  return typeof remaining === 'number' && remaining > 0
    ? `비밀번호가 맞지 않아요. ${remaining}번 더 틀리면 5분 동안 잠겨요.`
    : '비밀번호가 맞지 않아요. 다시 입력해 주세요.';
}
