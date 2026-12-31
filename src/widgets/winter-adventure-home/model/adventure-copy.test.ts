import assert from 'node:assert/strict';
import test from 'node:test';

import { adventureCopy } from './adventure-copy';

test('월요일을 마치고 수요일을 기다리면 HOME-08 문구와 잠긴 편지를 보여 준다', () => {
  const copy = adventureCopy({ kind: 'waiting', step: 'TALK', opensOn: '2027-01-06', lastDone: 'READ' }, '이아름', 1, '눈사람은 여름에 뭘 할까?');
  assert.equal(copy.greeting, '아름아, 비밀 편지가 오고 있어!');
  assert.equal(copy.title, '수요일에 편지가 도착해요');
  assert.equal(copy.art, 'envelope');
  assert.equal(copy.locked, true);
  assert.equal(copy.primary, null);
  assert.deepEqual(copy.secondary, { label: '그림책 다시 읽기', action: { kind: 'step', step: 'READ' } });
});

test('수요일 당일은 대원 호칭으로 편지를 연다(HOME-09)', () => {
  const copy = adventureCopy({ kind: 'today', step: 'TALK' }, '이아름', 1, null);
  assert.equal(copy.greeting, '아름 대원, 동글이가 편지를 보냈어!');
  assert.equal(copy.title, '아름 대원에게 온 편지');
  assert.equal(copy.locked, false);
  assert.deepEqual(copy.primary, { label: '편지 열어 보기', action: { kind: 'step', step: 'TALK' } });
});

test('금요일 당일은 여름 만들러 가기(HOME-11)', () => {
  const copy = adventureCopy({ kind: 'today', step: 'CREATE' }, '서아', 1, null);
  assert.equal(copy.title, '어떤 여름을 선물할까?');
  assert.deepEqual(copy.primary?.label, '여름 만들러 가기');
});

test('주간 완료는 리포트가 열리는 날과 다음 주 시작 날짜를 알려 준다', () => {
  const copy = adventureCopy({ kind: 'weekDone', reportOpensOn: '2027-01-09', nextWeekOpensOn: '2027-01-11' }, '서아', 1, null);
  assert.equal(copy.greeting, '서아야, 첫 번째 모험 완료!');
  assert.match(copy.body, /1월 9일 토요일 오전 9시에 주간 리포트가 열려요/);
  assert.match(copy.body, /1월 11일 월요일에 시작해요/);
  assert.deepEqual(copy.primary?.action, { kind: 'book' });
});
