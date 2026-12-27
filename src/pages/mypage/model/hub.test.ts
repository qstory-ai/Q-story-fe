/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { childSwitchedMessage, childTileColumns, classCardMessage } from './hub';

test('아이를 바꾼 알림은 받침이 있으면 부르는 말 "이"를 붙인다', () => {
  assert.equal(childSwitchedMessage('민준'), '민준이로 바꿨어요');
  assert.equal(childSwitchedMessage('하늘'), '하늘이로 바꿨어요');
  assert.equal(childSwitchedMessage('판다판다'), '판다판다로 바꿨어요');
  assert.equal(childSwitchedMessage(' 서아 '), '서아로 바꿨어요');
});

test('한글로 끝나지 않는 이름은 (으)로로 둔다', () => {
  assert.equal(childSwitchedMessage('Mia'), 'Mia(으)로 바꿨어요');
  assert.equal(childSwitchedMessage('하윤2'), '하윤2(으)로 바꿨어요');
});

test('우리 아이 칸 수는 시안 폭에서 세 칸, 좁으면 줄어든다', () => {
  assert.equal(childTileColumns(1150), 3);
  assert.equal(childTileColumns(0), 3);
  assert.equal(childTileColumns(700), 2);
  assert.equal(childTileColumns(360), 1);
});

test('수업 연결 카드는 반이 없을 때 시안 문구를 쓴다', () => {
  assert.equal(classCardMessage(0), '아직 들어간 반이 없어요. 선생님께 받은 반 코드로 아이를 연결해 주세요.');
  assert.match(classCardMessage(2), /반 2개/);
});

test('반 목록을 못 받았으면 반이 없다고 단정하지 않는다', () => {
  assert.doesNotMatch(classCardMessage(null), /없어요/);
});
