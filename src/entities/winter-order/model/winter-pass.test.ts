import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { WinterSchedule } from '../api/winter-order-api';
import { daysUntilStart, winterPassRange, winterPassRecord, winterPassSummary } from './winter-pass';

const order = { product: 'BASIC', accessStartsOn: '2027-01-04', accessEndsOn: '2027-02-03' };

test('이용 중이면 며칠째인지와 남은 날을 센다(1월 4일 개통, 1월 7일: 2월 3일까지 · 27일 남음)', () => {
  const summary = winterPassSummary(order, '2027-01-07');
  assert.equal(summary.state, 'active');
  assert.equal(summary.productLabel, '4주 기본형');
  assert.equal(summary.rangeLabel, '2027. 1. 4 – 2. 3');
  assert.equal(summary.untilLabel, '2월 3일까지');
  assert.equal(summary.totalDays, 31);
  assert.equal(summary.dayIndex, 4);
  assert.equal(summary.daysLeft, 27);
  assert.equal(summary.leftLabel, '27일 남음');
});

test('남은 날은 오늘을 빼고 마지막 이용일까지 센다. 마지막 날은 오늘까지, 다음 날부터 이용 종료', () => {
  assert.equal(winterPassSummary(order, '2027-02-01').leftLabel, '2일 남음');
  const last = winterPassSummary(order, '2027-02-03');
  assert.equal(last.state, 'active');
  assert.equal(last.leftLabel, '오늘까지 이용 가능');
  assert.equal(winterPassSummary(order, '2027-02-04').state, 'ended');
});

test('시작 전과 끝난 뒤를 가른다', () => {
  assert.equal(winterPassSummary(order, '2027-01-03').state, 'upcoming');
  assert.equal(winterPassSummary(order, '2027-01-03').dayIndex, 0);
  const ended = winterPassSummary(order, '2027-02-04');
  assert.equal(ended.state, 'ended');
  assert.equal(ended.dayIndex, 31);
  assert.equal(ended.progress, 1);
  assert.equal(winterPassSummary(order, '2027-02-03').state, 'active');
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
