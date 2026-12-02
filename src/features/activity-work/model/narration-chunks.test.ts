import assert from 'node:assert/strict';
import test from 'node:test';

import { narrationChunks } from './use-activity-work';

test('공백만 남은 조각을 만들지 않는다', () => {
  const chunks = narrationChunks('두두 인터뷰. \n\n두두는 깃발을 만들었어요. \n밤새 일했대요!');
  assert.ok(chunks.length > 0);
  for (const chunk of chunks) assert.match(chunk, /\S/);
  assert.equal(chunks.join(' '), '두두 인터뷰. 두두는 깃발을 만들었어요. 밤새 일했대요!');
});

test('짧은 문장은 240자 안에서 이어 붙이고 긴 문장은 자른다', () => {
  assert.deepEqual(narrationChunks('하나. 둘? 셋!'), ['하나. 둘? 셋!']);
  const long = narrationChunks('가'.repeat(500));
  assert.ok(long.every((chunk) => chunk.length <= 240));
  assert.equal(long.join(''), '가'.repeat(500));
});

test('글자가 없는 조각과 빈 글은 버린다', () => {
  assert.deepEqual(narrationChunks(' . ! '), []);
  assert.deepEqual(narrationChunks('undefined. '), ['undefined.']);
});
