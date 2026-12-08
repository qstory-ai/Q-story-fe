import type { ClassRosterEntry } from '@/entities/auth';

import { maskName } from './mask-name';

/**
 * 명단 한 줄 - 출석 번호와 가운데 글자를 가린 이름(1번 김*연). 다른 집 아이 이름이 그대로 보이지 않게 가린다.
 * 옛 서버는 번호 대신 보호자 번호 뒷자리를 보냈다 - 그때는 뒷자리로 같은 이름을 구분한다.
 */
export function rosterEntryLabel(entry: ClassRosterEntry, fallbackNumber?: number): string {
  const number = typeof entry.number === 'number' && entry.number > 0 ? entry.number : fallbackNumber;
  const name = number ? `${number}번 ${maskName(entry.name)}` : maskName(entry.name);
  return entry.phoneLast4 ? `${name} · 보호자 번호 뒷자리 ${entry.phoneLast4}` : name;
}
