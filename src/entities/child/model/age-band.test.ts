import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseBirthMonthInput, parseBirthYearInput } from './age-band';

const NOW = new Date('2026-12-08T00:00:00Z');

test('출생 연도 입력은 단위를 붙여도 받고 2~14세 밖은 거절한다', () => {
  assert.equal(parseBirthYearInput('2020', NOW), 2020);
  assert.equal(parseBirthYearInput('2020년', NOW), 2020);
  assert.equal(parseBirthYearInput('2025', NOW), null);
  assert.equal(parseBirthYearInput('2010', NOW), null);
  assert.equal(parseBirthYearInput('20', NOW), null);
  assert.equal(parseBirthYearInput('', NOW), null);
});

test('출생 월 입력은 1~12만 받는다', () => {
  assert.equal(parseBirthMonthInput('7월'), 7);
  assert.equal(parseBirthMonthInput('12'), 12);
  assert.equal(parseBirthMonthInput('0'), null);
  assert.equal(parseBirthMonthInput('13'), null);
  assert.equal(parseBirthMonthInput('월'), null);
});
