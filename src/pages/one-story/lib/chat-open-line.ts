import { childCall } from '@/entities/narration';

/**
 * 아이가 먼저 큐돌이를 부르면 여는 말(QA 12-26). 예전에는 「뭐가 궁금해?」였다.
 * 아이 이름을 불러 「하윤아 혹시 / 궁금한 게 있다면, / 나에게 물어봐 줘!」로 묻는다. 세 동화 모두 같은 말을 쓴다.
 * 카드에서는 세 줄로 나누고, 목소리와 대화 기록에는 한 줄로 넘긴다(chatOpenLineSpoken).
 * 아이가 묻는 좁은 카드는 한 줄에 11자 남짓 들어간다. 「하윤아 혹시 궁금한 게 있다면,」을 한 줄로 두면
 * 브라우저가 「궁금한 / 게」 사이에서 끊었다(QA 12-27, 1470x780). 그래서 구절마다 직접 줄을 바꾼다.
 */
export function chatOpenLine(childName: string): string {
  return `${childCall(childName)} 혹시\n궁금한 게 있다면,\n나에게 물어봐 줘!`;
}

/** 줄바꿈을 띄어쓰기로 바꾼 여는 말. 목소리로 읽거나 대화 기록에 남길 때 쓴다. */
export function chatOpenLineSpoken(childName: string): string {
  return chatOpenLine(childName).replace(/\s*\n\s*/g, ' ');
}
