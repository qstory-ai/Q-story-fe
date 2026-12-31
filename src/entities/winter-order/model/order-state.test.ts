import assert from 'node:assert/strict';
import test from 'node:test';

import type { WinterOrderMine, WinterOrderQuote, WinterOrderStatus } from '../api/winter-order-api';
import {
  shouldPollWinterOrder,
  formatWinterAccessEnd,
  formatWinterDate,
  formatWinterDateTime,
  formatWinterDay,
  formatWinterDotDate,
  formatWon,
  selectWinterOrderView,
  winterDaysLeft,
  winterProductName,
  winterProductPrices,
  winterSaleOpen,
} from './order-state';

const quote = (open: boolean): WinterOrderQuote => ({
  open,
  opensAt: '2026-12-28T00:00+09:00',
  closesAt: '2027-01-12T00:00+09:00',
  product: 'BASIC',
  listPrice: 24900,
  discount: 5000,
  amount: 19900,
  preregApplied: true,
  accountEmail: 'parent@example.com',
  cohort: 'REGULAR',
  accessStartsOn: '2027-01-05',
  accessEndsOn: '2027-02-01',
  depositHours: 24,
});

const mine = (status: WinterOrderStatus | null): WinterOrderMine => ({
  order: status
    ? {
        id: 'o1',
        orderNo: 'W0101',
        status,
        product: 'BASIC',
        listPrice: 24900,
        discount: 5000,
        amount: 19900,
        cohort: 'REGULAR',
        accessStartsOn: '2027-01-05',
        accessEndsOn: '2027-02-01',
        accountEmail: 'parent@example.com',
        depositDeadlineAt: '2027-01-06T12:00+09:00',
        createdAt: '2027-01-05T12:00+09:00',
        paidAt: null,
        refundRequestedAt: null,
      }
    : null,
  bank: null,
  passOpen: status === 'PAID',
  schedule: null,
});
const none: WinterOrderMine = { order: null, bank: null, passOpen: false, schedule: null };

test('판매 열림은 quote가 있으면 서버 값을, 없으면 1/4~1/11 기기 시각을 따른다', () => {
  assert.equal(winterSaleOpen(quote(true), new Date('2026-12-30T00:00:00+09:00')), true);
  assert.equal(winterSaleOpen(null, new Date('2027-01-03T23:59:00+09:00')), false);
  assert.equal(winterSaleOpen(null, new Date('2027-01-04T00:00:00+09:00')), true);
  assert.equal(winterSaleOpen(null, new Date('2027-01-11T23:59:00+09:00')), true);
  assert.equal(winterSaleOpen(null, new Date('2027-01-12T00:00:00+09:00')), false);
});

test('비회원은 로그인, 다른 역할은 안내, 보호자는 주문 상태대로 화면을 고른다', () => {
  assert.equal(selectWinterOrderView({ auth: 'anonymous', parent: false, mine: null, quote: null, now: new Date('2027-01-11T23:59:00+09:00') }), 'login');
  assert.equal(selectWinterOrderView({ auth: 'anonymous', parent: false, mine: null, quote: null, now: new Date('2027-01-12T00:00:00+09:00') }), 'closed-login');
  assert.equal(selectWinterOrderView({ auth: 'authenticated', parent: false, mine: null, quote: null }), 'not-parent');
  assert.equal(selectWinterOrderView({ auth: 'authenticated', parent: true, mine: null, quote: quote(true) }), 'loading');
  assert.equal(selectWinterOrderView({ auth: 'authenticated', parent: true, mine: none, quote: quote(true) }), 'form');
  assert.equal(selectWinterOrderView({ auth: 'authenticated', parent: true, mine: mine('EXPIRED'), quote: quote(true) }), 'form');
  assert.equal(selectWinterOrderView({ auth: 'authenticated', parent: true, mine: mine('PENDING'), quote: quote(true) }), 'waiting');
  assert.equal(selectWinterOrderView({ auth: 'authenticated', parent: true, mine: mine('CHECKING'), quote: quote(false) }), 'waiting');
  assert.equal(selectWinterOrderView({ auth: 'authenticated', parent: true, mine: mine('PAID'), quote: quote(false) }), 'paid');
  assert.equal(selectWinterOrderView({ auth: 'authenticated', parent: true, mine: mine('REFUND_REQUESTED'), quote: quote(false) }), 'refund');
});

