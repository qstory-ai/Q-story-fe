/** 독서 전01 배경(bg-start, 1920×1080)에서 벽과 책상이 만나는 줄의 높이. */
const BACKDROP_WIDTH = 1920;
const BACKDROP_HEIGHT = 1080;
const DESK_LINE_Y = 744;

/**
 * 화면에 깔린 배경에서 책상 줄이 오는 y(화면 위에서부터).
 * 배경은 화면을 꽉 채우도록(cover) 늘려 가운데에 두고 시안 값 90만큼 아래로 내린다(scenes Backdrop).
 * 그래서 화면 비율이 바뀌면 책상 줄 높이도 바뀐다(QA 12-11 안내 문구가 줄에 걸치기도 하고 뜨기도 했다).
 */
export function deskLineY(width: number, height: number, shiftDown: number): number {
  if (!(width > 0) || !(height > 0)) return Number.NaN;
  const scale = Math.max(width / BACKDROP_WIDTH, height / BACKDROP_HEIGHT);
  return (height - BACKDROP_HEIGHT * scale) / 2 + DESK_LINE_Y * scale + shiftDown;
}

/**
 * 안내 문구 아래쪽이 책상 줄 위 gap에 오도록 화면 아래 여백을 정한다.
 * 문구 아래에는 버튼(buttonHeight)과 그 사이 간격(ctaGap)이 있다. 계산값이 minPadding보다 작으면 minPadding을 쓴다.
 */
export function guideBottomPadding(input: {
  sceneHeight: number;
  deskY: number;
  gap: number;
  ctaGap: number;
  buttonHeight: number;
  minPadding: number;
}): number {
  const { sceneHeight, deskY, gap, ctaGap, buttonHeight, minPadding } = input;
  if (!Number.isFinite(deskY) || !(buttonHeight > 0)) return minPadding;
  const wanted = sceneHeight - (deskY - gap) - ctaGap - buttonHeight;
  return Math.max(minPadding, wanted);
}
