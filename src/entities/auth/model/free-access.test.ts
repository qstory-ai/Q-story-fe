import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isFreeAccess } from './free-access';

test('서버가 freeAccess=true를 보낼 때만 무료 개방으로 본다', () => {
  assert.equal(isFreeAccess({ freeAccess: true }), true);
  assert.equal(isFreeAccess({ freeAccess: false }), false);
});

test('값이 없는 예전 서버 응답이나 비로그인은 기존 화면을 유지한다', () => {
  assert.equal(isFreeAccess({}), false);
  assert.equal(isFreeAccess(null), false);
  assert.equal(isFreeAccess(undefined), false);
});
