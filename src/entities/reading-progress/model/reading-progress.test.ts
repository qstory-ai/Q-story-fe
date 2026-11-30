// @ts-nocheck
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  chapterPosition,
  mergeReadingShelves,
  readingProgressFor,
  readingProgressReport,
  readingProgressReportKey,
  readingProgressSyncChildId,
  sanitizeReadingProgress,
} from './reading-progress';

const entry = (storyId, status, extra = {}) => ({
  storyId,
  sceneId: null,
  status,
  updatedAt: '2026-11-30T00:00:00Z',
  completedAt: null,
  ...extra,
});

test('서버 진행을 못 받으면 기기 기록만 쓴다', () => {
  const merged = mergeReadingShelves({ server: null, localInProgressStoryId: 'SL', localReadStoryIds: ['HG'] });
  assert.deepEqual([...merged.inProgressStoryIds], ['SL']);
  assert.deepEqual([...merged.readStoryIds], ['HG']);
});

test('서버와 기기 기록은 합집합이다', () => {
  const merged = mergeReadingShelves({
    server: [entry('AB', 'IN_PROGRESS'), entry('CD', 'COMPLETED', { completedAt: '2026-11-29T00:00:00Z' })],
    localInProgressStoryId: 'SL',
    localReadStoryIds: ['HG'],
  });
  assert.deepEqual([...merged.inProgressStoryIds].sort(), ['AB', 'SL']);
  assert.deepEqual([...merged.readStoryIds].sort(), ['CD', 'HG']);
});

test('다 읽은 뒤 다시 읽는 이야기는 두 탭에 모두 나온다', () => {
  const merged = mergeReadingShelves({
    server: [entry('HG', 'IN_PROGRESS', { sceneId: 's2', completedAt: '2026-11-01T00:00:00Z' })],
    localInProgressStoryId: null,
    localReadStoryIds: [],
  });
  assert.equal(merged.inProgressStoryIds.has('HG'), true);
  assert.equal(merged.readStoryIds.has('HG'), true);
});

test('응답이 목록이 아니거나 모양이 다르면 버린다', () => {
  assert.deepEqual(sanitizeReadingProgress({ ok: false }), []);
  assert.deepEqual(
    sanitizeReadingProgress([null, { storyId: 'HG', status: '모름' }, entry('SL', 'IN_PROGRESS')]).map((e) => e.storyId),
    ['SL'],
  );
});

test('장 위치는 서버 진행이 있으면 그걸 먼저 쓴다', () => {
  assert.equal(chapterPosition(null, 's3'), 's3');
  assert.equal(chapterPosition(null, null), null);
  assert.equal(chapterPosition(entry('HG', 'IN_PROGRESS', { sceneId: 's5' }), 's3'), 's5');
  assert.equal(chapterPosition(entry('HG', 'COMPLETED', { sceneId: 's9' }), 's3'), 'complete');
  // 서버가 장면을 모르면 기기 기록으로 채운다.
  assert.equal(chapterPosition(entry('HG', 'IN_PROGRESS'), 's3'), 's3');
});

test('이야기 id로 서버 진행을 찾는다', () => {
  const list = [entry('HG', 'IN_PROGRESS'), entry('SL', 'COMPLETED')];
  assert.equal(readingProgressFor(list, 'SL').status, 'COMPLETED');
  assert.equal(readingProgressFor(list, 'AB'), null);
  assert.equal(readingProgressFor(null, 'HG'), null);
});

test('플레이어 상태를 보낼 진행으로 바꾼다', () => {
  assert.equal(readingProgressReport({ status: 'idle' }), null);
  assert.deepEqual(readingProgressReport({ status: 'playing-fixed', sceneId: 's1' }), { status: 'IN_PROGRESS', sceneId: 's1' });
  assert.deepEqual(readingProgressReport({ status: 'awaiting-question', sceneId: 's2', anchorId: 'q1' }), {
    status: 'IN_PROGRESS',
    sceneId: 's2',
  });
  assert.deepEqual(readingProgressReport({ status: 'complete', completedSceneId: 's9' }), { status: 'COMPLETED', sceneId: 's9' });
});

test('같은 장면 안에서는 키가 같고 장면이나 상태가 바뀌면 달라진다', () => {
  const a = readingProgressReportKey('c1', 'HG', readingProgressReport({ status: 'playing-fixed', sceneId: 's1' }));
  const b = readingProgressReportKey('c1', 'HG', readingProgressReport({ status: 'awaiting-question', sceneId: 's1' }));
  const c = readingProgressReportKey('c1', 'HG', readingProgressReport({ status: 'playing-fixed', sceneId: 's2' }));
  const d = readingProgressReportKey('c1', 'HG', readingProgressReport({ status: 'complete', completedSceneId: 's2' }));
  assert.equal(a, b);
  assert.notEqual(a, c);
  assert.notEqual(c, d);
});

test('보호자가 고른 아이로 집에서 읽을 때만 서버에 남긴다', () => {
  assert.equal(readingProgressSyncChildId({ role: 'PARENT', childId: 'c1' }), 'c1');
  assert.equal(readingProgressSyncChildId({ role: 'PARENT', childId: null }), null);
  assert.equal(readingProgressSyncChildId({ role: 'TUTOR', childId: 'c1' }), null);
  assert.equal(readingProgressSyncChildId({ role: 'PARENT', childId: 'c1', lessonId: 'l1' }), null);
  assert.equal(readingProgressSyncChildId({ role: 'PARENT', childId: 'c1', tutorStudentId: 't1' }), null);
  assert.equal(readingProgressSyncChildId({ role: 'PARENT', childId: 'c1', kiosk: true }), null);
  assert.equal(readingProgressSyncChildId({ role: 'PARENT', childId: 'c1', demo: true }), null);
});
