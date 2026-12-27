/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  PASSWORD_MISMATCH_MESSAGE,
  WRONG_CURRENT_PASSWORD_MESSAGE,
  canSaveDisplayName,
  checkLoginPassword,
  loginPasswordFailure,
  reportPinRowVisible,
  reportPinValueLabel,
} from './account-forms';

test('세 칸이 다 맞아야 바꾸기 버튼이 켜진다', () => {
  assert.deepEqual(checkLoginPassword({ current: 'old-pass', next: 'new-pass-1', confirm: 'new-pass-1' }), {
    lengthOk: true,
    matchOk: true,
    mismatch: false,
    canSubmit: true,
  });
  assert.equal(checkLoginPassword({ current: '', next: 'new-pass-1', confirm: 'new-pass-1' }).canSubmit, false);
  assert.equal(checkLoginPassword({ current: 'old', next: 'short', confirm: 'short' }).canSubmit, false);
});

test('확인 칸이 비어 있으면 같다·다르다를 아직 말하지 않는다', () => {
  const check = checkLoginPassword({ current: 'old', next: 'new-pass-1', confirm: '' });
  assert.equal(check.matchOk, false);
  assert.equal(check.mismatch, false);
  assert.equal(check.canSubmit, false);
});

test('두 칸이 다르면 mismatch이고 버튼이 꺼진다', () => {
  const check = checkLoginPassword({ current: 'old', next: 'new-pass-1', confirm: 'new-pass-2' });
  assert.equal(check.mismatch, true);
  assert.equal(check.canSubmit, false);
  assert.equal(PASSWORD_MISMATCH_MESSAGE, '비밀번호가 서로 달라요.');
});

test('현재 비밀번호가 틀리면(401) 현재 비밀번호 칸에 시안 문구를 보인다', () => {
  assert.deepEqual(loginPasswordFailure({ code: 'INVALID_CREDENTIALS', status: 401, message: '현재 비밀번호가 올바르지 않아요.' }), {
    field: 'current',
    message: WRONG_CURRENT_PASSWORD_MESSAGE,
  });
  assert.equal(loginPasswordFailure({ status: 401 }).field, 'current');
});

test('다른 실패는 창 아래 공통 오류로 보인다', () => {
  const failure = loginPasswordFailure({ code: 'VALIDATION_FAILED', status: 400, message: '비밀번호는 8자 이상이어야 해요.' });
  assert.equal(failure.field, 'form');
  assert.ok(failure.message.length > 0);
});

test('이름은 비었거나 그대로면 저장하지 않는다', () => {
  assert.equal(canSaveDisplayName('민재', '민재'), false);
  assert.equal(canSaveDisplayName('  ', '민재'), false);
  assert.equal(canSaveDisplayName(' 민재 ', '민재'), false);
  assert.equal(canSaveDisplayName('민서', '민재'), true);
});

test('리포트 비밀번호 줄은 보호자가 아니거나 서버가 모르면 숨긴다', () => {
  assert.equal(reportPinRowVisible('hidden'), false);
  assert.equal(reportPinRowVisible('unsupported'), false);
  assert.equal(reportPinRowVisible('set'), true);
  assert.equal(reportPinRowVisible('unset'), true);
  assert.equal(reportPinValueLabel('set'), '숫자 6자리');
  assert.equal(reportPinValueLabel('unset'), '아직 정하지 않았어요');
});
