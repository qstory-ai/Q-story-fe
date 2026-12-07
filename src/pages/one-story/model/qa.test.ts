import assert from 'node:assert/strict';
import test from 'node:test';

import { qaReaderEntry, qaReaderStep } from './qa';

const scenes = [
  { id: 's1', questionSlots: [] },
  { id: 's2', questionSlots: ['q1'] },
  { id: 's3', questionSlots: ['q2'] },
  { id: 's4', questionSlots: [] },
];

test('QA 단계마다 플레이어 시작 지점이 정해진다', () => {
  assert.deepEqual(qaReaderEntry(scenes, 'start'), {});
  assert.deepEqual(qaReaderEntry(scenes, 'play'), { entry: 'start' });
  assert.deepEqual(qaReaderEntry(scenes, 'question'), { entry: 'start', startSceneId: 's2' });
  assert.deepEqual(qaReaderEntry(scenes, 'last'), { entry: 'start', startSceneId: 's4' });
});

test('첫 장면에 질문이 있으면 질문 단계도 처음부터 읽는다', () => {
  assert.deepEqual(qaReaderEntry([{ id: 's1', questionSlots: ['q'] }, { id: 's2', questionSlots: [] }], 'question'), { entry: 'start' });
});

test('플레이어 상태를 QA 단계로 옮긴다', () => {
  assert.equal(qaReaderStep(scenes, 'idle', null), 'start');
  assert.equal(qaReaderStep(scenes, 'playing-fixed', 's1'), 'play');
  assert.equal(qaReaderStep(scenes, 'awaiting-question', 's2'), 'question');
  assert.equal(qaReaderStep(scenes, 'playing-fixed', 's3'), null);
  assert.equal(qaReaderStep(scenes, 'playing-fixed', 's4'), 'last');
  assert.equal(qaReaderStep(scenes, 'complete', null), null);
});
