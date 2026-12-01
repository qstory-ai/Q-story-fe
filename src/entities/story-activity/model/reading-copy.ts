import { copyFiller, mergeCopy, type ActivityContent } from './activity-copy';

/**
 * 독서 중 화면(READING) 기본 문구. 서버(BE db/schema/118)가 이야기마다 덮어쓸 수 있다.
 * 화면 코드와 떨어진 node 테스트에서도 읽히게 큐돌이 이름은 글로 적었다(KID_BUDDY_NAME과 같다).
 * savedToast는 큐돌이와 대화를 닫으면 뜨는 기록 알림(피그마 2차 수정안 독서 중08, 09)이다.
 */
export const READING_COPY = {
  savedToast: '큐돌이와 나눈 이야기를 기록해 뒀어. 이야기를 이어서 들어 보자!',
};

export type ReadingCopy = typeof READING_COPY;

/** 서버 문구를 얹고 이야기 변수({hero}, {buddy})까지 채운 독서 중 문구. */
export function readingCopy(content: ActivityContent | null | undefined): ReadingCopy {
  const merged = mergeCopy(READING_COPY, content?.READING);
  const fill = copyFiller(content);
  return { savedToast: fill(merged.savedToast) };
}
