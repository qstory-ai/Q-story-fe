/** 클립보드에 글을 넣는다. 권한이 없거나 지원하지 않으면 false - 화면이 "복사하지 못했어요"를 보여 준다. */
export async function copyToClipboard(value: string): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.clipboard) return false;
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    return false;
  }
}
