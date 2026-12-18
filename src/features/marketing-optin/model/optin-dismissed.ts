import { authStorages } from '@/shared/qa';

/**
 * "괜찮아요"를 누른 계정 목록(이 브라우저). 한 번 거절하면 완주 화면에서 다시 묻지 않는다.
 * 마음이 바뀌면 마이페이지 알림 설정에서 켤 수 있다.
 */
const KEY = 'qstory.marketing-optin.dismissed.v1';

function read(): string[] {
  try {
    const rows: unknown = JSON.parse(authStorages().local()?.getItem(KEY) ?? '[]');
    return Array.isArray(rows) ? rows.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

export function markOptInDismissed(userId: string) {
  try {
    const rows = read().filter((id) => id !== userId);
    authStorages().local()?.setItem(KEY, JSON.stringify([...rows, userId].slice(-20)));
  } catch {
    // 저장 공간이 막혀 있으면 다음 완주 때 한 번 더 물을 뿐이다.
  }
}

export function isOptInDismissed(userId: string): boolean {
  return read().includes(userId);
}

/** 고객 계정만 묻는다. 선생님·기관 관리자도 홍보 메일 대상이라 함께 묻는다. */
export function canAskMarketingOptIn(role: string | null | undefined): boolean {
  return role === 'PARENT' || role === 'TUTOR' || role === 'DIRECTOR';
}
