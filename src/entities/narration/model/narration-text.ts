/**
 * The on-demand TTS backend (NarrationContractValidator) rejects any control character in `text`,
 * including a literal newline - but multi-sentence fallback/branch lines carry '\n' between
 * sentences by design (see the story package's manifest tests, which do the same flattening to
 * compare against pre-recorded audio transcripts). Flatten at the network boundary, right before
 * building a /v1/narrations(/stream) request body, so on-screen captions can keep their line
 * breaks while only the wire payload is squashed to what the backend actually accepts. Every
 * caller of that endpoint (narrate-story's narration clients) must run its
 * `text` through this first.
 */
export function sanitizeNarrationText(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/** BE NarrationContractValidator는 UTF-16 기준 120자를 넘는 요청을 거절한다(400 INVALID_NARRATION_TEXT). */
export const NARRATION_MAX_CHARS = 120;

/**
 * 읽어 줄 글을 /v1/narrations(/stream) 한 번에 보낼 조각으로 나눈다.
 * 줄바꿈과 겹친 공백은 한 칸으로 줄이고 문장 단위로 자른다. 120자를 넘는 문장은 120자씩 끊는다.
 * 짧은 문장은 mergeUpTo 자 안에서 앞 조각에 이어 붙인다. 기본값은 서버 제한인 120자다.
 * 예전에는 "문장. ⏎" 처럼 마침표 뒤 공백과 줄바꿈이 붙은 자리에서 공백만 남은 조각이 생겼고 서버가 400을 돌려 읽기 전체가 멈췄다(QA 12-02).
 */
export function narrationChunks(text: string, mergeUpTo = NARRATION_MAX_CHARS): string[] {
  const limit = Math.min(NARRATION_MAX_CHARS, Math.max(0, mergeUpTo));
  const sentences = (sanitizeNarrationText(text).match(/[^.!?。！？]+[.!?。！？]*/g) ?? [])
    .map(sentence => sentence.trim()).filter(sentence => /[\p{L}\p{N}]/u.test(sentence));
  const chunks: string[] = [];
  for (const sentence of sentences) {
    for (let offset = 0; offset < sentence.length; offset += NARRATION_MAX_CHARS) {
      const piece = sentence.slice(offset, offset + NARRATION_MAX_CHARS).trim();
      const last = chunks.length - 1;
      if (last >= 0 && chunks[last].length + 1 + piece.length <= limit) chunks[last] = `${chunks[last]} ${piece}`;
      else if (piece) chunks.push(piece);
    }
  }
  return chunks;
}
