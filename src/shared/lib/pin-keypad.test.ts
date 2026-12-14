import assert from 'node:assert/strict';
import { test } from 'node:test';

import { pressKey, pressKeyAfterWrong } from './pin-keypad';

test('after a wrong code, a digit starts a new code from that digit', () => {
  assert.equal(pressKeyAfterWrong('123456', '7'), '7');
  assert.equal(pressKeyAfterWrong('123456', '0'), '0');
});

test('after a wrong code, erase keys work as usual', () => {
  assert.equal(pressKeyAfterWrong('123456', 'back'), '12345');
  assert.equal(pressKeyAfterWrong('123456', 'clear'), '');
});

test('after a wrong code that was not full, a digit is appended as usual', () => {
  assert.equal(pressKeyAfterWrong('123', '4'), pressKey('123', '4'));
});
