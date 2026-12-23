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
