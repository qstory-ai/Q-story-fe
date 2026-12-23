import { anonymousChildName } from '@/entities/analytics';
import { loadTrials } from '@/entities/trial-session';

export const ONBOARDING_PARENT_DONE_PATH = '/onboarding/parent/done';
/**
 * 아이 등록을 마친 뒤 갈 곳. 체험 리포트에서 가입했으면(next가 /reports) 가입 완료 화면을 거친다.
 * 바로 리포트로 보내면 체험 기록을 옮기는 쪽이 곧장 홈으로 다시 보내서 가입 완료 화면도 리포트도 못 봤다(QA 12-23).
 */
export function afterOnboardingPath(next: string | null | undefined, hasTrials = loadTrials().length > 0): string {
  if (!next || (hasTrials && next === '/reports')) return ONBOARDING_PARENT_DONE_PATH;
  return next;
}

/**
 * 아이 등록 칸에 미리 넣을 이름. 무료체험을 하고 가입했으면 동화를 시작할 때 적은 이름을 쓴다(QA 12-23).
 * 동화를 읽다가 가입해 기록이 정리됐어도 남겨 둔 이름을 쓴다.
 * 체험 기록이 없거나 이름을 비워 두고 시작했으면 빈 칸으로 둔다.
 */
export function trialChildNameForSignup(
  hasTrials = loadTrials().length > 0,
  childName = anonymousChildName(),
): string {
  if (!hasTrials) return '';
  return (childName ?? '').trim().slice(0, 40);
}
