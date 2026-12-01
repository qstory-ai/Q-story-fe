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

/** 서재 정렬 토글(피그마 2차 수정안 sort/정렬 토글 1333:2623). */
export type LibrarySort = 'popular' | 'latest';

/**
 * 정렬에 쓰는 값. GET /v1/stories가 준다(BE db/schema/118).
 * popularity는 읽기 시작한 아이 수, publishedAt은 서재에 처음 올라온 때다.
 * 옛 서버처럼 값이 없는 이야기는 뒤로 가고 그 안에서는 가나다순이다. 같은 값끼리도 가나다순이다.
 */
type Sortable = Listed & { popularity?: number | null; publishedAt?: string | null };

function sortKey(story: Sortable, sort: LibrarySort): number | null {
  if (sort === 'popular') return typeof story.popularity === 'number' && Number.isFinite(story.popularity) ? story.popularity : null;
  const time = story.publishedAt ? Date.parse(story.publishedAt) : Number.NaN;
  return Number.isNaN(time) ? null : time;
}

/** 인기순은 popularity가 큰 순, 최신순은 publishedAt이 늦은 순이다. 값이 하나도 없으면 가나다순과 같다. */
export function sortStories<T extends Sortable>(stories: readonly T[], sort: LibrarySort): T[] {
  return sortByTitle(stories).sort((a, b) => {
    const left = sortKey(a, sort);
    const right = sortKey(b, sort);
    if (left === right) return 0;
    if (left === null) return 1;
    if (right === null) return -1;
    return right - left;
  });
}
