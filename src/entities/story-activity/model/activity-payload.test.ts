// @ts-nocheck
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { activityCardPayload, STORY_ACTIVITY_PAYLOAD_MAX_BYTES, fitsStoryActivityPayload, storyActivityPayloadBytes } from './activity-payload';

test('크기는 직렬화한 UTF-8 바이트로 센다', () => {
  assert.equal(storyActivityPayloadBytes({ a: 'b' }), 9);
  // 한글 한 글자는 3바이트다.
  assert.equal(storyActivityPayloadBytes({ a: '가' }), 11);
});

test('16KB 이하만 보낸다', () => {
  assert.equal(fitsStoryActivityPayload({ lines: ['짧은 말'] }), true);
  const filler = 'a'.repeat(STORY_ACTIVITY_PAYLOAD_MAX_BYTES - 8);
  assert.equal(fitsStoryActivityPayload({ a: filler }), true);
  assert.equal(fitsStoryActivityPayload({ a: `${filler}a` }), false);
  assert.equal(fitsStoryActivityPayload({ a: '가'.repeat(6000) }), false);
});

test('직렬화할 수 없는 값은 보내지 않는다', () => {
  const loop = {};
  loop.self = loop;
  assert.equal(fitsStoryActivityPayload(loop), false);
  assert.equal(fitsStoryActivityPayload(undefined), false);
});


test('long workshop notes retain the result and latest correction within the card budget', () => {
  const notes = Array.from({ length: 40 }, (_, i) => ({ child: `${i}: ${'가'.repeat(240)}`, buddy: '나'.repeat(160) }));
  const payload = { notes, work: { title: '작품', body: '다'.repeat(1800) } };
  const card = activityCardPayload(payload);
  assert.equal(fitsStoryActivityPayload(card), true);
  assert.equal(card.work, payload.work);
  assert.equal(card.notes.at(-1), notes.at(-1));
  assert.equal(notes.length, 40);
  assert.equal(card.conversationExcerpt, true);
});

test('long robot notes preserve every topic and its latest change when saving', () => {
  const payload = { answers: Array.from({ length: 3 }, (_, i) => ({ question: `질문 ${i}`, answer: `${'가'.repeat(8000)} 마지막 ${i}` })), work: { body: '나'.repeat(1800) } };
  const card = activityCardPayload(payload);
  assert.equal(fitsStoryActivityPayload(card), true);
  assert.equal(card.answers.length, 3);
  card.answers.forEach((row, i) => assert.ok(row.answer.endsWith(`마지막 ${i}`)));
  assert.equal(payload.answers[0].answer.length > 8000, true);
});
