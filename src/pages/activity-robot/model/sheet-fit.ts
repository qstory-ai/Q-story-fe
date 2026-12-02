/** 활동지를 한 화면에 담으려고 줄일 비율. 작은 화면은 스크롤로 보고, 너무 작아지지 않게 0.6에서 멈춘다. */
export function sheetFit(natural: number, available: number, compact: boolean): number {
  if (compact || !(natural > 0) || !(available > 0) || natural <= available) return 1;
  return Math.max(0.6, available / natural);
}
