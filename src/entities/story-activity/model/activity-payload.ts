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

/** 긴 대화는 원장에 유지하고 활동 카드에는 결과물과 최근 메모를 담는다. 입력 객체를 바꾸지 않는다. */
export function activityCardPayload<T extends Record<string, unknown>>(payload: T): T {
  if (fitsStoryActivityPayload(payload)) return payload;
  const result: Record<string, unknown> = { ...payload, conversationExcerpt: true };
  if (Array.isArray(payload.notes)) {
    const notes = [...payload.notes];
    result.notes = notes;
    while (notes.length > 1 && !fitsStoryActivityPayload(result)) notes.shift();
  }
  if (Array.isArray(payload.answers)) {
    for (const size of [1000, 500, 240]) {
      if (fitsStoryActivityPayload(result)) break;
      result.answers = payload.answers.map(row => {
        if (!row || typeof row !== 'object' || typeof row.answer !== 'string' || row.answer.length <= size) return row;
        const head = Math.floor(size / 3);
        return { ...row, answer: `${row.answer.slice(0, head)}\n…\n${row.answer.slice(-(size - head - 3))}` };
      });
    }
  }
  return result as T;
}
