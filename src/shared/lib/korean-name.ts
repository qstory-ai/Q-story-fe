import { hasKoreanBatchim } from './korean-particle';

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

/**
 * 보호자 화면에서 아이를 다정하게 부르는 이름 - 성을 뺀 이름에 받침이 있으면 "이"를 붙인다(이아름 → 아름이, 김서아 → 서아).
 * 뒤에 조사를 붙일 때는 이 결과에 붙인다(아름이의, withParticle(…, '이/가') → 아름이가).
 */
export function childNickname(name: string | null | undefined): string {
  const given = childGivenName(name);
  if (!HANGUL_NAME.test(given)) return given;
  return hasKoreanBatchim(given) ? `${given}이` : given;
}
