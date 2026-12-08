import assert from 'node:assert/strict';
import test from 'node:test';

import { guardianNotice } from './guardian-notice';

test('반 이름·코드·링크·담임 이름을 넣은 안내문을 만든다', () => {
  const text = guardianNotice({ className: '햇살반', joinCode: 'HS4827', link: 'https://example.test/join?code=HS4827', teacherName: '김하늘' });
  const lines = text.split('\n');
  assert.equal(lines[0], '[Q-Story] 햇살반 보호자님께');
  assert.equal(lines[2], '햇살반은 Q-Story로 함께 동화를 읽고 이야기를 나눠요.');
  assert.ok(text.includes('1. https://example.test/join?code=HS4827 에서 보호자로 가입하기'));
  assert.ok(text.includes('2. 반 코드 HS4827 입력하기'));
  assert.equal(lines.at(-1), '— 햇살반 담임 김하늘 드림');
});

test('담임 이름이 없으면 반 이름만 적는다', () => {
  assert.equal(guardianNotice({ className: '달님반', joinCode: 'A1', link: 'l' }).split('\n').at(-1), '— 달님반 담임 드림');
});
