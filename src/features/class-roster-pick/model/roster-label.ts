import type { ClassRosterEntry } from '@/entities/auth';

/** 명단 한 줄 - 같은 이름을 구분하도록 선생님이 적은 보호자 번호 뒷자리를 붙인다. */
export function rosterEntryLabel(entry: ClassRosterEntry): string {
  return entry.phoneLast4 ? `${entry.name} · 보호자 번호 뒷자리 ${entry.phoneLast4}` : entry.name;
}
