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

/** 상태 탭 옆 숫자(시안 LIB-00 「전체 2 · 읽는 중 0 · 다 읽음 0」). 검색어가 있으면 검색 결과 안에서 센다. */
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
  if (tab === 'read') return '다 읽은 책이 없어요';
  return '아직 서재에 책이 없어요';
}

/** 책 카드의 읽기 상태. 읽는 중이 다 읽음보다 먼저다(다 읽고 다시 읽는 중이면 읽는 중). */
export type BookCardStage = 'new' | 'reading' | 'read';

export function bookCardStage(storyId: string, shelves: { readStoryIds: ReadonlySet<string>; inProgressStoryIds: ReadonlySet<string> }): BookCardStage {
  if (shelves.inProgressStoryIds.has(storyId)) return 'reading';
  if (shelves.readStoryIds.has(storyId)) return 'read';
  return 'new';
}

export type BookCardChip = { label: string; tone: 'orange' | 'sky' | 'green' };

/**
 * 책 카드 칩(시안 LIB-01). 처음 보는 책은 칩이 없다.
 * 독후활동은 하나라도 마쳤을 때만 「독후활동 N개 완료」를 붙인다.
 * 읽는 중 · 다 읽음 탭에서는 탭이 이미 상태를 말하므로 그 칩을 뺀다(시안 LIB-02 · LIB-03).
 */
export function bookCardChips(stage: BookCardStage, finishedActivities: number, tab: LibraryTab = 'all'): BookCardChip[] {
  const chips: BookCardChip[] = [];
  if (stage === 'reading' && tab !== 'in-progress') chips.push({ label: '읽는 중', tone: 'orange' });
  if (stage === 'read' && tab !== 'read') chips.push({ label: '다 읽음', tone: 'sky' });
  if (stage !== 'new' && finishedActivities > 0) chips.push({ label: `독후활동 ${finishedActivities}개 완료`, tone: 'green' });
  return chips;
}

/** 이야기별로 마친 독후활동 가짓수. 같은 활동을 여러 번 해도 하나로 센다. 독서 전 활동은 세지 않는다. */
export function finishedActivityCounts(records: ReadonlyArray<{ storyId: string; activityType: string }>): Map<string, number> {
  const kinds = new Map<string, Set<string>>();
  for (const record of records) {
    if (record.activityType === 'PRE_READING') continue;
    const set = kinds.get(record.storyId) ?? new Set<string>();
    set.add(record.activityType);
    kinds.set(record.storyId, set);
  }
  return new Map([...kinds].map(([storyId, set]) => [storyId, set.size]));
}

/** 이어 읽기 버튼 글. 지금 장면이 장 목록에 있으면 「N장부터 이어 읽기」, 모르면 「이어 읽기」. */
export function resumeCtaLabel(chapters: ReadonlyArray<{ sceneId: string; number: number }> | null | undefined, sceneId: string | null): string {
  const chapter = sceneId ? chapters?.find((entry) => entry.sceneId === sceneId) : undefined;
  return chapter ? `${chapter.number}장부터 이어 읽기` : '이어 읽기';
}

/** 독후활동 화면 주소. 아이를 알면 그 아이 기록으로 남도록 childId를 싣는다. */
export function afterReadingPathFor(storyId: string, childId: string | null): string {
  const base = `/stories/${encodeURIComponent(storyId)}/after`;
  return childId ? `${base}?childId=${encodeURIComponent(childId)}` : base;
}
