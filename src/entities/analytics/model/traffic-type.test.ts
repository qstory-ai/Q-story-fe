import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import { trafficTypeForUrl } from './beta-events';
import { isAutomatedBrowser, isInternalRole, setInternalAnalyticsAccount, trafficTypeForHost, withInternalAccount } from './traffic-type';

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
  assert.equal(withInternalAccount('beta', false), 'beta');
  setInternalAnalyticsAccount(true);
  assert.equal(withInternalAccount('beta', false), 'qa');
  assert.equal(withInternalAccount('dev', false), 'dev');
  assert.ok(isInternalRole('QA'));
  assert.ok(isInternalRole('STAFF'));
  assert.equal(isInternalRole('PARENT'), false);
});

test('자동화 브라우저는 공개 주소에서도 dev로 센다', () => {
  assert.equal(isAutomatedBrowser({ webdriver: true }), true);
  assert.equal(isAutomatedBrowser({ webdriver: false }), false);
  assert.equal(isAutomatedBrowser({}), false);
  assert.equal(isAutomatedBrowser(undefined), false);
  assert.equal(withInternalAccount('beta', true), 'dev');
  assert.equal(withInternalAccount('qa', true), 'qa');
  setInternalAnalyticsAccount(true);
  assert.equal(withInternalAccount('beta', true), 'dev');
});
