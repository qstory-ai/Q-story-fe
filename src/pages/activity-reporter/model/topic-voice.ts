/**
 * 주제 카드를 골랐을 때 읽을 한 줄. 카드에 보이는 순서대로 인물 태그, 제목, 설명을 잇는다.
 * 고른 카드가 없으면 빈 줄이라 화면 제목을 대신 읽는다(QA 12-13).
 */
export function topicVoiceLine(
  topic: { title: string; description?: string } | undefined,
  tag: string,
): string {
  if (!topic) return '';
  return [tag, topic.title, topic.description ?? '']
    .map(part => part.replaceAll('\n', ' ').trim().replace(/[.!?]+$/, ''))
    .filter(Boolean)
    .join('. ') + '.';
}
