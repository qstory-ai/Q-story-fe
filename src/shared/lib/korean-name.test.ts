import assert from 'node:assert/strict';
import test from 'node:test';

import { childGivenName, childNickname } from './korean-name';
import { withParticle } from './korean-particle';

test('한글 세 글자 이름은 성을 빼고 부른다', () => {
  assert.equal(childGivenName('김민서'), '민서');
  assert.equal(childGivenName(' 박지훈 '), '지훈');
  assert.equal(withParticle(childGivenName('김민준'), '이/가'), '민준이');
});

test('두 글자 · 네 글자 · 한글이 아닌 이름과 빈 이름은 그대로 둔다', () => {
  assert.equal(childGivenName('서아'), '서아');
  assert.equal(childGivenName('남궁민수'), '남궁민수');
  assert.equal(childGivenName('Mia'), 'Mia');
  assert.equal(childGivenName('김 민서'), '김 민서');
  assert.equal(childGivenName(null), '');
});

test('보호자 화면 애칭은 성을 빼고 받침이 있으면 이를 붙인다', () => {
  assert.equal(childNickname('이아름'), '아름이');
  assert.equal(withParticle(childNickname('이아름'), '이/가'), '아름이가');
  assert.equal(childNickname('김서아'), '서아');
  assert.equal(childNickname('하늘'), '하늘이');
  assert.equal(childNickname('Mia'), 'Mia');
  assert.equal(childNickname(''), '');
});
