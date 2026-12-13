/**
 * 숫자 6자리 키패드(시안 TR-05). 체험 보호자 코드와 계정 부모 비밀번호가 같이 쓴다.
 */
export const PIN_LENGTH = 6;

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
  return code.length >= PIN_LENGTH ? code : code + key;
}

/**
 * 틀린 뒤의 키 하나(시안 TR-05 보호자 코드 오류). 틀려도 점 여섯 개는 채워진 채 남는다.
 * 이때 숫자를 누르면 그 숫자부터 처음 다시 넣는다. 지우기와 ⌫는 평소처럼 지운다.
 */
export function pressKeyAfterWrong(code: string, key: KeypadKey): string {
  if (key !== 'clear' && key !== 'back' && code.length >= PIN_LENGTH) return key;
  return pressKey(code, key);
}

/** 실제 키보드 입력을 키패드 키로 바꾼다. 해당 없으면 null. */
export function keyFromKeyboard(key: string): KeypadKey | null {
  if (/^[0-9]$/.test(key)) return key as KeypadKey;
  if (key === 'Backspace') return 'back';
  if (key === 'Escape' || key === 'Delete') return 'clear';
  return null;
}
