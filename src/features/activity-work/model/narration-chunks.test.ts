import assert from 'node:assert/strict';
import test from 'node:test';

import { narrationChunks } from './use-activity-work';

test('공백만 남은 조각을 만들지 않는다', () => {
  const chunks = narrationChunks('두두 인터뷰. \n\n두두는 깃발을 만들었어요. \n밤새 일했대요!');
  assert.ok(chunks.length > 0);
  for (const chunk of chunks) assert.match(chunk, /\S/);
  assert.equal(chunks.join(' '), '두두 인터뷰. 두두는 깃발을 만들었어요. 밤새 일했대요!');
});

test('짧은 문장은 서버의 120자 제한 안에서 이어 붙이고 긴 문장은 자른다', () => {
  assert.deepEqual(narrationChunks('하나. 둘? 셋!'), ['하나. 둘? 셋!']);
  const long = narrationChunks('가'.repeat(500));
  assert.ok(long.every((chunk) => chunk.length <= 120));
  assert.equal(long.join(''), '가'.repeat(500));
});

test('120자 경계와 121~240자 글도 서버가 받는 크기로 나눈다', () => {
  for (const length of [119, 120, 121, 239, 240, 241]) {
    const text = '가'.repeat(length);
    const chunks = narrationChunks(text);
    assert.ok(chunks.every(chunk => chunk.length > 0 && chunk.length <= 120), `${length}자 글`);
    assert.equal(chunks.join(''), text);
  }
});

test('상자 배 신문 제목과 기사 전체를 빠짐없이 유효한 음성 요청으로 나눈다', () => {
  const title = '상자 배를 직접 만들어 신나고 뿌듯했던 단이의 모험 이야기';
  const body = '단이는 친구 두두와 다 함께 탈 상자 배를 만들며 금방이라도 모험을 떠날 수 있을 것 같아 정말 신나고 뿌듯했다고 전했다. 잘 시간이 되었을 때 단이는 소파섬으로 출발하기 위해 배에 달 멋진 깃발을 찾고 있었다고 한다. 깃발만 달면 드디어 출발할 수 있다는 생각에 가슴이 두근두근하고 진짜 좋았다고 말했다. 와 지린다.';
  const text = `${title}. ${body}`;
  const chunks = narrationChunks(text);
  assert.ok(chunks.length > 1);
  // NarrationContractValidator의 글자 수·제어 문자 조건과 같은 기준으로 확인한다.
  for (const chunk of chunks) {
    assert.ok(chunk.trim().length > 0 && chunk.length <= 120);
    assert.ok([...chunk].every(character => character.charCodeAt(0) >= 32 && character.charCodeAt(0) !== 127));
  }
  assert.equal(chunks.join(' '), text);
});

test('글자가 없는 조각과 빈 글은 버린다', () => {
  assert.deepEqual(narrationChunks(' . ! '), []);
  assert.deepEqual(narrationChunks('undefined. '), ['undefined.']);
});
