import assert from 'node:assert/strict';
import { test } from 'node:test';

import { winterBannerCta } from '@/entities/winter-prereg';

import { isWinterBannerOn, shouldShowWinterBanner, winterProgramMoreUrl } from './winter-banner';

test('겨울 배너는 2027년 2월 1일 전까지만 켠다', () => {
  assert.equal(isWinterBannerOn(new Date(2027, 0, 31, 23, 59)), true);
  assert.equal(isWinterBannerOn(new Date(2027, 1, 1)), false);
});

test('겨울 배너는 홈과 같이 로그인한 보호자에게만 보인다', () => {
  const now = new Date(2026, 11, 27);
  assert.equal(shouldShowWinterBanner('PARENT', now), true);
  assert.equal(shouldShowWinterBanner('TUTOR', now), false);
  assert.equal(shouldShowWinterBanner(null, now), false);
  assert.equal(shouldShowWinterBanner('PARENT', new Date(2027, 1, 2)), false);
});

test('완독 리포트 배너는 from=report로 사전신청과 랜딩에 보낸다', () => {
  assert.deepEqual(winterBannerCta('open', false, 'report'), { kind: 'apply', label: '0원으로 사전신청하기', path: '/winter?from=report' });
  assert.equal(winterBannerCta('open', true, 'report').kind, 'applied');
  assert.equal(winterProgramMoreUrl('report'), 'https://qstory.ai.kr/?from=report');
  assert.equal(winterProgramMoreUrl('home_banner'), 'https://qstory.ai.kr/?from=home_banner');
});
