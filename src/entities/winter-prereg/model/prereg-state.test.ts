/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  fallbackWinterPreregStatus,
  selectWinterPreregView,
  winterBannerCta,
  winterBackTo,
  winterHistoryPath,
  winterLoginPath,
  winterPreregPath,
  winterPreregPhase,
  winterProductLabel,
  winterSignupPath,
} from './prereg-state';

const closesAt = '2027-01-04T00:00:00+09:00';

test('열림은 서버 값을 따르고, 닫혀 있으면 마감 시각으로 오픈 전과 마감 뒤를 나눈다', () => {
  // 기기 시간이 오픈 뒤여도 서버가 닫혔다고 하면 신청을 열지 않는다.
  assert.equal(winterPreregPhase({ open: false, closesAt }, new Date('2026-12-28T05:00:00+09:00')), 'before');
  assert.equal(winterPreregPhase({ open: true, closesAt }, new Date('2026-12-27T05:00:00+09:00')), 'open');
  assert.equal(winterPreregPhase({ open: false, closesAt }, new Date('2027-01-04T00:00:00+09:00')), 'closed');
  assert.equal(winterPreregPhase({ open: false, closesAt: 'bad' }, new Date('2027-02-01T00:00:00+09:00')), 'before');
});

test('상태 API를 못 읽으면 12/28 00:00 KST부터 1/11까지 열린 것으로 본다', () => {
  assert.equal(fallbackWinterPreregStatus(new Date('2026-12-27T23:59:59+09:00')).open, false);
  assert.equal(fallbackWinterPreregStatus(new Date('2026-12-28T00:00:00+09:00')).open, true);
  assert.equal(fallbackWinterPreregStatus(new Date('2027-01-04T00:00:00+09:00')).open, true);
  assert.equal(fallbackWinterPreregStatus(new Date('2027-01-11T23:59:59+09:00')).open, true);
  assert.equal(fallbackWinterPreregStatus(new Date('2027-01-12T00:00:00+09:00')).open, false);
});

test('화면 상태 고르기', () => {
  const base = { guestVerificationAvailable: true, parent: true } as const;
  assert.equal(selectWinterPreregView({ ...base, auth: 'loading', phase: 'open', applied: null }), 'loading');
  assert.equal(selectWinterPreregView({ ...base, auth: 'anonymous', phase: null, applied: false }), 'loading');
  // 회원은 /me를 받을 때까지 기다린다.
  assert.equal(selectWinterPreregView({ ...base, auth: 'authenticated', phase: 'open', applied: null }), 'loading');
  assert.equal(selectWinterPreregView({ ...base, auth: 'authenticated', phase: 'open', applied: false }), 'member-form');
  assert.equal(selectWinterPreregView({ ...base, auth: 'authenticated', phase: 'open', applied: true }), 'applied');
  // 이미 신청했으면 마감 뒤에도 신청 내역을 본다.
  assert.equal(selectWinterPreregView({ ...base, auth: 'authenticated', phase: 'closed', applied: true }), 'applied');
  assert.equal(selectWinterPreregView({ ...base, auth: 'authenticated', phase: 'before', applied: false }), 'before');
  assert.equal(selectWinterPreregView({ ...base, auth: 'anonymous', phase: 'before', applied: false }), 'before');
  assert.equal(selectWinterPreregView({ ...base, auth: 'anonymous', phase: 'closed', applied: false }), 'closed');
  assert.equal(selectWinterPreregView({ ...base, auth: 'anonymous', phase: 'open', applied: false }), 'guest-form');
  assert.equal(
    selectWinterPreregView({ guestVerificationAvailable: false, parent: false, auth: 'anonymous', phase: 'open', applied: false }),
    'guest-login-only',
  );
});

