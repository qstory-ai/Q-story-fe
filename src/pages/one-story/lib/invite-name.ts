import { childGivenName, hasKoreanBatchim } from '@/shared/lib';

const HANGUL_END = /[가-힣]$/;
// 문장 처음이나 띄어쓰기·문장부호·여는 따옴표 뒤에 오는 "너도", "너라면", "너는"만 바꾼다("너무", "너희"는 그대로).
// 헨젤과 그레텔 원고는 질문을 “ ”로 감싸서 따옴표 바로 뒤도 문장 처음으로 본다(QA 12-11).
const YOU_WITH_PARTICLE = /(^|[\s.,!?“"‘'])너(도|라면|는)(?=\s)/g;
// "네가"는 "민준이가", "서아가"로 바꾼다.
const YOU_AS_SUBJECT = /(^|[\s.,!?“"‘'])네가(?=\s)/g;

/** 아이를 부르는 이름 - 받침이 있으면 "이"를 붙인다(민준 → 민준이, 서아 → 서아). 한글로 끝나지 않으면 그대로. */
export function childNickname(childName: string): string {
  // 김민서 → 민서(QA 12-15). 성까지 붙여 「김민서도」로 부르지 않는다.
  const name = childGivenName(childName);
  if (!name || !HANGUL_END.test(name)) return name;
  return hasKoreanBatchim(name) ? `${name}이` : name;
}

/**
 * 질문 초대 문장의 "너도/너라면/너는"을 아이 이름으로 바꾼다(QA 12-02 2차).
 * "너도 자야 하는데" → "민준이도 자야 하는데", "너라면" → "서아라면". 이름이 없으면 문장을 그대로 둔다.
 * "는"은 받침 있는 이름 뒤에서도 "민준이는"이 되도록 별명 뒤에 붙인다.
 */
export function nameInvitePrompt(text: string, childName: string): string {
  const nick = childNickname(childName);
  if (!nick) return text;
  return text
    .replace(YOU_WITH_PARTICLE, (_match, lead: string, particle: string) => `${lead}${nick}${particle}`)
    .replace(YOU_AS_SUBJECT, (_match, lead: string) => `${lead}${nick}가`);
}
