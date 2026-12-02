/** 대화 횟수와 별도로 API 입력 크기를 제한한다. 전체 발화는 화면과 서버 원장에 남는다. */
export function activityNoteContext(notes: readonly string[], maxNotes = 10, maxText = 1000): string[] {
  const recent = notes.filter(note => note.trim()).slice(-maxNotes);
  return recent.map(note => note.length <= maxText ? note
    : `${note.slice(0, Math.floor(maxText / 3))}\n…\n${note.slice(-(maxText - Math.floor(maxText / 3) - 3))}`);
}
