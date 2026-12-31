/**
 * 칸을 꽉 채우도록 그림을 키운 뒤(cover와 같은 배율) 어디를 남길지 정한다.
 * focusY는 세로 위치다. 0이면 위, 0.5면 가운데(cover와 같다), 1이면 아래를 남긴다. 가로는 늘 가운데.
 * 크기를 하나라도 모르면 null이라 그냥 cover로 그린다.
 */
export type CoverCrop = { width: number; height: number; left: number; top: number };

export function coverCrop(
  box: { width: number; height: number },
  image: { width: number; height: number },
  focusY: number,
): CoverCrop | null {
  if (!(box.width > 0 && box.height > 0 && image.width > 0 && image.height > 0)) return null;
  const scale = Math.max(box.width / image.width, box.height / image.height);
  const width = image.width * scale;
  const height = image.height * scale;
  const y = Math.min(1, Math.max(0, focusY));
  return { width, height, left: (box.width - width) / 2, top: (box.height - height) * y };
}
