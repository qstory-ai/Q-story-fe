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
  back: '← 아이 화면으로 돌아가기',
  guardianOnly: '보호자 전용',
  codeTitle: '오늘 아이가 남긴 생각을 만나보세요.',
  codeSubtitle: '체험 시작 때 정한 보호자 코드 6자리를 입력하면 아이의 질문과 대화, 독후 활동을 확인할 수 있어요.',
  openReport: '오늘의 리포트 확인하기',
  clear: '지우기',
  backspace: '⌫',
  wrong: '코드가 맞지 않아요. 다시 입력해 주세요.',
  incomplete: '코드 6자리를 모두 입력해 주세요.',
  locked: '코드를 여러 번 틀렸어요. 5분 뒤에 다시 입력해 주세요.',
  resume: '이어 하기',
} as const;

/** 보호자 코드 길이. entities/trial-session의 GUARDIAN_CODE_LENGTH와 같다. */
export const CODE_LENGTH = 6;

export type KeypadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | 'clear' | 'back';

/** 시안 키패드 배치. 마지막 줄은 지우기 · 0 · ⌫. */
export const KEYPAD_ROWS: KeypadKey[][] = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['clear', '0', 'back'],
];

/** 키 하나를 누른 뒤의 코드. 6자리가 차면 숫자는 더 받지 않는다. */
export function pressKey(code: string, key: KeypadKey): string {
  if (key === 'clear') return '';
  if (key === 'back') return code.slice(0, -1);
  return code.length >= CODE_LENGTH ? code : code + key;
}

/** 실제 키보드 입력을 키패드 키로 바꾼다. 해당 없으면 null. */
export function keyFromKeyboard(key: string): KeypadKey | null {
  if (/^[0-9]$/.test(key)) return key as KeypadKey;
  if (key === 'Backspace') return 'back';
  if (key === 'Escape' || key === 'Delete') return 'clear';
  return null;
}
