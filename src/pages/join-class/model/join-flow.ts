import type { ClassRosterEntry } from '@/entities/auth';

/** 반 코드는 영문·숫자만 남겨 대문자로 쓴다. 안내문에 "HS - 4827"처럼 띄어 적어도 같은 코드로 본다. */
export function normalizeClassCode(raw: string): string {
  return raw.replace(/[^0-9a-z]/gi, '').toUpperCase();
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

/** 이미 연결에 쓴 체험 QR을 다시 열었을 때 - 서버는 연결 코드를 지우고 404를 준다. */
export const USED_CLAIM_MESSAGE =
  '이 QR은 이미 다른 아이 연결에 쓰였어요. 이미 연결한 아이는 마이페이지 › 수업 연결에서 볼 수 있어요. 형제자매라면 출석표에서 아이를 골라 주세요.';

/** 고른 프로필이 이미 이 반에 있을 때(409 DUPLICATE_CHILD_LINK) - 형제자매 QR을 언니 프로필로 이으려던 경우가 많다. */
export const DUPLICATE_CHILD_MESSAGE = '이 프로필은 이미 이 반에 있어요. 다른 아이라면 "다른 아이예요"를 골라 새 프로필로 연결해 주세요.';

export type ClaimJoinFailure = 'used-claim' | 'duplicate-child';

/** 체험 QR 연결 실패 중 화면이 따로 안내해야 하는 두 경우를 가린다. */
export function claimJoinFailure(failure: unknown, hasClaim: boolean): ClaimJoinFailure | null {
  const error = failure as { code?: unknown; status?: unknown } | null;
  if (!error || typeof error !== 'object') return null;
  if (error.code === 'DUPLICATE_CHILD_LINK') return 'duplicate-child';
  if (hasClaim && (error.code === 'NOT_FOUND' || error.status === 404)) return 'used-claim';
  return null;
}

type MembershipLike = { studentName: string; className: string | null; organizationName: string | null };
type ChildLike = { id: string; name: string };

function sameName(a: string, b: string): boolean {
  return a.replace(/\s+/g, '') === b.replace(/\s+/g, '');
}

/**
 * 이미 이 반에 들어가 있는 아이 프로필 id. 반 목록 응답에 아이 id가 없어서 반 이름·기관과 아이 이름으로 맞춘다.
 * 서버는 새 프로필을 만들 때 학생 이름을 그대로 쓰므로 대부분 맞는다. 못 맞추면 서버의 409로 한 번 더 막힌다.
 */
export function childIdsInClass(
  children: ChildLike[],
  memberships: MembershipLike[],
  preview: { className: string; organizationName: string | null },
): Set<string> {
  const inClass = memberships.filter(
    (m) => m.className === preview.className && (m.organizationName ?? null) === (preview.organizationName ?? null),
  );
  return new Set(children.filter((child) => inClass.some((m) => sameName(m.studentName, child.name))).map((child) => child.id));
}
