// @ts-nocheck -- Node test runner.
import assert from 'node:assert/strict';
import test from 'node:test';
import { copyFiller, mergeCopy, parseActivityContent, storyVars } from './activity-copy';

const defaults = {
  title: '책 읽은 후 활동',
  lines: ['{buddy:을/를} 인터뷰하고', '신문을 만들어요'],
  questions: [{ topic: 'A', ask: '생김새?' }, { topic: 'B', ask: '하는 일?' }],
  nested: { cta: '시작' },
};

test('같은 키 같은 모양일 때만 서버 문구를 쓴다', () => {
  const merged = mergeCopy(defaults, {
    title: '독후 활동', lines: ['하나', '둘'], extra: '버림', nested: { cta: 1 },
    questions: [{ topic: 'A', ask: '어떻게 생겼어?' }, { topic: 'B', ask: '무슨 일 해?' }],
  });
  assert.equal(merged.title, '독후 활동');
  assert.deepEqual(merged.lines, ['하나', '둘']);
  assert.equal('extra' in merged, false);
  assert.equal(merged.nested.cta, '시작');
  assert.equal(merged.questions[1].ask, '무슨 일 해?');
});

test('빈 글 · 길이가 다른 배열 · 모양이 틀린 칸은 기본 문구로 둔다', () => {
  const merged = mergeCopy(defaults, { title: '  ', lines: ['하나'], questions: [{ topic: 'A', ask: 'x' }, 'oops'] });
  assert.equal(merged.title, defaults.title);
  assert.deepEqual(merged.lines, defaults.lines);
  assert.deepEqual(merged.questions, defaults.questions);
  assert.deepEqual(mergeCopy(defaults, null), defaults);
});

test('이야기 변수는 COMMON.vars에서 오고 없으면 어느 이야기에나 맞는 말이다', () => {
  assert.deepEqual(storyVars(null), { buddy: '로봇 친구', hero: '주인공' });
  const content = parseActivityContent({ COMMON: { vars: { buddy: '두두', hero: '단이' } }, ODD: { a: 1 }, PICK: 'x' });
  assert.deepEqual(Object.keys(content), ['COMMON']);
  const fill = copyFiller(content);
  assert.equal(fill(defaults.lines[0]), '두두를 인터뷰하고');
  assert.equal(fill('{hero}의 옆 {name:이/}도', { name: '아름' }), '단이의 옆 아름이도');
  assert.equal(copyFiller(null)('{buddy:을/를} 만나', {}), '로봇 친구를 만나');
});
