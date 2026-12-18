import assert from 'node:assert/strict';
import { test } from 'node:test';

import { canAskMarketingOptIn } from './optin-dismissed';

test('고객 계정에만 완주 뒤 소식 받기를 묻는다', () => {
  assert.equal(canAskMarketingOptIn('PARENT'), true);
  assert.equal(canAskMarketingOptIn('TUTOR'), true);
  assert.equal(canAskMarketingOptIn('DIRECTOR'), true);
  assert.equal(canAskMarketingOptIn('STAFF'), false);
  assert.equal(canAskMarketingOptIn('QA'), false);
  assert.equal(canAskMarketingOptIn(null), false);
});
