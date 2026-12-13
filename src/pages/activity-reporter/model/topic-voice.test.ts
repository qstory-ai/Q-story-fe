import assert from 'node:assert/strict';
import test from 'node:test';

import { topicVoiceLine } from './topic-voice';

test('고른 주제 카드가 없으면 빈 줄이다', () => {
  assert.equal(topicVoiceLine(undefined, '헨젤 인터뷰'), '');
});

test('주제 카드는 태그, 제목, 설명을 카드 순서대로 읽는다', () => {
  assert.equal(
    topicVoiceLine({ title: '반짝이는 하얀 돌의 비밀', description: '밤에 주운 돌로 집을 찾아온\n이야기를 물어보아요.' }, '헨젤 인터뷰'),
    '헨젤 인터뷰. 반짝이는 하얀 돌의 비밀. 밤에 주운 돌로 집을 찾아온 이야기를 물어보아요.',
  );
});

test('주제 카드의 태그나 설명이 비어도 남은 것만 읽는다', () => {
  assert.equal(topicVoiceLine({ title: '그레텔의 이야기', description: '' }, ''), '그레텔의 이야기.');
});
