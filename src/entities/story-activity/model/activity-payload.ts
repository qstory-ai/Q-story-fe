/** 서버가 받는 활동 payload 크기 한도(직렬화 기준 16KB). */
export const STORY_ACTIVITY_PAYLOAD_MAX_BYTES = 16 * 1024;

/** JSON으로 바꿨을 때의 바이트 수. 한글은 글자당 3바이트다. 직렬화할 수 없으면 null. */
export function storyActivityPayloadBytes(payload: unknown): number | null {
  try {
    const json = JSON.stringify(payload);
    return typeof json === 'string' ? new TextEncoder().encode(json).length : null;
  } catch {
    return null;
  }
}

/** 보내도 되는 크기인가. 넘으면 서버가 거절하므로 아예 보내지 않는다. */
export function fitsStoryActivityPayload(payload: unknown): boolean {
  const bytes = storyActivityPayloadBytes(payload);
  return bytes !== null && bytes <= STORY_ACTIVITY_PAYLOAD_MAX_BYTES;
}
