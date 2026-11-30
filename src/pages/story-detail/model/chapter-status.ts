/** 챕터 보기 탭의 장 상태. 지난 장은 완료, 지금 장은 이어 읽을 곳, 뒤는 잠김이다. */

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

/** 시안처럼 두 열로 나눈다. 왼쪽 열이 하나 더 길 수 있다. */
export function splitColumns<T>(rows: readonly T[]): [T[], T[]] {
  const half = Math.ceil(rows.length / 2);
  return [rows.slice(0, half), rows.slice(half)];
}

/** 상세에서 시작하면 독서 전 활동을 먼저 거친다. 플레이어 경로의 쿼리는 그대로 넘긴다. */
export function beforeReadingPath(playPath: string): string {
  return playPath.replace(/\/play(\?|$)/, '/before$1');
}

/** 시작 버튼이 갈 곳. 이 이야기에 독서 전 활동이 없으면 바로 플레이어로 간다. */
export function startPath(playPath: string, preReading: boolean): string {
  return preReading ? beforeReadingPath(playPath) : playPath;
}

/** 키워드 칩에 적을 말. 서버가 키워드를 주면 그걸, 아니면 예전처럼 갈래 하나를 쓴다. */
export function keywordChips(story: { keywords?: readonly string[] | null; category?: string | null }): string[] {
  const keywords = Array.isArray(story.keywords)
    ? story.keywords.filter((word): word is string => typeof word === 'string' && word.trim().length > 0).map((word) => word.trim())
    : [];
  if (keywords.length > 0) return keywords;
  return story.category ? [story.category] : [];
}
