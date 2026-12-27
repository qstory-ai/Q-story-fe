import { childCall } from '@/entities/narration';

/**
 * 아이가 먼저 큐돌이를 부르면 여는 말(QA 12-26). 예전에는 「뭐가 궁금해?」였다.
 * 아이 이름을 불러 「하윤아 혹시 궁금한 게 있다면, / 나에게 물어봐 줘!」로 묻는다. 세 동화 모두 같은 말을 쓴다.
 * 카드에서는 쉼표 뒤에서 줄을 바꾸고, 목소리와 대화 기록에는 한 줄로 넘긴다(chatOpenLineSpoken).
 */
export function chatOpenLine(childName: string): string {
  return `${childCall(childName)} 혹시 궁금한 게 있다면,\n나에게 물어봐 줘!`;
}

/** 줄바꿈을 띄어쓰기로 바꾼 여는 말. 목소리로 읽거나 대화 기록에 남길 때 쓴다. */
export function chatOpenLineSpoken(childName: string): string {
  return chatOpenLine(childName).replace(/\s*\n\s*/g, ' ');
}
