// @ts-nocheck
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { afterReadingKinds, hasPreReading, orderedChapters } from './story-activities';

test('activities가 없으면 예전처럼 전부 열려 있다', () => {
  assert.equal(hasPreReading({}), true);
  assert.equal(hasPreReading(null), true);
  assert.equal(afterReadingKinds({}), null);
  assert.equal(afterReadingKinds(undefined), null);
});

test('preReading이 false일 때만 독서 전 활동을 건너뛴다', () => {
  assert.equal(hasPreReading({ activities: { preReading: false, afterReading: [] } }), false);
  assert.equal(hasPreReading({ activities: { preReading: true, afterReading: [] } }), true);
});

test('독서 후 활동은 목록에 있는 것만 정해진 순서로 돌려준다', () => {
  assert.deepEqual(afterReadingKinds({ activities: { preReading: true, afterReading: ['robot', 'reporter', '모르는-활동'] } }), [
    'reporter',
    'robot',
  ]);
  assert.deepEqual(afterReadingKinds({ activities: { preReading: true, afterReading: [] } }), []);
});

test('장 목록은 번호 순으로 고르고 모양이 다른 항목은 버린다', () => {
  const chapters = [
    { sceneId: 'b', number: 2, title: '둘' },
    { sceneId: 'a', number: 1, title: '하나' },
    { sceneId: 3, number: 3, title: '셋' },
  ];
  assert.deepEqual(
    orderedChapters(chapters).map((c) => c.sceneId),
    ['a', 'b'],
  );
  assert.deepEqual(orderedChapters({ failure: true }), []);
});
