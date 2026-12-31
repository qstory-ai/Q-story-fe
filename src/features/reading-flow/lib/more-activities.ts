/**
 * 독후 활동 하나를 마친 뒤 [다른 독후활동 하기]로 활동 고르기 화면에 돌아가는 흐름(12-31).
 * 마친 활동은 라우터 state(afterReadingDone)에 쌓아 둔다. 고르기 화면이 활동으로 넘길 때 state를 그대로 넘겨서 다음 활동이 끝날 때도 이어진다.
 */

export const AFTER_READING_ACTIVITIES = ['reporter', 'author', 'robot'] as const;
export type AfterReadingActivity = (typeof AFTER_READING_ACTIVITIES)[number];

const isActivity = (value: unknown): value is AfterReadingActivity =>
  typeof value === 'string' && (AFTER_READING_ACTIVITIES as readonly string[]).includes(value);

/** 라우터 state에 적힌 마친 활동. 모양이 다르면 빈 목록이다. */
export function finishedActivities(state: unknown): AfterReadingActivity[] {
  const listed = state && typeof state === 'object' ? (state as { afterReadingDone?: unknown }).afterReadingDone : undefined;
  return Array.isArray(listed) ? [...new Set(listed.filter(isActivity))] : [];
}

/**
 * 다른 독후활동으로 갈 수 있으면 돌아갈 때 쓸 라우터 state를 준다. 못 가면 null.
 * - 그림책 모험대(프로그램) 동화는 정해진 활동 하나만 하므로 버튼을 두지 않는다.
 * - 이 이야기에 열린 활동 가운데 아직 안 한 게 없으면 버튼을 두지 않는다. allowed가 null이면 세 활동이 다 열린 것이다.
 */
export function moreActivitiesState(
  current: AfterReadingActivity,
  state: unknown,
  story: { allowed: readonly string[] | null; program: boolean },
): Record<string, unknown> | null {
  if (story.program) return null;
  const done = [...new Set([...finishedActivities(state), current])];
  const open = story.allowed ? AFTER_READING_ACTIVITIES.filter((id) => story.allowed!.includes(id)) : [...AFTER_READING_ACTIVITIES];
  if (!open.some((id) => !done.includes(id))) return null;
  const base = state && typeof state === 'object' ? (state as Record<string, unknown>) : {};
  return { ...base, afterReadingDone: done };
}

export function afterReadingPath(storyId: string, search = ''): string {
  return `/stories/${encodeURIComponent(storyId)}/after${search}`;
}
