/**
 * 아이 화면 시안(피그마 「수정안」 1131:527)은 1920×1080 캔버스 기준이다.
 * 화면이 그보다 작으면 가로·세로 가운데 더 빡빡한 쪽 비율로 치수를 줄인다.
 * 너무 작아지면 누르기 어려우므로 아래로는 0.45, 큰 모니터에서 과하게 커지지 않게 위로는 1.1에서 멈춘다.
 */
export const KID_CANVAS = { width: 1920, height: 1080 } as const;
export const KID_SCALE_MIN = 0.45;
export const KID_SCALE_MAX = 1.1;

export function kidScale(width: number, height: number): number {
  if (!(width > 0) || !(height > 0)) return 1;
  const fit = Math.min(width / KID_CANVAS.width, height / KID_CANVAS.height);
  return Math.max(KID_SCALE_MIN, Math.min(KID_SCALE_MAX, fit));
}

/** 시안 치수(px) → 지금 화면 치수. 소수 둘째 자리까지만 남긴다. */
export function kidPx(value: number, scale: number): number {
  return Math.round(value * scale * 100) / 100;
}

/** 테두리는 줄여도 1.5px 아래로 내려가지 않게 한다(얇으면 흰 테두리가 안 보인다). */
export function kidBorder(value: number, scale: number): number {
  return Math.max(1.5, kidPx(value, scale));
}
