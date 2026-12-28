import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { AdventureDoneStep } from '@/entities/winter-order';

import { bookSpread, bookWeeks, pickBookWeek } from './adventure-book';

const at = '2027-01-04T01:00:00Z';
const done: AdventureDoneStep[] = [
  { week: 1, step: 'READ', storyId: 's1', completedAt: at, payload: { answer: '눈사람!' } },
  { week: 1, step: 'TALK', storyId: 's1', completedAt: at, payload: { answer: '너는 왜 트럭 안에만 있어?' } },
  { week: 1, step: 'CREATE', storyId: 's1', completedAt: at, payload: { title: '동글이의 수박 수영장', imageUrl: 'w.png', answer: '미끄럼틀!', reply: '나한테도 여름이 생겼네.' } },
  { week: 2, step: 'READ', storyId: 's2', completedAt: at, payload: null },
];

test('weeks with records and the chosen week', () => {
  assert.deepEqual(bookWeeks(done), [1, 2]);
  assert.equal(pickBookWeek(1, [1, 2]), 1);
  assert.equal(pickBookWeek(3, [1, 2]), 2);
  assert.equal(pickBookWeek(null, []), 1);
});

test('two pages for a finished week, an empty right page otherwise', () => {
  const one = bookSpread(done, 1);
  assert.equal(one.storyId, 's1');
  assert.equal(one.left?.quote, '너는 왜 트럭 안에만 있어?');
  assert.equal(one.right?.title, '동글이의 수박 수영장');
  assert.equal(one.reply, '나한테도 여름이 생겼네.');
  const two = bookSpread(done, 2);
  assert.equal(two.left?.quote, null);
  assert.equal(two.right, null);
  assert.equal(bookSpread(done, 3).left, null);
});
