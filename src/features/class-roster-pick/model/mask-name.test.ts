import assert from 'node:assert/strict';
import test from 'node:test';

import { maskName } from './mask-name';

test('가운데 글자를 가린다', () => {
  assert.equal(maskName('김서연'), '김*연');
  assert.equal(maskName('남궁민수'), '남**수');
});

test('두 글자는 뒤 글자를, 한 글자는 그대로 둔다', () => {
  assert.equal(maskName('이준'), '이*');
  assert.equal(maskName('솔'), '솔');
  assert.equal(maskName(''), '');
});

test('공백은 세지 않는다', () => {
  assert.equal(maskName('김 서 연'), '김*연');
});
