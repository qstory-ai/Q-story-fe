import assert from 'node:assert/strict';
import test from 'node:test';

import { duplicateRosterNames, parseRosterText, rosterRowIssues, type RosterDraftRow } from './bulk-roster';

const row = (name: string, phoneLast4: string, birthYear = ''): RosterDraftRow => ({ key: name, name, phoneLast4, birthYear });

test('붙여넣은 명단에서 제목 줄과 번호 칸을 빼고 읽는다', () => {
  const rows = parseRosterText('번호\t이름\t뒷자리\t출생연도\n1\t김서연\t1234\t2019\n2\t이준\t010-1234-5678\n\n');
  assert.deepEqual(
    rows.map(({ name, phoneLast4, birthYear }) => ({ name, phoneLast4, birthYear })),
    [
      { name: '김서연', phoneLast4: '1234', birthYear: '2019' },
      { name: '이준', phoneLast4: '5678', birthYear: '' },
    ],
  );
});

test('쉼표로 나눈 CSV도 읽는다', () => {
  const rows = parseRosterText('﻿김하린,4321,2018');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].name, '김하린');
  assert.equal(rows[0].phoneLast4, '4321');
});

test('이름·뒷자리·출생연도를 검사한다', () => {
  assert.deepEqual(rosterRowIssues(row('김서연', '1234', '2019'), 2026), []);
  assert.deepEqual(rosterRowIssues(row('', '12'), 2026), ['name', 'phoneLast4']);
  assert.deepEqual(rosterRowIssues(row('이준', '1234', '1990'), 2026), ['birthYear']);
});

test('같은 이름과 출석번호를 모은다', () => {
  assert.deepEqual(duplicateRosterNames([row('김서연', '1'), row('김 서연', '2'), row('이준', '3')]), [
    { name: '김서연', numbers: [1, 2] },
  ]);
});
