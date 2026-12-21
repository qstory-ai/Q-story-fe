import { authStorages } from '@/shared/qa';

/**
 * 체험 기록을 계정에 옮길 때(claim) 쓰는 탭 단위 메모. 모두 sessionStorage라 탭을 닫으면 사라진다.
 *
 * - trial child: 방금 등록한 아이(PAR-01)로 바로 옮기라는 표시. 있으면 아이 선택 화면(TR-S01)을 건너뛴다.
 * - claim later: TR-S01에서 "나중에 연결할게요"를 누른 탭. 이 탭에서는 다시 묻지 않고 기록은 브라우저에 남겨 둔다.
 * - saved note: 방금 옮긴 기록(이야기·아이). 보호자 홈의 리포트 도착 카드(HOME-00)가 읽고, 닫으면 지운다.
 */
const CHILD_KEY = 'qstory.trial.claimChild';
const LATER_KEY = 'qstory.trial.claimLater';
const SAVED_KEY = 'qstory.trial.savedNote';

export type TrialSavedNote = { storyIds: string[]; childId: string | null; childName: string | null; savedAt: string };

function session(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null {
  try { return authStorages().session() ?? null; } catch { return null; }
}

export function rememberTrialChild(childId: string) { try { session()?.setItem(CHILD_KEY, childId); } catch { /* 없으면 TR-S01에서 다시 묻는다. */ } }
export function takeTrialChild(): string | null {
  try {
    const target = session();
    const id = target?.getItem(CHILD_KEY) ?? null;
    target?.removeItem(CHILD_KEY);
    return id;
  } catch { return null; }
}

export function deferTrialClaim() { try { session()?.setItem(LATER_KEY, '1'); } catch { /* 다음 화면에서 한 번 더 물을 뿐이다. */ } }
export function isTrialClaimDeferred(): boolean { try { return session()?.getItem(LATER_KEY) === '1'; } catch { return false; } }

export function saveTrialSavedNote(note: TrialSavedNote) { try { session()?.setItem(SAVED_KEY, JSON.stringify(note)); } catch { /* 저장 완료 화면은 이야기 없이 문구만 보인다. */ } }
export function readTrialSavedNote(): TrialSavedNote | null {
  try {
    const value: unknown = JSON.parse(session()?.getItem(SAVED_KEY) ?? 'null');
    if (!value || typeof value !== 'object' || !Array.isArray((value as TrialSavedNote).storyIds)) return null;
    return value as TrialSavedNote;
  } catch { return null; }
}
export function clearTrialSavedNote() { try { session()?.removeItem(SAVED_KEY); } catch { /* 탭을 닫으면 어차피 사라진다. */ } }
