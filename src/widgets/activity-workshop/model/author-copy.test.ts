// @ts-nocheck -- Node test runner.
import assert from 'node:assert/strict';
import test from 'node:test';
import { authorCopy } from './author-copy';

test('동화 작가 문구는 기본 값 위에 DB 값을 얹고 이름을 채운다', () => {
  const base = authorCopy(null, { name: '민서' });
  assert.equal(base.owner, '민서 작가');
  assert.equal(base.notesTitle, '민서 작가의 생각 노트');
  assert.equal(base.intro('나 대신 좀 자 줘!'), '「나 대신 좀 자 줘!」 다음에는 어떤 일이 생길까? 네 생각으로 새 장면을 만들어 보자!');
  assert.equal(base.topic('이야기의 마지막', '다른 결말'), '이야기의 마지막 뒤 · 다른 결말');
  assert.equal(authorCopy(null, { isGroup: true }).owner, '우리 작가');
  assert.equal(authorCopy(null).owner, '꼬마 작가');

  const server = authorCopy({ COMMON: { vars: { buddy: '두두' } }, AUTHOR: { introText: '{buddy:과/와} 함께 「{title}」 뒷이야기를 만들어 볼까?', themes: ['하나'], title: '' } }, { name: '하준' });
  assert.equal(server.intro('책'), '두두와 함께 「책」 뒷이야기를 만들어 볼까?');
  // 칸 수가 다른 배열과 빈 글은 버리고 기본 값을 쓴다.
  assert.equal(server.themes.length, 4);
  assert.equal(server.title, '오늘은 내가 동화작가!');
});
