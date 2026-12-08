import assert from 'node:assert/strict';
import test from 'node:test';

import { isTrialClaimWaitPath } from './claim-trials-into';

test('trial claim waits while signing up, logging in, onboarding or picking a child', () => {
  for (const path of ['/signup', '/login', '/onboarding/parent', '/parent/save-trial']) assert.equal(isTrialClaimWaitPath(path), true);
  for (const path of ['/reports', '/parent', '/parent/trial-saved', '/library', '/signupx']) assert.equal(isTrialClaimWaitPath(path), false);
});
