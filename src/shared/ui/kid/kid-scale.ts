/**
 * 아이 화면 시안(피그마 「수정안」 1131:527)은 1920×1080 캔버스 기준이다.
 * 화면이 그보다 작으면 가로·세로 가운데 더 빡빡한 쪽 비율로 치수를 줄인다.
 * 기본 하한은 0.45, 상한은 1.1이다. 가로 활동은 실제 높이에 맞추되 버튼은 각 부품의 최소 터치 크기를 유지한다.
 */
export const KID_CANVAS = { width: 1920, height: 1080 } as const;
export const KID_SCALE_MIN = 0.45;
export const KID_SCALE_MAX = 1.1;

export function kidScale(width: number, height: number, fitHeight = false): number {
  if (!(width > 0) || !(height > 0)) return 1;
  const fit = Math.min(width / KID_CANVAS.width, height / KID_CANVAS.height);
  // A short landscape activity must fit below the QA controls as well.
  const minimum = fitHeight ? Math.min(KID_SCALE_MIN, height / KID_CANVAS.height) : KID_SCALE_MIN;
  return Math.max(minimum, Math.min(KID_SCALE_MAX, fit));
}

/** 시안 치수(px) → 지금 화면 치수. 소수 둘째 자리까지만 남긴다. */
export function kidPx(value: number, scale: number): number {
  return Math.round(value * scale * 100) / 100;
}

/** 테두리는 줄여도 1.5px 아래로 내려가지 않게 한다(얇으면 흰 테두리가 안 보인다). */
export function kidBorder(value: number, scale: number): number {
  return Math.max(1.5, kidPx(value, scale));
}
