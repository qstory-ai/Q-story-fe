/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ReadingActivity } from './reading-activities';
import { askedCount, choiceLine, formatClock, formatMinutes, formatMonthDayWeek, objectParticle, reportChips, reportMetrics } from './report-document';

const activity = (activityType: ReadingActivity['activityType']): ReadingActivity => ({
  id: activityType,
  activityType,
  label: activityType,
  createdAt: '2026-12-02T07:00:00Z',
  title: '로봇',
  body: '',
  pairsTitle: '',
  pairs: [],
  answeredBy: '',
  notes: [],
});

test('받침에 따라 을/를을 고른다', () => {
  assert.equal(objectParticle('바다 그림'), '을');
  assert.equal(objectParticle('불 켜 주기'), '를');
  assert.equal(objectParticle('robot'), '를');
});

test('말 없이 고른 것은 따옴표로 묶고 마지막 말에 조사를 붙인다', () => {
  assert.equal(choiceLine(['바다 그림']), "'바다 그림'을 골랐어요");
  assert.equal(choiceLine(['불 켜 주기', '옆에 있어 주기']), "'불 켜 주기', '옆에 있어 주기'를 골랐어요");
});

test('질문 수는 분석 질문이 있으면 그것, 없으면 저장된 질문 기록 수', () => {
  assert.equal(askedCount(null, 3), 3);
  assert.equal(askedCount({ status: 'PENDING' } as never, 2), 2);
  assert.equal(
    askedCount({ status: 'READY', questions: [{ kind: 'QUESTION' }, { kind: 'ANSWER' }, { kind: 'QUESTION' }] } as never, 9),
    2,
  );
});

test('01 숫자 - 중도 종료와 읽기 전 활동은 따로 센다', () => {
  const metrics = reportMetrics({ endStatus: 'EXITED', askedQuestions: 2, activities: [activity('PRE_READING'), activity('ROBOT')], durationSeconds: 1080 });
  assert.deepEqual(metrics, { storyValue: '중도', askedValue: '2개', activityValue: '1개', timeValue: '18분' });
  assert.equal(reportMetrics({ endStatus: 'COMPLETED', askedQuestions: 0, activities: [], durationSeconds: null }).timeValue, '-');
  assert.deepEqual(reportChips('COMPLETED', [activity('ROBOT')]), ['본편 완료', '독후 활동 완료']);
  assert.deepEqual(reportChips('EXITED', [activity('PRE_READING')]), ['중도 종료']);
});

test('날짜와 시간 표기', () => {
  const at = new Date(2026, 11, 2, 16, 12).toISOString();
  assert.equal(formatMonthDayWeek(at), '12월 2일 (수)');
  assert.equal(formatClock(at), '오후 4:12');
  assert.equal(formatClock(new Date(2026, 11, 2, 0, 5).toISOString()), '오전 12:05');
  assert.equal(formatMinutes(1080), '18분');
  assert.equal(formatMinutes(null), '');
});
