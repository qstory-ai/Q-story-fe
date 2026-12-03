// @ts-nocheck -- Node test runner.
import assert from 'node:assert/strict';
import test from 'node:test';
import { interviewAnswers, interviewPhone } from './interview';

test('선택 문항은 답하지 않거나 거절하면 연락처와 동의 없이 제출한다', () => {
  assert.deepEqual(interviewAnswers('', '', false), { interviewParticipation: 'SKIPPED', interviewContactConsent: false });
  assert.deepEqual(interviewAnswers('NO', '010-0000-0000', true), { interviewParticipation: 'NO', interviewContactConsent: false });
});

test('인터뷰 신청은 올바른 번호와 명시적 동의를 함께 요구한다', () => {
  assert.equal(interviewAnswers('YES', '01000000000', false), null);
  assert.equal(interviewAnswers('YES', '', true), null);
  assert.deepEqual(interviewAnswers('YES', ' 010-0000-0000 ', true), {
    interviewParticipation: 'YES', interviewPhone: '01000000000', interviewContactConsent: true,
  });
});

test('번호에 섞인 글자나 이메일을 조용히 제거해서 저장하지 않는다', () => {
  for (const phone of ['parent@example.com', '01000000000abc', '010-123-4567', '+82 10 0000 0000', '02000000000']) {
    assert.equal(interviewPhone(phone), null);
  }
});
