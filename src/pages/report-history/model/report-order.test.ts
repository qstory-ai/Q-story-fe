/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { neighborRecords, newestFirst, showComprehensiveTab } from './report-order';

const r = (id: string, completedAt: string) => ({ id, completedAt });

test('지난 리포트는 마친 시각 기준 최신순', () => {
  const sorted = newestFirst([
    r('old', '2026-09-01T00:00:00Z'),
    r('new', '2026-10-02T00:00:00Z'),
    r('mid', '2026-09-20T00:00:00Z'),
  ]);
  assert.deepEqual(sorted.map((x) => x.id), ['new', 'mid', 'old']);
});

test('리포트가 없으면 빈 목록', () => {
  assert.deepEqual(newestFirst([]), []);
});

test('종합 리포트는 두 편 이상일 때만', () => {
  assert.equal(showComprehensiveTab(0), false);
  assert.equal(showComprehensiveTab(1), false);
  assert.equal(showComprehensiveTab(2), true);
});

test('이전 기록은 더 오래된 것, 다음 기록은 더 최근 것', () => {
  const records = [r('a', '2026-11-29T00:00:00Z'), r('c', '2026-12-04T00:00:00Z'), r('b', '2026-12-02T00:00:00Z')];
  const { previous, next } = neighborRecords(records, 'b');
  assert.equal(previous?.id, 'a');
  assert.equal(next?.id, 'c');
  assert.deepEqual(neighborRecords(records, 'c').next, null);
  assert.deepEqual(neighborRecords(records, 'zz'), { previous: null, next: null });
});
