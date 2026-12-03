import assert from 'node:assert/strict';
import test from 'node:test';
import { needsTrialGate } from './trial-gate';

test('로그인하지 않은 체험만 신청 양식을 먼저 띄운다', () => {
  assert.equal(needsTrialGate('anonymous', false), true);
  assert.equal(needsTrialGate('authenticated', false), false);
  assert.equal(needsTrialGate('loading', false), false);
  assert.equal(needsTrialGate('anonymous', true), false);
});
