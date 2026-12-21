import { claimTrials, loadTrials, saveTrialSavedNote } from '@/entities/trial-session';

/** 체험 기록을 옮긴 뒤 보호자 홈으로 간다. 홈 맨 위 리포트 도착 카드(HOME-00)가 저장 메모를 읽어 보여 준다. */
export const TRIAL_SAVED_PATH = '/parent';
/** 기존 보호자에게 어느 아이 기록으로 옮길지 묻는 화면(TR-S01). */
export const TRIAL_CHILD_PICK_PATH = '/parent/save-trial';

/**
 * 이 브라우저의 체험 기록을 계정으로 옮기고(child가 있으면 그 아이 기록으로), 홈의 리포트 도착 카드가 읽을 메모를 남긴다.
 * 옮긴 체험 id 목록을 돌려준다. 하나라도 옮겼으면 'qstory:trial-claimed'를 알려 리포트 목록이 새로 고친다.
 */
export async function claimTrialsInto(token: string, child: { id: string; name: string } | null): Promise<string[]> {
  const before = loadTrials();
  const claimed = await claimTrials(token, child?.id ?? null);
  if (!claimed.length) return claimed;
  const storyIds = before.filter((row) => claimed.includes(row.id)).map((row) => row.storyId);
  saveTrialSavedNote({ storyIds, childId: child?.id ?? null, childName: child?.name ?? null, savedAt: new Date().toISOString() });
  window.dispatchEvent(new Event('qstory:trial-claimed'));
  return claimed;
}

/** 이 경로에서는 체험 기록을 옮기지 않고 기다린다 - 가입·로그인·아이 등록 중이거나 아이 선택 화면 자신이다. */
export function isTrialClaimWaitPath(pathname: string): boolean {
  return ['/signup', '/login', '/onboarding', TRIAL_CHILD_PICK_PATH].some((path) => pathname === path || pathname.startsWith(`${path}/`));
}
