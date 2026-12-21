import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizeSessionCode } from './admin-records-api';

test('회차 코드는 앞뒤 공백을 떼고 대문자 6자리 16진수만 받는다', () => {
  assert.equal(normalizeSessionCode(' 3fa9c2 '), '3FA9C2');
  assert.equal(normalizeSessionCode('A1B2C3'), 'A1B2C3');
  assert.equal(normalizeSessionCode('A1B2C'), null);
  assert.equal(normalizeSessionCode('A1B2C3D'), null);
  assert.equal(normalizeSessionCode('G1B2C3'), null);
  assert.equal(normalizeSessionCode(''), null);
});
