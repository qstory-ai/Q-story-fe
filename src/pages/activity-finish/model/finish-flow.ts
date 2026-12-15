/**
 * 체험 마무리 화면 순서(시안 「04 · 독후 활동과 보호자에게 보여주기」).
 * done: 아이 완료(TR-04). code: 보호자 코드 입력(TR-05). bye: 체험 종료(TR-07).
 */
export type FinishStep = 'done' | 'code' | 'bye';

export const FINISH_COPY = {
  doneTitle: '오늘도 즐거운 모험이었어!',
  doneSubtitle: '오늘 함께한 이야기를 부모님께도 알려드리자!',
  end: '끝내기',
  showParents: '부모님께 보여드리기',
  byeTitle: '다음에 또 만나자!',
  byeSubtitle: '오늘의 동화 체험이 끝났어요.',
  restart: '처음으로',
  clear: '지우기',
  backspace: '⌫',
  incomplete: '코드 6자리를 모두 입력해 주세요.',
  resume: '이어 하기',
} as const;

/** 키패드는 계정 부모 비밀번호와 같이 쓴다(features/parent-pin). 보호자 코드 길이도 6자리로 같다. */
export { KEYPAD_ROWS, PIN_LENGTH as CODE_LENGTH, keyFromKeyboard, pressKey, type KeypadKey } from '@/shared/lib';
