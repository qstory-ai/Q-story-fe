import assert from 'node:assert/strict';
import { test } from 'node:test';

import { winterBannerCta } from '@/entities/winter-prereg';

import { isWinterBannerOn, shouldShowWinterBanner, winterReportTitle } from './winter-banner';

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

test('완독 리포트 배너는 from=report로 상세에, 신청했으면 back=report로 신청 내역에 보낸다', () => {
  assert.deepEqual(winterBannerCta('open', false, 'report'), { kind: 'apply', label: '4주 프로그램과 할인 혜택 보기', path: '/winter?from=report' });
  assert.deepEqual(winterBannerCta('open', true, 'report'), { kind: 'applied', label: '내 신청 내역 확인하기', path: '/winter?view=me&back=report' });
});

test('리포트 배너 제목은 아이 이름을 다정하게 부르고, 모르면 아이로 쓴다', () => {
  const rest = ' 만든 이야기,\n한 권에 모아 볼까요?';
  assert.equal(winterReportTitle('이아름'), `아름이가${rest}`);
  assert.equal(winterReportTitle('김서아'), `서아가${rest}`);
  assert.equal(winterReportTitle(null), `아이가${rest}`);
  assert.equal(winterReportTitle('  '), `아이가${rest}`);
});
