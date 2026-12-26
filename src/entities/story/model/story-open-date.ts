import type { StoryCatalogEntry } from '../api/story-api';

/**
 * 겨울방학 콘텐츠처럼 공개일이 정해진 이야기. 서버(StoryCatalogEntry.opensAt)가 준 시각 전이면 아직 안 열린 것이다.
 * 서버도 그 전에는 내용을 403 STORY_NOT_YET_OPEN으로 막는다. 화면은 카드에 공개일을 띄우는 데만 쓴다.
 */
export function isNotYetOpen(story: Pick<StoryCatalogEntry, 'opensAt'>, now: Date = new Date()): boolean {
  if (!story.opensAt) return false;
  const opens = Date.parse(story.opensAt);
  return Number.isFinite(opens) && now.getTime() < opens;
}

const KOREA_DAY = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric' });

/** 안 열린 이야기면 「1월 4일 공개」, 열렸거나 공개일이 없으면 null. 날짜는 한국 시간 기준이다. */
export function opensOnLabel(story: Pick<StoryCatalogEntry, 'opensAt'>, now: Date = new Date()): string | null {
  if (!isNotYetOpen(story, now) || !story.opensAt) return null;
  const parts = KOREA_DAY.formatToParts(new Date(story.opensAt));
  const month = parts.find((part) => part.type === 'month')?.value;
  const day = parts.find((part) => part.type === 'day')?.value;
  return month && day ? `${month}월 ${day}일 공개` : null;
}
