// @ts-nocheck -- Node test runner.
import assert from 'node:assert/strict';
import test from 'node:test';
import { ONBOARDING_PARENT_DONE_PATH, afterOnboardingPath } from './after-onboarding';

test('체험 리포트에서 가입하면 가입 완료 화면을 거친다', () => {
  assert.equal(afterOnboardingPath('/reports', true), ONBOARDING_PARENT_DONE_PATH);
  assert.equal(afterOnboardingPath(undefined, true), ONBOARDING_PARENT_DONE_PATH);
});
test('반 코드처럼 따로 갈 곳이 있으면 그리로 간다', () => {
  assert.equal(afterOnboardingPath('/join?code=ABC', true), '/join?code=ABC');
  assert.equal(afterOnboardingPath('/reports', false), '/reports');
});