test('보호자가 아닌 회원은 열린 기간에 폼 대신 안내를 보고, /me를 기다리지 않는다', () => {
  const teacher = { guestVerificationAvailable: true, parent: false, auth: 'authenticated' } as const;
  assert.equal(selectWinterPreregView({ ...teacher, phase: 'open', applied: null }), 'not-parent');
  assert.equal(selectWinterPreregView({ ...teacher, phase: 'open', applied: false }), 'not-parent');
  assert.equal(selectWinterPreregView({ ...teacher, phase: 'before', applied: null }), 'before');
  assert.equal(selectWinterPreregView({ ...teacher, phase: 'closed', applied: null }), 'closed');
  assert.equal(selectWinterPreregView({ ...teacher, phase: null, applied: null }), 'loading');
  // 비회원은 parent 값을 보지 않는다.
  assert.equal(selectWinterPreregView({ ...teacher, auth: 'anonymous', phase: 'open', applied: false }), 'guest-form');
});

test('로그인·가입 주소는 사전신청 페이지로 돌아오고 from과 utm을 지킨다', () => {
  assert.equal(winterPreregPath('?from=landing&utm_source=insta&x=1'), '/winter?from=landing&utm_source=insta');
  assert.equal(winterPreregPath(''), '/winter');
  // 구매 카드에서 로그인하러 가면 구매 카드로 돌아온다. 사전 신청 단계(step=apply)는 이어 붙이지 않는다.
  assert.equal(winterPreregPath('?step=buy&from=email'), '/winter?from=email&step=buy');
  assert.equal(winterPreregPath('?step=apply'), '/winter');
  assert.equal(winterLoginPath('?step=buy'), '/?flow=sign-in&next=%2Fwinter%3Fstep%3Dbuy');
  assert.equal(winterLoginPath('?from=email'), '/?flow=sign-in&next=%2Fwinter%3Ffrom%3Demail');
  assert.equal(winterLoginPath(''), '/?flow=sign-in&next=%2Fwinter');
  assert.equal(
    winterSignupPath('?from=landing&utm_source=insta'),
    '/signup?role=parent&next=%2Fwinter%3Ffrom%3Dlanding%26utm_source%3Dinsta&utm_source=insta',
  );
});

test('배너 버튼은 오픈 전 예고, 열리면 상세로, 신청했으면 돌아갈 자리를 단 신청 내역으로', () => {
  assert.deepEqual(winterBannerCta('before', false, 'home_banner'), { kind: 'teaser' });
  assert.deepEqual(winterBannerCta('open', false, 'home_banner'), { kind: 'apply', label: '4주 일정과 사전 신청 혜택 보기', path: '/winter?from=home_banner' });
  assert.deepEqual(winterBannerCta('open', false, 'report'), { kind: 'apply', label: '4주 프로그램과 할인 혜택 보기', path: '/winter?from=report' });
  assert.deepEqual(winterBannerCta('open', true, 'home_banner'), { kind: 'applied', label: '내 신청 내역 확인하기', path: '/winter?view=me&back=home' });
  assert.deepEqual(winterBannerCta('open', true, 'report'), { kind: 'applied', label: '내 신청 내역 확인하기', path: '/winter?view=me&back=report' });
  assert.deepEqual(winterBannerCta('closed', false, 'report'), { kind: 'closed', label: '겨울 모험대 안내 보기', path: '/winter?from=report' });
});

test('희망 상품 이름', () => {
  assert.equal(winterProductLabel('BASIC'), '기본형');
  assert.equal(winterProductLabel('PREMIUM'), '프리미엄');
  assert.equal(winterProductLabel('UNDECIDED'), '아직 고민 중');
  assert.equal(winterProductLabel(null), '고르지 않음');
});

test('신청 내역 주소와 돌아갈 자리', () => {
  assert.equal(winterHistoryPath('report'), '/winter?view=me&back=report');
  assert.equal(winterHistoryPath(null), '/winter?view=me');
  assert.equal(winterBackTo('?view=me&back=home'), 'home');
  assert.equal(winterBackTo('?back=evil'), null);
});
