/**
 * 이야기에 열린 활동 읽기. activities 필드가 응답에 있을 때만 따른다.
 * 옛 서버는 이 필드를 주지 않는다. 그때는 예전처럼 전부 열린 것으로 본다.
 */

export const STORY_ACTIVITY_KINDS = ['reporter', 'author', 'robot'] as const;

type ActivitiesLike = { preReading?: unknown; afterReading?: unknown };
type WithActivities = { activities?: ActivitiesLike | null } | null | undefined;

/** 독서 전 활동을 거치는가. 서버가 false라고 적었을 때만 건너뛴다. */
export function hasPreReading(story: WithActivities): boolean {
  return story?.activities?.preReading !== false;
}

/**
 * 독서 후에 할 수 있는 활동 목록. null이면 정해진 게 없으니 전부 보여 준다.
 * 빈 배열이면 이 이야기에는 독서 후 활동이 없다.
 */
export function afterReadingKinds(story: WithActivities): Array<(typeof STORY_ACTIVITY_KINDS)[number]> | null {
  const listed = story?.activities?.afterReading;
  if (!Array.isArray(listed)) return null;
  return STORY_ACTIVITY_KINDS.filter((kind) => listed.includes(kind));
}

/** 장 목록을 번호 순으로 고른다. 모양이 다른 항목은 버린다. */
export function orderedChapters(chapters: unknown): Array<{ sceneId: string; number: number; title: string }> {
  if (!Array.isArray(chapters)) return [];
  return (chapters as Array<{ sceneId: string; number: number; title: string }>)
    .filter(
      (chapter) =>
        chapter && typeof chapter.sceneId === 'string' && typeof chapter.title === 'string' && typeof chapter.number === 'number',
    )
    .sort((a, b) => a.number - b.number);
}
