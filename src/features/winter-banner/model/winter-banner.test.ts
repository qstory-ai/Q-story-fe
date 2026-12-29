import assert from 'node:assert/strict';
import { test } from 'node:test';

import { winterBannerCta } from '@/entities/winter-prereg';

import {
  isWinterBannerOn,
  shouldShowWinterBanner,
  winterAppliedBannerText,
  winterPreregStartText,
  winterPreregUntilText,
  winterReportTitle,
} from './winter-banner';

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

test('배너 날짜는 서버 시각으로 만들고, 마감은 그 전날로 쓴다', () => {
  assert.equal(winterPreregStartText('2026-12-28T00:00:00+09:00'), '12월 28일 사전 신청 시작');
  assert.equal(winterPreregUntilText('2027-01-04T00:00:00+09:00'), '1월 3일까지 사전 신청');
  assert.equal(winterPreregUntilText('2027-01-06T00:00:00+09:00'), '1월 5일까지 사전 신청');
  assert.equal(winterPreregUntilText(''), '');
});

test('접수 후 배너는 판매 시작일과 마지막 날을 쓰고, 같은 달이면 날만 쓴다', () => {
  assert.deepEqual(winterAppliedBannerText('2027-01-04T00:00:00+09:00', '2027-01-12T00:00:00+09:00'), {
    title: '1월 4일부터 할인가로 구매할 수 있어요.',
    body: '사전 신청한 보호자 이메일로 로그인하면 11일까지 할인이 적용돼요.',
  });
  assert.equal(
    winterAppliedBannerText('2027-01-28T00:00:00+09:00', '2027-02-04T00:00:00+09:00').body,
    '사전 신청한 보호자 이메일로 로그인하면 2월 3일까지 할인이 적용돼요.',
  );
});
