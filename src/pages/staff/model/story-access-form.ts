/**
 * STAFF 공개 설정 입력칸은 한국 시간 「2027-01-04 00:00」 꼴로 받는다.
 * 서버에는 +09:00 오프셋을 붙인 ISO 문자열로 보낸다. 한국은 서머타임이 없어서 고정 오프셋으로 충분하다.
 */
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const INPUT_PATTERN = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2}))?$/;

/** 빈 칸이면 null(지금 열기). 형식이 틀리거나 없는 날짜면 undefined를 돌려준다. */
export function kstInputToIso(input: string): string | null | undefined {
  const trimmed = input.trim();
  if (trimmed === '') return null;
  const match = INPUT_PATTERN.exec(trimmed);
  if (!match) return undefined;
  const [, y, mo, d, h = '0', mi = '00'] = match;
  const year = Number(y);
  const month = Number(mo);
  const day = Number(d);
  const hour = Number(h);
  const minute = Number(mi);
  if (hour > 23 || minute > 59) return undefined;
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (probe.getUTCFullYear() !== year || probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) return undefined;
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${y}-${mo}-${d}T${pad(hour)}:${pad(minute)}:00+09:00`;
}

function kstParts(iso: string) {
  const time = Date.parse(iso);
  if (!Number.isFinite(time)) return null;
  const shifted = new Date(time + KST_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
  };
}

/** 서버 값(어느 오프셋이든)을 입력칸용 한국 시간 문자열로. null이면 빈 칸. */
export function isoToKstInput(iso: string | null): string {
  if (!iso) return '';
  const parts = kstParts(iso);
  if (!parts) return '';
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)} ${pad(parts.hour)}:${pad(parts.minute)}`;
}

/** 목록과 패널에 띄울 한 줄 요약. 예: 「1월 4일 0시 공개 · 이용권 전용」. */
export function describeStoryAccess(
  access: { requiresEntitlement: boolean; opensAt: string | null },
  now: Date = new Date(),
): string {
  const lock = access.requiresEntitlement ? '이용권 전용' : '누구나';
  const parts = access.opensAt ? kstParts(access.opensAt) : null;
  if (!parts || Date.parse(access.opensAt as string) <= now.getTime()) return `공개 중 · ${lock}`;
  const minute = parts.minute === 0 ? '' : ` ${parts.minute}분`;
  return `${parts.month}월 ${parts.day}일 ${parts.hour}시${minute} 공개 예정 · ${lock}`;
}
