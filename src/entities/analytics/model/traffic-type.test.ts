import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import { trafficTypeForUrl } from './beta-events';
import { isInternalRole, setInternalAnalyticsAccount, trafficTypeForHost, withInternalAccount } from './traffic-type';

afterEach(() => setInternalAnalyticsAccount(false));

test('QA 주소와 개발 주소는 통계에서 빠지는 구분으로 나눈다', () => {
  assert.equal(trafficTypeForHost('qa.qstory.ai.kr'), 'qa');
  assert.equal(trafficTypeForHost('admin.qstory.ai.kr'), 'qa');
  assert.equal(trafficTypeForHost('dev.qstory.ai.kr'), 'dev');
  assert.equal(trafficTypeForHost('demo.qstory.ai.kr'), 'beta');
  assert.equal(trafficTypeForHost('evil-qa.qstory.ai.kr'), 'beta');
  assert.equal(trafficTypeForUrl('https://qa.qstory.ai.kr/admin'), 'qa');
});

test('공개 주소라도 QA·STAFF 계정이면 qa로 센다', () => {
  assert.equal(withInternalAccount('beta'), 'beta');
  setInternalAnalyticsAccount(true);
  assert.equal(withInternalAccount('beta'), 'qa');
  assert.equal(withInternalAccount('dev'), 'dev');
  assert.ok(isInternalRole('QA'));
  assert.ok(isInternalRole('STAFF'));
  assert.equal(isInternalRole('PARENT'), false);
});
