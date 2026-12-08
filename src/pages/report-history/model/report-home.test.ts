/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { afterActivitiesFor, countWord, groupByStory, readingSummary, recordStatus, roundOf, visibleMonthCells } from './report-home';

const record = (id: string, storyId: string, completedAt: string, endStatus: string | null = 'COMPLETED', durationSeconds = 600) => ({
  id, storyId, completedAt, durationSeconds, endStatus,
});
const act = (storyId: string, activityType: string, createdAt: string) => ({ storyId, activityType, createdAt });

test('다 읽고 하루 안에 한 같은 이야기 독후 활동만 그 회차 것으로 본다', () => {
  const r = record('a', 'SLEEP', '2026-12-02T07:00:00Z');
  const activities = [
    act('SLEEP', 'ROBOT', '2026-12-02T07:05:00Z'),
    act('SLEEP', 'PRE_READING', '2026-12-02T06:55:00Z'),
    act('HG', 'REPORTER', '2026-12-02T07:05:00Z'),
    act('SLEEP', 'AUTHOR', '2026-12-04T07:05:00Z'),
  ];
  assert.deepEqual(afterActivitiesFor(r, activities).map((a) => a.activityType), ['ROBOT']);
  assert.equal(recordStatus(r, activities), 'activity');
  assert.equal(recordStatus(record('b', 'SLEEP', '2026-11-20T07:00:00Z'), activities), 'completed');
  assert.equal(recordStatus(record('c', 'SLEEP', '2026-12-02T07:00:00Z', 'EXITED'), activities), 'exited');
});

test('작품별 묶음은 최근 이야기 먼저, 회차는 오래된 것부터 1회차', () => {
  const records = [
    record('1', 'SLEEP', '2026-11-25T07:00:00Z'),
    record('2', 'HG', '2026-11-27T07:00:00Z'),
    record('3', 'SLEEP', '2026-12-02T07:00:00Z'),
  ];
  const groups = groupByStory(records);
  assert.deepEqual(groups.map((g) => g.storyId), ['SLEEP', 'HG']);
  assert.deepEqual(groups[0].records.map((r) => [r.record.id, r.round]), [['3', 2], ['1', 1]]);
  assert.equal(groups[0].lastReadAt, '2026-12-02T07:00:00Z');
  assert.equal(roundOf(records, records[0]), 1);
  assert.equal(roundOf(records, records[2]), 2);
});

test('요약 숫자 - 중도 종료는 본편 완료에서, 읽기 전 활동은 결과물에서 뺀다', () => {
  const summary = readingSummary(
    [record('1', 'SLEEP', '2026-11-25T07:00:00Z', 'COMPLETED', 1200), record('2', 'HG', '2026-11-27T07:00:00Z', 'EXITED', 300)],
    [act('SLEEP', 'ROBOT', '2026-11-25T07:05:00Z'), act('SLEEP', 'PRE_READING', '2026-11-25T06:00:00Z')],
  );
  assert.deepEqual(summary, { readCount: 2, completedCount: 1, resultCount: 1, totalMinutes: 25, firstAt: '2026-11-25T07:00:00Z', lastAt: '2026-11-27T07:00:00Z' });
  assert.equal(countWord(5), '다섯 번');
  assert.equal(countWord(12), '12번');
});

test('달력은 일요일 시작이고 다음 달만 있는 마지막 주는 자른다', () => {
  const december = visibleMonthCells(new Date(2026, 11, 1));
  assert.equal(december.length, 35);
  assert.equal(december[0].getDate(), 29);
  assert.equal(december[0].getDay(), 0);
  assert.equal(visibleMonthCells(new Date(2026, 4, 1)).length, 42);
});
