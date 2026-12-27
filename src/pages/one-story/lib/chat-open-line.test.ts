// @ts-nocheck -- Node 테스트 러너 타입은 번들에서 의도적으로 제외한다.
import assert from 'node:assert/strict';
import test from 'node:test';

import { lineWidth } from './balance-lines';
import { chatOpenLine, chatOpenLineSpoken } from './chat-open-line';

test('상시 대화 여는 말은 아이 이름을 불러 묻는다(QA 12-26)', () => {
  assert.equal(chatOpenLine('하윤'), '하윤아 혹시\n궁금한 게 있다면,\n나에게 물어봐 줘!');
  assert.equal(chatOpenLine('김서아'), '서아야 혹시\n궁금한 게 있다면,\n나에게 물어봐 줘!');
  assert.equal(chatOpenLineSpoken('하윤'), '하윤아 혹시 궁금한 게 있다면, 나에게 물어봐 줘!');
  // 이름이 없으면 「친구야」로 부른다.
  assert.equal(chatOpenLine(''), '친구야 혹시\n궁금한 게 있다면,\n나에게 물어봐 줘!');
});

test('여는 말 카드의 줄은 좁은 카드 한 줄(11자)을 넘지 않는다(QA 12-27)', () => {
  for (const name of ['하윤', '김서아', '알렉산더', '']) {
    for (const line of chatOpenLine(name).split('\n')) assert.ok(lineWidth(line) <= 11, `${name}: ${line}`);
  }
});
