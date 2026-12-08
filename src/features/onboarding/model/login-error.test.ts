/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { messageForError } from '@/shared/api';

import { loginErrorMessage } from './login-error';

const MISMATCH = '아이디 또는 비밀번호가 맞지 않아요.';

test('login 401 with INVALID_CREDENTIALS shows the mismatch copy', () => {
  assert.equal(loginErrorMessage({ code: 'INVALID_CREDENTIALS', status: 401, message: '아이디 또는 비밀번호가 올바르지 않아요.' }), MISMATCH);
});

test('login 401 without a code still shows the mismatch copy, not "로그인이 필요해요"', () => {
  assert.equal(loginErrorMessage({ status: 401, message: '' }), MISMATCH);
});

test('other screens keep the session copy for a bare 401', () => {
  assert.equal(messageForError({ status: 401, message: '' }), '로그인이 필요해요.');
});

test('rate limit, server and network errors keep the shared copy', () => {
  assert.equal(
    loginErrorMessage({ code: 'RATE_LIMITED', status: 429, message: '로그인 시도가 너무 많아요. 15분 뒤에 다시 시도해 주세요.' }),
    '로그인 시도가 너무 많아요. 15분 뒤에 다시 시도해 주세요.',
  );
  assert.equal(loginErrorMessage({ code: 'INTERNAL_ERROR', status: 500, message: '' }), '서버가 잠깐 문제가 생겼어요. 잠시 후 다시 시도해 주세요.');
  assert.equal(loginErrorMessage({ status: 503, message: '' }), '서버가 잠깐 문제가 생겼어요. 잠시 후 다시 시도해 주세요.');
  const network = new TypeError('Failed to fetch');
  assert.equal(loginErrorMessage(network), messageForError(network));
  assert.equal(loginErrorMessage(null), '로그인하지 못했어요. 잠시 후 다시 시도해 주세요.');
});
