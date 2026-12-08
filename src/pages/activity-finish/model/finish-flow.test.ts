import assert from 'node:assert/strict';
import { test } from 'node:test';

import { keyFromKeyboard, pressKey } from './finish-flow';

test('keypad fills six digits, then ignores more digits', () => {
  let code = '';
  for (const key of ['1', '2', '3', '4', '5', '6', '7'] as const) code = pressKey(code, key);
  assert.equal(code, '123456');
  assert.equal(pressKey(code, 'back'), '12345');
  assert.equal(pressKey(code, 'clear'), '');
  assert.equal(pressKey('', 'back'), '');
});

test('keyboard digits and erase keys map to the keypad', () => {
  assert.equal(keyFromKeyboard('7'), '7');
  assert.equal(keyFromKeyboard('Backspace'), 'back');
  assert.equal(keyFromKeyboard('Escape'), 'clear');
  assert.equal(keyFromKeyboard('a'), null);
  assert.equal(keyFromKeyboard('Enter'), null);
});
