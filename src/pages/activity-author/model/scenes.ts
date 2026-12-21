import type { BookPage, WorkshopTurn } from '@/widgets/activity-workshop';

/**
 * 동화작가 2차 시안은 장면 두 개를 만든다. 장면 1은 책 읽을 때 한 생각을 잇는 가벼운 장면, 장면 2는 아이가 고른 새 모험이다.
 * 대화 턴은 한 줄(turns)로 쌓이고, 장면 2를 시작할 때의 턴 개수(boundary)로 어느 장면 턴인지 가른다.
 * 고치기(replace)는 같은 칸을 바꾸므로 경계가 흔들리지 않는다.
 */
export type SceneNo = 1 | 2;

export const sceneOfTurn = (turnIndex: number, boundary: number | null): SceneNo =>
  boundary === null || turnIndex < boundary ? 1 : 2;

/** 그 장면에서 확인한(무시되지 않은) 턴 수. 장면 2의 질문 단계(시작 · 자세히 · 끝)를 정할 때 쓴다. */
export function sceneTurnCount(turns: WorkshopTurn[], boundary: number | null, scene: SceneNo) {
  return turns.filter((turn, index) => !turn.ignored && sceneOfTurn(index, boundary) === scene).length;
}

/** 그 장면의 마지막 턴 그림. 다 그렸으면 주소, 그리는 중이면 drawing. */
export function scenePicture(turns: WorkshopTurn[], boundary: number | null, scene: SceneNo): { imageUrl?: string; drawing?: boolean } {
  for (let index = turns.length - 1; index >= 0; index -= 1) {
    const turn = turns[index];
    if (turn.ignored || sceneOfTurn(index, boundary) !== scene) continue;
    if (turn.imageUrl) return { imageUrl: turn.imageUrl };
    if (turn.imageJobId) return { drawing: true };
  }
  return {};
}

/**
 * 그 장면에서 아이가 마지막으로 확인한 생각. 장면 1 완성 화면에 아이 말을 그대로 보여 주는 데 쓴다.
 * 예전엔 책 문구("장갑 깃발을 단 배가 준비됐어!")만 떠서 아이가 말한 깃발 만드는 법이 안 보였다(QA 12-02).
 * 너무 길면 max 글자에서 자르고 말줄임표를 붙인다.
 */
export function sceneIdea(turns: WorkshopTurn[], boundary: number | null, scene: SceneNo, max = 40): string {
  for (let index = turns.length - 1; index >= 0; index -= 1) {
    const turn = turns[index];
    if (turn.ignored || sceneOfTurn(index, boundary) !== scene) continue;
    const said = turn.child.replace(/\s+/g, ' ').trim();
    if (!said) continue;
    return said.length > max ? `${said.slice(0, max).trimEnd()}…` : said;
  }
  return '';
}

/** 한 장면에서 아이가 한 말 전부(무시된 말 제외). 재료 요약(BE author-recap)에 보낸다. */
export function sceneWords(turns: WorkshopTurn[], boundary: number | null, scene: SceneNo): string {
  return turns.flatMap((turn, index) => (turn.ignored || sceneOfTurn(index, boundary) !== scene ? [] : [turn.child.replace(/\s+/g, ' ').trim()]))
    .filter(Boolean).join(' / ');
}

/** 그림책 한 쪽과 그 쪽이 나온 턴(state.turns 번호). 시작 컷처럼 턴이 없으면 turn은 null이다. */
export type ScenePage = BookPage & { scene: SceneNo; turn: number | null };

/**
 * authorBookPages가 만든 쪽마다 장면 번호와 턴 번호를 붙인다.
 * 서버 컷(panel.turn)은 확인한 턴 목록의 번호라 state.turns 번호로 바꿔 둔다. 컷이 없으면 쪽 순서가 확인한 턴 순서다.
 */
export function scenePages(
  pages: BookPage[],
  panels: { turn: number | null }[] | undefined,
  turns: WorkshopTurn[],
  boundary: number | null,
): ScenePage[] {
  const confirmed = turns.flatMap((turn, index) => (turn.ignored ? [] : [index]));
  return pages.map((page, index) => {
    const confirmedNo = panels?.length ? panels[index]?.turn ?? null : index;
    const turn = confirmedNo === null ? null : confirmed[confirmedNo] ?? null;
    return { ...page, scene: turn === null ? 1 : sceneOfTurn(turn, boundary), turn };
  });
}

/**
 * 그림책 한 쪽에 붙일 아이 말. 그 쪽이 나온 턴의 말만 쓴다.
 * 시작 컷은 아이가 말하기 전 원작 장면이라 턴이 없고 인용도 없다.
 * 예전엔 장면의 마지막 말을 대신 붙여서 HG 바꾼 이야기 1쪽(길을 표시하기 전)에 집에 돌아온 말이 떴다(12-18).
 */
export function pageQuote(page: { turn: number | null }, turns: WorkshopTurn[]): string | undefined {
  if (page.turn === null) return undefined;
  const said = turns[page.turn]?.child.trim();
  return said || undefined;
}

/** 장면별로 묶는다. 쪽이 없는 장면은 뺀다. */
export function sceneGroups(pages: ScenePage[]) {
  return ([1, 2] as const)
    .map((scene) => ({ scene, pages: pages.filter((page) => page.scene === scene) }))
    .filter((group) => group.pages.length > 0);
}

/**
 * 장면 지도 카드에 띄울 그림. 아이 말로 새로 그린 쪽(turn 있음) 중 마지막 그림을 먼저 쓴다.
 * 시작 컷(turn 없음)은 고른 책 장면의 원래 삽화를 깔아 둔 쪽이라, 그것을 고르면 아이가 만든 장면 대신 책 삽화가 뜬다(QA 12-08 무지개 깃발).
 * 새 그림이 아직 없을 때만 시작 컷 그림으로 물러난다.
 */
export function groupPicture(pages: ScenePage[]): string | undefined {
  const drawn = [...pages].reverse().find((page) => page.turn !== null && page.imageUrl);
  return drawn?.imageUrl ?? pages.find((page) => page.imageUrl)?.imageUrl;
}

/**
 * 질문을 받을 때 넘기는 아이 말. 장면 2는 그 장면에서 한 말만 넘긴다. 장면 1 말(예: 달나라 떡)을 같이 넘기면
 * 장면 2(과자 섬) 첫 질문이 장면 1을 다시 묻는다(12/22 검수). 장면 1은 지금까지 한 말을 그대로 넘긴다.
 */
export function sceneNotes(turns: WorkshopTurn[], boundary: number | null, scene: SceneNo) {
  return turns
    .filter((turn, index) => !turn.ignored && (scene === 1 || sceneOfTurn(index, boundary) === 2))
    .map(turn => `${turn.topic}\n아이: ${turn.child}\n대화: ${turn.buddy}`);
}
