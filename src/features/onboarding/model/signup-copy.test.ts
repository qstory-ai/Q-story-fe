/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { normalizeWorkPhone, ROLE_SELECT_CARDS, SIGNUP_INTRO } from './signup-copy';

test('work phone keeps digits only and blank means not sent', () => {
  assert.equal(normalizeWorkPhone('02-1234-5678'), '0212345678');
  assert.equal(normalizeWorkPhone(' 010 1234 5678 '), '01012345678');
  assert.equal(normalizeWorkPhone('(031)123-4567'), '0311234567');
  assert.equal(normalizeWorkPhone('   '), null);
});

test('work phone that is not a Korean number is flagged', () => {
  for (const bad of ['777', '12-3456-7890', '010-1234-56789', '02-abcd-5678']) {
    assert.equal(normalizeWorkPhone(bad), undefined, bad);
  }
});

test('every signup role has a select card and an intro with three steps', () => {
  for (const card of ROLE_SELECT_CARDS) {
    assert.equal(SIGNUP_INTRO[card.role].steps.length, 3);
  }
  assert.deepEqual(ROLE_SELECT_CARDS.map((card) => card.role), ['PARENT', 'TUTOR', 'DIRECTOR']);
});
