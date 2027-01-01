import assert from 'node:assert/strict';
import { test } from 'node:test';

import { readUnsubscribeToken, unsubscribeDoneCopy } from './unsubscribe-copy';

test('t가 있으면 그대로 읽고, 없거나 너무 길면 null', () => {
  assert.equal(readUnsubscribeToken('?t=abc.def'), 'abc.def');
  assert.equal(readUnsubscribeToken('?t=%20abc%20'), 'abc');
  assert.equal(readUnsubscribeToken(''), null);
  assert.equal(readUnsubscribeToken('?t='), null);
  assert.equal(readUnsubscribeToken(`?t=${'a'.repeat(513)}`), null);
});

test('사전 신청 메일을 끄면 신청과 할인은 그대로라고 알린다', () => {
  const copy = unsubscribeDoneCopy('winter-prereg');
  assert.equal(copy.title, '구매 안내 메일을 껐어요');
  assert.match(copy.body, /사전 신청과 할인은 그대로예요/);
});

test('마케팅 수신 거부와 모르는 kind도 끈 것으로 안내한다', () => {
  assert.equal(unsubscribeDoneCopy('marketing').title, '마케팅 소식 받기를 껐어요');
  assert.equal(unsubscribeDoneCopy('other').title, '메일 받기를 껐어요');
});
