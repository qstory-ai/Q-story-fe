// @ts-nocheck -- Node test runner.
import assert from 'node:assert/strict';
import test from 'node:test';
import { ONBOARDING_PARENT_DONE_PATH, afterOnboardingPath, trialChildNameForSignup } from './after-onboarding';

test('체험 리포트에서 가입하면 가입 완료 화면을 거친다', () => {
  assert.equal(afterOnboardingPath('/reports', true), ONBOARDING_PARENT_DONE_PATH);
  assert.equal(afterOnboardingPath(undefined, true), ONBOARDING_PARENT_DONE_PATH);
});
test('반 코드처럼 따로 갈 곳이 있으면 그리로 간다', () => {
  assert.equal(afterOnboardingPath('/join?code=ABC', true), '/join?code=ABC');
  assert.equal(afterOnboardingPath('/reports', false), '/reports');
});
test('무료체험을 하고 가입하면 체험 때 적은 이름을 미리 넣는다(QA 12-23)', () => {
  assert.equal(trialChildNameForSignup(true, ' 바다 '), '바다');
  assert.equal(trialChildNameForSignup(true, undefined), '');
  assert.equal(trialChildNameForSignup(false, '바다'), '');
});
