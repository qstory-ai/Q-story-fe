import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { WinterSchedule } from '../api/winter-order-api';
import { daysUntilStart, winterPassRange, winterPassRecord, winterPassSummary } from './winter-pass';

const order = { product: 'BASIC', accessStartsOn: '2027-01-04', accessEndsOn: '2027-01-31' };

test('이용 중이면 며칠째인지와 남은 날을 센다(시안 MY-19: 28일 중 4일째, 24일 남음)', () => {
  const summary = winterPassSummary(order, '2027-01-07');
  assert.equal(summary.state, 'active');
  assert.equal(summary.productLabel, '4주 기본형');
  assert.equal(summary.rangeLabel, '2027. 1. 4 – 1. 31');
  assert.equal(summary.untilLabel, '1월 31일까지');
  assert.equal(summary.totalDays, 28);
  assert.equal(summary.dayIndex, 4);
  assert.equal(summary.daysLeft, 24);
});

test('시작 전과 끝난 뒤를 가른다', () => {
  assert.equal(winterPassSummary(order, '2027-01-03').state, 'upcoming');
  assert.equal(winterPassSummary(order, '2027-01-03').dayIndex, 0);
  const ended = winterPassSummary(order, '2027-02-01');
  assert.equal(ended.state, 'ended');
  assert.equal(ended.dayIndex, 28);
  assert.equal(ended.progress, 1);
  assert.equal(winterPassSummary(order, '2027-01-31').state, 'active');
  assert.equal(daysUntilStart('2027-01-04', '2027-01-01'), 3);
});

test('해가 바뀌는 기간은 끝 날짜에도 해를 쓴다', () => {
  assert.equal(winterPassRange('2026-12-28', '2027-01-24'), '2026. 12. 28 – 2027. 1. 24');
  assert.equal(winterPassSummary({ ...order, product: 'PREMIUM' }, '2027-01-05').productLabel, '4주 프리미엄');
});

test('끝난 뒤 남긴 것을 센다', () => {
  const schedule: WinterSchedule = {
    startsOn: '2027-01-04',
    endsOn: '2027-01-31',
    today: '2027-01-17',
    day: 14,
    next: null,
    weeks: [1, 2, 3, 4].map((week) => ({
      week,
      storyId: null,
      steps: [{ step: 'READ', label: '', opensOn: `2027-01-${String(4 + (week - 1) * 7).padStart(2, '0')}`, open: true }],
    })),
  };
  const done = [
    { week: 1, step: 'READ' },
    { week: 1, step: 'TALK' },
    { week: 1, step: 'CREATE' },
    { week: 2, step: 'READ' },
  ] as const satisfies readonly { week: number; step: 'READ' | 'TALK' | 'CREATE' }[];
  assert.deepEqual(winterPassRecord(done, schedule), { books: 2, adventures: 4, works: 1, reports: 2 });
});
