import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { AdventureDoneStep } from '@/entities/winter-order';

import { bookCall, bookSpread, bookWeeks, pickBookWeek } from './adventure-book';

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

test('1주차 왼쪽은 공통 원고에 이름만 바꾸고, 모험 1만 읽었으면 부탁 줄을 뺀다', () => {
  const one = bookSpread(done, 1, '김하람');
  assert.equal(one.storyTitle, '동글이에게 여름을 배달했어요');
  assert.equal(one.left?.title, '겨울을 배달하는 눈사람');
  assert.equal(one.left?.lines.length, 4);
  assert.equal(one.left?.lines[3], '“하람아, 이번에는 네가 나한테 여름을 배달해 줄 수 있어?”');
  assert.equal(bookSpread(done, 1, '윤지').left?.lines[3], '“윤지야, 이번에는 네가 나한테 여름을 배달해 줄 수 있어?”');
  const readOnly = bookSpread([done[0]], 1, '하람');
  assert.equal(readOnly.left?.lines.length, 3);
  assert.equal(readOnly.right, null);
  assert.equal(readOnly.reply, null);
  // 공통 원고가 없는 주는 예전처럼 아이 말을 싣는다.
  assert.deepEqual(bookSpread(done, 2, '하람').left?.lines, []);
  assert.equal(bookCall('Ann'), 'Ann');
});
