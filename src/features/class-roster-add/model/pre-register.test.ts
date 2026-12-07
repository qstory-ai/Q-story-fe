import assert from 'node:assert/strict';
import test from 'node:test';

import { canPreRegister, sanitizePhoneLast4 } from './pre-register';

test('보호자 번호 뒷자리는 숫자만 4자리까지 남긴다', () => {
  assert.equal(sanitizePhoneLast4('12-3'), '123');
  assert.equal(sanitizePhoneLast4('123456'), '1234');
  assert.equal(sanitizePhoneLast4('abc'), '');
});

test('이름이 있고 뒷자리가 비었거나 4자리면 올릴 수 있다', () => {
  assert.equal(canPreRegister('김민서', ''), true);
  assert.equal(canPreRegister('김민서', '1234'), true);
  assert.equal(canPreRegister('김민서', '123'), false);
  assert.equal(canPreRegister('  ', '1234'), false);
});
