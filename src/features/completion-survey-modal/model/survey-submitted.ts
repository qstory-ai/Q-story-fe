import { authStorages } from '@/shared/qa';

/**
 * 이 브라우저에서 후기를 보낸 이야기 목록. TR-S03의 "오늘의 독서 경험을 들려주실래요?" 카드는
 * 처음 의견을 남기는 보호자에게만 보여야 해서, 이미 보낸 이야기면 카드를 숨기는 데 쓴다.
 */
const KEY = 'qstory.survey.submitted.v1';

function read(): string[] {
  try {
    const rows: unknown = JSON.parse(authStorages().local()?.getItem(KEY) ?? '[]');
    return Array.isArray(rows) ? rows.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

export function markSurveySubmitted(storyId: string) {
  try {
    const rows = read().filter((id) => id !== storyId);
    authStorages().local()?.setItem(KEY, JSON.stringify([...rows, storyId].slice(-50)));
  } catch {
    // 저장 공간이 막혀 있으면 카드가 한 번 더 보일 뿐이다.
  }
}

export function hasSubmittedSurvey(storyId: string): boolean {
  return read().includes(storyId);
}
