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

/** 상태 탭 옆 숫자(시안 LIB-00 「전체 2 · 읽는 중 0 · 읽기 완료 0」). 검색어가 있으면 검색 결과 안에서 센다. */
export function tabCounts<T extends Listed>(input: {
  allStories: readonly T[];
  readStoryIds: ReadonlySet<string>;
  inProgressStoryIds: ReadonlySet<string>;
  query: string;
}): Record<LibraryTab, number> {
  const count = (tab: LibraryTab) => applyQuery(pickForTab({ ...input, tab }), input.query).length;
  return { all: count('all'), 'in-progress': count('in-progress'), read: count('read') };
}

/** 목록이 비었을 때 카드 아래 가운데 글(시안 LIB-04 · LIB-05). */
export function emptyShelfCaption(tab: LibraryTab, searching: boolean): string {
  if (searching) return '검색에 맞는 책이 없어요';
  if (tab === 'in-progress') return '읽는 중인 책이 없어요';
  if (tab === 'read') return '읽기 완료한 책이 없어요';
  return '아직 서재에 책이 없어요';
}

/**
 * 책 카드 버튼 글. 처음 보는 책은 시안 LIB-00대로 「시작하기」다.
 * 읽는 중이면 바로 이어 읽고, 다 읽었으면 다시 읽는다. 장 번호와 독후활동 버튼(LIB-01)은 이 화면 범위 밖이다.
 */
export function bookCardCta(storyId: string, shelves: { readStoryIds: ReadonlySet<string>; inProgressStoryIds: ReadonlySet<string> }): string {
  if (shelves.inProgressStoryIds.has(storyId)) return '이어 읽기';
  if (shelves.readStoryIds.has(storyId)) return '다시 읽기';
  return '시작하기';
}
