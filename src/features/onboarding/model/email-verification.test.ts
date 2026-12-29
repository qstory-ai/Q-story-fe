import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  isEmailVerificationFailure,
  previewEmailVerification,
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

test('QA 예시 인증 상태는 서버를 부르지 않고 코드 입력·인증 완료를 보여 준다', async () => {
  const live = {
    enabled: false, verified: true, codeSent: false, code: '', setCode: () => {}, sending: true, confirming: false,
    error: '이전 오류', errorCode: 'CODE_MISMATCH', resendIn: 30, token: null,
    send: async () => { throw new Error('서버를 부르면 안 된다'); },
    confirm: async () => { throw new Error('서버를 부르면 안 된다'); },
    invalidate: () => {},
    snapshot: { sentTo: null, verifiedEmail: null, token: null, resendUntil: null },
  };
  const code = previewEmailVerification(live, 'code');
  assert.equal(code.enabled, true);
  assert.equal(code.codeSent, true);
  assert.equal(code.verified, false);
  assert.equal(code.error, null);
  assert.equal(code.errorCode, null);
  await code.send();
  await code.confirm();
  const verified = previewEmailVerification(live, 'verified');
  assert.equal(verified.verified, true);
  assert.equal(verified.token, 'qa-preview');
});
