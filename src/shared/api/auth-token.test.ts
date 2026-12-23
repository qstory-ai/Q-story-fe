import assert from 'node:assert/strict';
import { test } from 'node:test';

import { setTrialRequestToken, trialTokenHeader } from './auth-token';

test('체험 토큰이 있으면 체험 헤더만 만든다(QA 12-23)', () => {
  setTrialRequestToken('trial-abc');
  assert.deepEqual(trialTokenHeader(), { 'x-qstory-trial-token': 'trial-abc' });
  setTrialRequestToken(null);
  assert.deepEqual(trialTokenHeader(), {});
});
