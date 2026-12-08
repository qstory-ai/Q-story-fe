/** 한 반에 미리 올릴 수 있는 아이 수(시안 안내 문구 기준). */
export const MAX_CLASS_STUDENTS = 40;

/** 아이들 등록 표의 한 줄. 입력 중인 값이라 모두 문자열로 둔다. */
export type RosterDraftRow = {
  key: string;
  name: string;
  phoneLast4: string;
  birthYear: string;
};

export type RosterRowIssue = 'name' | 'phoneLast4' | 'birthYear';

let keySeed = 0;
function nextKey() {
  keySeed += 1;
  return `row-${keySeed}`;
}

export function emptyRosterRow(): RosterDraftRow {
  return { key: nextKey(), name: '', phoneLast4: '', birthYear: '' };
}

/** 이름·뒷자리·출생연도 중 하나라도 적혀 있는 줄. 빈 줄은 등록하지 않는다. */
export function isFilledRow(row: RosterDraftRow): boolean {
  return row.name.trim() !== '' || row.phoneLast4.trim() !== '' || row.birthYear.trim() !== '';
}

const HEADER_HINT = /이름|name/i;

/**
 * 붙여넣은 명단·CSV를 줄로 바꾼다. 칸은 탭·쉼표·세미콜론으로 나눈다. 칸 순서는 [번호] 이름, 뒷자리, 출생연도다.
 * 첫 칸이 숫자만이면 번호로 보고 건너뛴다. 제목 줄(이름이 들어간 첫 줄)과 빈 줄은 뺀다.
 * 연락처를 통째로 적었으면 숫자만 남겨 뒤 4자리를 쓴다.
 */
export function parseRosterText(text: string): RosterDraftRow[] {
  const body = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const lines = body.split(/\r?\n/);
  const rows: RosterDraftRow[] = [];
  lines.forEach((line, index) => {
    if (line.trim() === '') return;
    if (index === 0 && HEADER_HINT.test(line)) return;
    const cells = line.split(/[\t,;]/).map((cell) => cell.trim().replace(/^"(.*)"$/, '$1').trim());
    if (cells.length > 1 && /^\d{1,3}$/.test(cells[0]) && cells[1] !== '' && !/^\d+$/.test(cells[1])) cells.shift();
    const [name = '', phone = '', birthYear = ''] = cells;
    const digits = phone.replace(/\D/g, '');
    rows.push({
      key: nextKey(),
      name,
      phoneLast4: digits.length > 4 ? digits.slice(-4) : digits,
      birthYear: birthYear.replace(/\D/g, ''),
    });
  });
  return rows;
}

/** 이름 필수(20자까지), 뒷자리 숫자 4자리 필수, 출생연도는 비우거나 올해부터 20년 전까지의 4자리. */
export function rosterRowIssues(row: RosterDraftRow, currentYear = new Date().getFullYear()): RosterRowIssue[] {
  const issues: RosterRowIssue[] = [];
  const name = row.name.trim();
  if (name === '' || Array.from(name).length > 20) issues.push('name');
  if (!/^\d{4}$/.test(row.phoneLast4.trim())) issues.push('phoneLast4');
  const year = row.birthYear.trim();
  if (year !== '') {
    const value = Number(year);
    if (!/^\d{4}$/.test(year) || value > currentYear || value < currentYear - 20) issues.push('birthYear');
  }
  return issues;
}

export const ROSTER_ISSUE_MESSAGE: Record<RosterRowIssue, string> = {
  name: '이름을 확인해 주세요',
  phoneLast4: '뒷자리를 확인해 주세요',
  birthYear: '출생연도를 확인해 주세요',
};

/** 같은 이름이 둘 이상인 경우 - 이름과 그 줄들의 출석번호(1부터). */
export function duplicateRosterNames(rows: RosterDraftRow[]): Array<{ name: string; numbers: number[] }> {
  const byName = new Map<string, number[]>();
  rows.forEach((row, index) => {
    const name = row.name.replace(/\s+/g, '');
    if (name === '') return;
    byName.set(name, [...(byName.get(name) ?? []), index + 1]);
  });
  return [...byName.entries()].filter(([, numbers]) => numbers.length > 1).map(([name, numbers]) => ({ name, numbers }));
}

/** 엑셀 양식 - 엑셀에서 바로 열리도록 BOM을 붙인 CSV. */
export function rosterTemplateCsv(): string {
  return '﻿번호,아이 이름,보호자 연락처 뒤 4자리,출생연도\n1,김서연,1234,2019\n';
}