test('주문 기간 밖이면 마감 시각 전후로 오픈 전과 마감을 나눈다', () => {
  const before = new Date('2027-01-02T00:00:00+09:00');
  const after = new Date('2027-01-12T00:00:01+09:00');
  assert.equal(selectWinterOrderView({ auth: 'authenticated', parent: true, mine: none, quote: quote(false), now: before }), 'before');
  assert.equal(selectWinterOrderView({ auth: 'authenticated', parent: true, mine: mine('CANCELED'), quote: quote(false), now: after }), 'closed');
});

test('오픈 안내 D-day는 한국 날짜로 센다', () => {
  const opensAt = '2027-01-04T00:00:00+09:00';
  const closesAt = '2027-01-12T00:00:00+09:00';
  assert.equal(winterDaysLeft(opensAt, 'open', new Date('2026-12-28T00:00:00+09:00')), 7);
  assert.equal(winterDaysLeft(opensAt, 'open', new Date('2026-12-28T23:59:00+09:00')), 7);
  assert.equal(winterDaysLeft(opensAt, 'open', new Date('2027-01-03T09:00:00+09:00')), 1);
  assert.equal(winterDaysLeft(opensAt, 'open', new Date('2027-01-04T00:00:00+09:00')), 0);
  assert.equal(winterDaysLeft(closesAt, 'close', new Date('2027-01-04T10:00:00+09:00')), 7);
  assert.equal(winterDaysLeft(closesAt, 'close', new Date('2027-01-11T23:59:00+09:00')), 0);
  assert.equal(winterDaysLeft('bad', 'open'), null);
  assert.equal(formatWinterDay(opensAt), '1월 4일');
  assert.equal(formatWinterDay(closesAt, 'close'), '1월 11일');
  assert.equal(formatWinterDotDate('2027-01-04'), '2027. 1. 4');
});

test('금액과 날짜를 한국어로 적는다', () => {
  assert.equal(formatWon(19900), '19,900원');
  assert.equal(formatWinterDate('2027-01-05'), '1월 5일(화)');
  assert.equal(formatWinterDate('bad'), 'bad');
  assert.equal(formatWinterDateTime('2027-01-06T15:05:00+09:00'), '1월 6일(수) 오후 3:05');
  assert.equal(formatWinterDateTime('2027-01-05T15:00:00Z'), '1월 6일(수) 오전 12:00');
});

test('winterProductPrices falls back to the basic top-level price for an older server', () => {
  assert.deepEqual(winterProductPrices(quote(true)), [{ product: 'BASIC', listPrice: 24900, discount: 5000, amount: 19900 }]);
  const both = winterProductPrices({
    ...quote(true),
    products: [
      { product: 'BASIC', listPrice: 24900, discount: 5000, amount: 19900 },
      { product: 'PREMIUM', listPrice: 59900, discount: 10000, amount: 49900 },
    ],
  });
  assert.equal(both.length, 2);
  assert.equal(both[1].amount, 49900);
  assert.equal(winterProductName('PREMIUM'), '프리미엄');
  assert.equal(winterProductName('BASIC'), '기본형');
  assert.equal(winterProductName('OTHER'), 'OTHER');
});

test('이용권 마지막 날은 열린 날부터 한 달 뒤 전날이다(서버 WinterAdventure.lastDay)', () => {
  assert.equal(formatWinterAccessEnd('2027-01-03T15:00:00Z', 'open'), '2월 3일');
  // 판매 마감 1/12 0시는 1/11로 읽어 2/10까지다.
  assert.equal(formatWinterAccessEnd('2027-01-11T15:00:00Z', 'close'), '2월 10일');
  // 다음 달에 같은 날이 없으면 그달 마지막 날에서 하루 뺀다.
  assert.equal(formatWinterAccessEnd('2027-01-30T15:00:00Z', 'open'), '2월 27일');
  assert.equal(formatWinterAccessEnd('2027-12-03T15:00:00Z', 'open'), '1월 3일');
  assert.equal(formatWinterAccessEnd(null, 'open'), '');
});

test('입금 대기와 확인 중 주문만 다시 읽는다', () => {
  assert.equal(shouldPollWinterOrder('PENDING'), true);
  assert.equal(shouldPollWinterOrder('CHECKING'), true);
  for (const status of ['PAID', 'CANCELED', 'EXPIRED', 'REFUND_REQUESTED', 'REFUNDED'] as const) {
    assert.equal(shouldPollWinterOrder(status), false);
  }
  assert.equal(shouldPollWinterOrder(null), false);
  assert.equal(shouldPollWinterOrder(undefined), false);
});
