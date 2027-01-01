/**
 * 메일 수신 거부 화면(/mail/unsubscribe?t=) 문구.
 * 서버가 돌려준 kind로 무엇을 껐는지 고른다. 모르는 kind도 "껐어요"로 끝낸다.
 */

export type UnsubscribeCopy = { chip: string; title: string; body: string };

/** 주소의 t. 없거나 너무 길면 null로 보고 서버를 부르지 않는다(서버도 512자 넘으면 거절한다). */
export function readUnsubscribeToken(search: string): string | null {
  const value = new URLSearchParams(search).get('t')?.trim() ?? '';
  if (!value || value.length > 512) return null;
  return value;
}

export function unsubscribeDoneCopy(kind: string): UnsubscribeCopy {
  if (kind === 'winter-prereg') {
    return {
      chip: '수신 거부 완료',
      title: '구매 안내 메일을 껐어요',
      body: '겨울방학 그림책 모험대 구매 안내 메일을 더 보내지 않아요.\n사전 신청과 할인은 그대로예요.',
    };
  }
  if (kind === 'marketing') {
    return {
      chip: '수신 거부 완료',
      title: '마케팅 소식 받기를 껐어요',
      body: '큐스토리 마케팅 메일을 더 보내지 않아요.\n다시 받고 싶으면 마이페이지 알림 설정에서 켤 수 있어요.',
    };
  }
  return { chip: '수신 거부 완료', title: '메일 받기를 껐어요', body: '이 메일을 더 보내지 않아요.' };
}

export const UNSUBSCRIBE_FAILED_COPY: UnsubscribeCopy = {
  chip: '수신 거부',
  title: '링크를 확인하지 못했어요',
  body: '링크가 올바르지 않거나 기간이 지났어요.\nqstoryai@gmail.com으로 알려 주시면 바로 처리해 드릴게요.',
};
