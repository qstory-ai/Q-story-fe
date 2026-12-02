import assert from 'node:assert/strict';
import test from 'node:test';

import { sheetFit } from './sheet-fit';

test('시트가 화면에 들어가면 줄이지 않는다', () => {
  assert.equal(sheetFit(800, 900, false), 1);
  assert.equal(sheetFit(0, 900, false), 1);
});

test('시트가 길면 화면 높이에 맞춰 줄인다', () => {
  assert.equal(sheetFit(1000, 800, false), 0.8);
});

test('너무 작게는 줄이지 않고 좁은 화면은 그대로 스크롤한다', () => {
  assert.equal(sheetFit(2000, 800, false), 0.6);
  assert.equal(sheetFit(1000, 800, true), 1);
});
