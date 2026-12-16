const HANGUL_NAME = /^[가-힣]+$/;

/**
 * 아이에게 하는 말에서 부를 이름. 한글 세 글자 이름(김민서)은 한 글자 성을 빼고 이름만(민서) 쓴다(QA 12-15).
 * 질문 카드 · 궁금증 · 기자증 문구가 「김민서도」라고 부르는데 큐돌이 답은 「민서라면」이라 서로 달랐다.
 * 두 글자(서아) · 네 글자(남궁민수, 두 글자 성일 수도 있음) · 한글이 아닌 이름은 성을 가를 수 없어 그대로 둔다.
 * 보호자 화면(기록 · 리포트)의 이름 표시는 이 함수를 쓰지 않는다.
 */
export function childGivenName(name: string | null | undefined): string {
  const trimmed = (name ?? '').trim();
  if (!HANGUL_NAME.test(trimmed)) return trimmed;
  return trimmed.length === 3 ? trimmed.slice(1) : trimmed;
}
