import type { QaActivity } from '@/shared/qa';

/** Keep the list's filters on return; only known local QA list routes are accepted. */
export function qaReturnPath(state: unknown, storyId: string, activity: QaActivity) {
  const path = state && typeof state === 'object' && 'qaReturnTo' in state ? state.qaReturnTo : null;
  return typeof path === 'string' && /^\/admin(?:\/issues)?(?:\?[^#]*)?$/.test(path)
    ? path : `/admin?story=${encodeURIComponent(storyId)}&activity=${activity}`;
}
