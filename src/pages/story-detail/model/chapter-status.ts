/**
 * 챕터 보기 탭의 장 상태. 지난 장은 완료(체크), 지금 장은 이어 읽을 곳, 뒤는 잠김이다.
 * 화면에서는 체크가 "다 읽음", 재생이 "이어 읽을 곳", 자물쇠가 아직 갈 수 없는 장이다.
 * 이어 읽을 곳은 바로 고를 수 있어서 자물쇠로 그리지 않는다(QA 12-18).
 */

export type ChapterStatus = 'done' | 'current' | 'locked';
export type ChapterRow = { id: string; number: number; title: string; status: ChapterStatus };

export function chapterRows(
  /** number는 서버 장 목록에만 있다. 없으면 순서대로 1부터 매긴다. */
  scenes: ReadonlyArray<{ id: string; title: string; number?: number }>,
  /** 진행이 없으면 null. 끝까지 읽었으면 'complete'. 그 밖에는 지금 장면 id. */
  position: string | null,
): ChapterRow[] {
  const found = position && position !== 'complete' ? scenes.findIndex((scene) => scene.id === position) : -1;
  // 진행이 없거나 장면을 못 찾으면 첫 장부터 읽는다.
  const currentIndex = position === 'complete' ? scenes.length : Math.max(0, found);
  return scenes.map((scene, index) => ({
    id: scene.id,
    number: scene.number ?? index + 1,
    title: scene.title,
    status: index < currentIndex ? 'done' : index === currentIndex ? 'current' : 'locked',
  }));
}

/**
 * 고를 수 있는 장인지. 다 읽은 장과 이어 읽을 장만 고를 수 있다.
 * 그 뒤의 장은 아직 읽지 않은 곳이라 건너뛰어 갈 수 없다(플레이어의 장 목록과 같은 규칙).
 */
export function canPickChapter(row: Pick<ChapterRow, 'status'>): boolean {
  return row.status !== 'locked';
}

/**
 * 고른 장으로 시작할 때 플레이어에 실어 보낼 장면 id. 고른 장이 없거나 고를 수 없는 장이면 null,
 * 첫 장이면 처음부터 읽는 것과 같으니 역시 null이다.
 */
export function pickedSceneId(rows: readonly ChapterRow[], pickedId: string | null): string | null {
  const index = pickedId ? rows.findIndex((row) => row.id === pickedId) : -1;
  if (index <= 0 || !canPickChapter(rows[index])) return null;
  return rows[index].id;
}

/** 시안처럼 두 열로 나눈다. 왼쪽 열이 하나 더 길 수 있다. */
export function splitColumns<T>(rows: readonly T[]): [T[], T[]] {
  const half = Math.ceil(rows.length / 2);
  return [rows.slice(0, half), rows.slice(half)];
}

/** 상세에서 시작하면 독서 전 활동을 먼저 거친다. 플레이어 경로의 쿼리는 그대로 넘긴다. */
export function beforeReadingPath(playPath: string): string {
  return playPath.replace(/\/play(\?|$)/, '/before$1');
}

/**
 * 시작 버튼이 갈 곳. 이 이야기에 독서 전 활동이 없으면 바로 플레이어로 간다.
 * 2장 이후를 골랐으면(scene=) 독서 전 활동 없이 그 장으로 간다(12-12 토니 요청). 첫 장은 scene을 싣지 않는다.
 */
export function startPath(playPath: string, preReading: boolean): string {
  const picked = new URLSearchParams(playPath.split('?')[1] ?? '').get('scene');
  return preReading && !picked ? beforeReadingPath(playPath) : playPath;
}

/** 키워드 칩에 적을 말. 서버가 키워드를 주면 그걸, 아니면 예전처럼 갈래 하나를 쓴다. */
export function keywordChips(story: { keywords?: readonly string[] | null; category?: string | null }): string[] {
  const keywords = Array.isArray(story.keywords)
    ? story.keywords.filter((word): word is string => typeof word === 'string' && word.trim().length > 0).map((word) => word.trim())
    : [];
  if (keywords.length > 0) return keywords;
  return story.category ? [story.category] : [];
}

/** 책 상세 위쪽 칩과 아래 버튼을 정하는 읽기 단계. 지금 장면 id가 있으면 읽는 중이다. */
export type ReadingStage = 'new' | 'reading' | 'complete';

export function readingStage(position: string | null): ReadingStage {
  if (position === 'complete') return 'complete';
  return position ? 'reading' : 'new';
}

export type DetailChip = { label: string; tone: 'free' | 'count' | 'reading' };

/**
 * 기본 정보 탭 맨 위 칩(시안 BOOK-01 · BOOK-03).
 * 읽는 중이면 「읽는 중」 하나만, 아니면 무료인 책에 「무료」와 장 수를 단다.
 * 무료는 이용권이 필요 없는 책이거나 수업에서 만나 집에서도 무료로 읽는 책이다.
 */
export function detailChips(
  story: { requiresEntitlement: boolean; homeExperienceAvailable?: boolean; chapterCount?: number },
  stage: ReadingStage,
  /** 장 목록을 이미 받았으면 그 길이. 서버가 chapterCount를 안 주는 옛 응답을 메운다. */
  loadedChapterCount: number | null,
): DetailChip[] {
  if (stage === 'reading') return [{ label: '읽는 중', tone: 'reading' }];
  const chips: DetailChip[] = [];
  if (!story.requiresEntitlement || story.homeExperienceAvailable) chips.push({ label: '무료', tone: 'free' });
  const count = story.chapterCount && story.chapterCount > 0 ? story.chapterCount : loadedChapterCount;
  if (count && count > 0) chips.push({ label: `${count}장`, tone: 'count' });
  return chips;
}

/** 읽는 중일 때 이어 읽기 버튼 글. 지금 장 번호를 알면 「4장부터 이어 읽기」, 모르면 「이어 읽기」다. */
export function resumeLabel(rows: readonly ChapterRow[] | null): string {
  const current = rows?.find((row) => row.status === 'current');
  return current ? `${current.number}장부터 이어 읽기` : '이어 읽기';
}
