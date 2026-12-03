/** 큐돌이 낭독 실패를 브라우저 기본 목소리로 숨기면 대화와 다른 인물처럼 들린다. */
export function isQdoriSpeaker(speakerId: string): boolean {
  return /-SPK-(?:GUIDE|NARRATOR)$/.test(speakerId);
}
