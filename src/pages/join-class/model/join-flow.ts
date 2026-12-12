import type { ClassRosterEntry } from '@/entities/auth';

/** 반 코드는 영문·숫자만 남겨 대문자로 쓴다. 안내문에 "HS - 4827"처럼 띄어 적어도 같은 코드로 본다. */
export function normalizeClassCode(raw: string): string {
  return raw.replace(/[^0-9a-z]/gi, '').toUpperCase();
}

/** 화면에 보여 줄 반 코드 - 영문 2자와 숫자 4자면 시안처럼 "HS-4827"로 끊는다. 그 밖의 모양은 받은 그대로 둔다. */
export function displayClassCode(raw: string): string {
  const code = normalizeClassCode(raw);
  return /^[A-Z]{2}\d{4}$/.test(code) ? `${code.slice(0, 2)}-${code.slice(2)}` : raw;
}

export function isClassCode(code: string): boolean {
  return /^[A-Z0-9]{4,16}$/.test(code);
}

/** 출석표 한 자리 - 출석 번호와 뒷자리 확인이 필요한지. */
export type RosterSeat = { id: string; name: string; number: number; needsPhoneLast4: boolean };

/**
 * 서버 명단을 출석 자리로 바꾼다. 옛 서버에는 number·hasPhoneLast4가 없다. 그때는 목록 순서를 번호로 쓰고 뒷자리 확인은
 * 건너뛴다(옛 서버는 뒷자리를 비교하지 않는다).
 */
export function rosterSeats(entries: ClassRosterEntry[]): RosterSeat[] {
  return entries
    .map((entry, index) => ({
      id: entry.id,
      name: entry.name,
      number: typeof entry.number === 'number' && entry.number > 0 ? entry.number : index + 1,
      needsPhoneLast4: entry.hasPhoneLast4 === true,
    }))
    .sort((a, b) => a.number - b.number);
}

/** 뒷자리 확인 실패 - mismatch는 다시 넣을 수 있고, locked는 더 못 넣어 선생님께 요청해야 한다. */
export type PhoneCheckFailure = { kind: 'mismatch' | 'locked'; message: string };

const LOCKED_MESSAGE = '여러 번 달라서 지금은 더 입력할 수 없어요. 선생님께 연결을 요청해 주세요.';

export function phoneCheckFailure(failure: unknown): PhoneCheckFailure | null {
  if (!(failure instanceof Error)) return null;
  const code = (failure as Error & { code?: unknown }).code;
  if (code === 'PHONE_LAST4_MISMATCH') {
    return { kind: 'mismatch', message: failure.message || '선생님이 등록한 번호와 달라요.' };
  }
  if (code === 'PHONE_LAST4_LOCKED') return { kind: 'locked', message: LOCKED_MESSAGE };
  return null;
}
