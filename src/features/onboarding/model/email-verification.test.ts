import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  isEmailVerificationFailure,
  isVerifiedFor,
  normalizeCode,
  normalizeEmail,
  secondsLeft,
} from './email-verification';

test('인증 토큰 문제로 막힌 가입만 1단계로 돌린다', () => {
  assert.equal(isEmailVerificationFailure({ status: 410, code: 'EMAIL_VERIFICATION_EXPIRED' }), true);
  assert.equal(isEmailVerificationFailure({ status: 400, code: 'EMAIL_VERIFICATION_REQUIRED' }), true);
  assert.equal(isEmailVerificationFailure({ status: 409, code: 'LOGIN_ID_TAKEN' }), false);
  assert.equal(isEmailVerificationFailure({ status: 409, code: 'EMAIL_ALREADY_REGISTERED' }), true);
  assert.equal(isEmailVerificationFailure(null), false);
});

test('이메일은 서버와 같이 공백을 지우고 소문자로 맞춘다', () => {
  assert.equal(normalizeEmail('  Mom@Example.COM '), 'mom@example.com');
});

test('코드는 숫자 6자리만 남긴다', () => {
  assert.equal(normalizeCode('123 456'), '123456');
  assert.equal(normalizeCode('12-34-5678'), '123456');
  assert.equal(normalizeCode('abc'), '');
});

test('인증한 주소를 고치면 인증이 풀린다', () => {
  assert.equal(isVerifiedFor('a@b.co', 'tok', ' A@b.co '), true);
  assert.equal(isVerifiedFor('a@b.co', 'tok', 'a@b.com'), false);
  assert.equal(isVerifiedFor('a@b.co', null, 'a@b.co'), false);
  assert.equal(isVerifiedFor(null, 'tok', 'a@b.co'), false);
});

test('다시 받기 남은 초는 올림하고 지나면 0', () => {
  assert.equal(secondsLeft(null, 1000), 0);
  assert.equal(secondsLeft(61_000, 1_500), 60);
  assert.equal(secondsLeft(1_000, 5_000), 0);
});
