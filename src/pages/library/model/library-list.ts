/** 서재 목록 고르기. 화면과 떼어 둔 순수 함수라 node 테스트로 확인한다. */

export type LibraryTab = 'all' | 'in-progress' | 'read';

type Listed = { storyId: string; title: string; description?: string | null; category?: string | null; author?: string | null };

export function pickForTab<T extends Listed>({
  tab,
  allStories,
  readStoryIds,
  inProgressStoryIds,
}: {
  tab: LibraryTab;
  allStories: readonly T[];
  readStoryIds: ReadonlySet<string>;
  /** 이 기기에 남은 진행 하나와 서버가 알려 준 읽는 중 이야기를 합친 것. */
  inProgressStoryIds: ReadonlySet<string>;
}): T[] {
  if (tab === 'in-progress') return allStories.filter((story) => inProgressStoryIds.has(story.storyId));
  if (tab === 'read') return allStories.filter((story) => readStoryIds.has(story.storyId));
  return [...allStories];
}

/** 카드의 저자 자리에 적을 글. 서버가 저자를 주면 그걸, 아니면 예전처럼 갈래를 쓴다. */
export function bylineFor(story: { author?: string | null; category?: string | null }): string | null {
  return story.author?.trim() || story.category || null;
}

export function applyQuery<T extends Listed>(stories: readonly T[], query: string): T[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return [...stories];
  return stories.filter((story) =>
    `${story.title} ${story.description ?? ''} ${story.category ?? ''} ${story.author ?? ''}`.toLowerCase().includes(normalized),
  );
}

export function sortByTitle<T extends Listed>(stories: readonly T[]): T[] {
  return [...stories].sort((a, b) => a.title.localeCompare(b.title, 'ko'));
}
