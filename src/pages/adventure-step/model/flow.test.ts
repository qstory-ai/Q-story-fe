import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  adventurePayload,
  designFilled,
  designNote,
  FIRST_SCREEN,
  isScreenOf,
  nextScreen,
  parseAdventureStep,
  parseAdventureWeek,
  talkMemory,
  workTitle,
  type AdventureScreen,
} from './flow';

test('주소의 단계와 주차를 읽는다', () => {
  assert.equal(parseAdventureStep('read'), 'READ');
  assert.equal(parseAdventureStep('TALK'), 'TALK');
  assert.equal(parseAdventureStep('create'), 'CREATE');
  assert.equal(parseAdventureStep('report'), null);
  assert.equal(parseAdventureStep(undefined), null);
  assert.equal(parseAdventureWeek('1'), 1);
  assert.equal(parseAdventureWeek('4'), 4);
  assert.equal(parseAdventureWeek('0'), null);
  assert.equal(parseAdventureWeek('5'), null);
  assert.equal(parseAdventureWeek('x'), null);
});

function walk(from: AdventureScreen, actions: Parameters<typeof nextScreen>[1][], context = {}): AdventureScreen[] {
  const seen: AdventureScreen[] = [from];
  let screen = from;
  for (const action of actions) {
    screen = nextScreen(screen, action, context);
    seen.push(screen);
  }
  return seen;
}

test('월요일은 표지 질문 → 1~3장 → 물어보기 → 4~8장 → 물어보기 → 9~13장 → 수요일 예고 → 완료다', () => {
  assert.deepEqual(walk(FIRST_SCREEN.READ, ['next', 'next', 'next', 'next', 'next', 'next', 'next', 'next', 'next']), [
    'mon-01',
    'mon-02',
    'mon-05',
    'mon-06',
    'mon-07',
    'mon-10',
    'mon-13',
    'mon-14',
    'mon-16',
    'done',
  ]);
});

test('수요일 사진첩은 말하기 · 도와줘 · 다음으로 갈래가 시안 화살표와 같다', () => {
  assert.deepEqual(walk('wed-00', ['next', 'next', 'next', 'next', 'photos']), ['wed-00', 'wed-01', 'wed-02', 'wed-03', 'wed-04', 'wed-07']);
  assert.equal(nextScreen('wed-07', 'talk'), 'wed-08');
  assert.equal(nextScreen('wed-07', 'help'), 'wed-10');
  assert.equal(nextScreen('wed-10', 'photos'), 'wed-07');
  assert.equal(nextScreen('wed-10', 'talk'), 'wed-08');
  assert.equal(nextScreen('wed-08', 'photos'), 'wed-09');
  assert.equal(nextScreen('wed-08', 'more'), 'wed-07');
  assert.equal(nextScreen('wed-09', 'next'), 'wed-11');
  assert.equal(nextScreen('wed-08', 'help'), 'wed-10');
  assert.equal(nextScreen('wed-09', 'help'), 'wed-10');
  assert.deepEqual(walk('wed-11', ['next', 'next']), ['wed-11', 'wed-12', 'done']);
});

test('금요일은 수요일 이야기가 있을 때만 FRI-02를 보인다', () => {
  assert.equal(nextScreen('fri-01', 'next', { hasTalkMemory: true }), 'fri-02');
  assert.equal(nextScreen('fri-01', 'next', { hasTalkMemory: false }), 'fri-03');
  assert.equal(nextScreen('fri-02', 'other'), 'fri-03');
  assert.equal(nextScreen('fri-02', 'next'), 'fri-04');
  assert.equal(nextScreen('fri-08', 'edit'), 'fri-03');
});

test('금요일 설계와 배달은 시안 화살표 순서다', () => {
  assert.deepEqual(walk('fri-03', ['next', 'next', 'next', 'next']), ['fri-03', 'fri-04', 'fri-05', 'fri-06', 'fri-08']);
  assert.equal(nextScreen('fri-03', 'help'), 'fri-07');
  assert.equal(nextScreen('fri-04', 'help'), 'fri-07');
  assert.equal(nextScreen('fri-05', 'more'), 'fri-04');
  assert.equal(nextScreen('fri-05', 'help'), 'fri-07');
  assert.equal(nextScreen('fri-06', 'help'), 'fri-07');
  assert.equal(nextScreen('fri-07', 'next'), 'fri-04');
  assert.equal(nextScreen('fri-07', 'pick2'), 'fri-05');
  assert.equal(nextScreen('fri-07', 'pick3'), 'fri-08');
  assert.deepEqual(walk('fri-08', ['next', 'next', 'next', 'next', 'next', 'next', 'next', 'next', 'next']), [
    'fri-08',
    'fri-09',
    'fri-10',
    'fri-11',
    'fri-12',
    'fri-13',
    'fri-14',
    'fri-14-2',
    'fri-15',
    'done',
  ]);
});

test('?screen=은 그 단계 화면만 받는다', () => {
  assert.equal(isScreenOf('TALK', 'wed-07'), true);
  assert.equal(isScreenOf('READ', 'wed-07'), false);
  for (const screen of ['mon-06', 'mon-07', 'mon-10', 'mon-13', 'mon-14']) assert.equal(isScreenOf('READ', screen), true);
  assert.equal(isScreenOf('TALK', 'mon-07'), false);
  assert.equal(isScreenOf('CREATE', 'done'), true);
  assert.equal(isScreenOf('CREATE', null), false);
});

test('설계 노트는 빈 칸을 시안 예시로 채우고 찬 칸만 센다', () => {
  const answers = { design: ['바다', '', '  '] };
  assert.deepEqual(designNote(answers), ['바다', '수박 맛 얼음 주스', '수박 껍질 미끄럼틀']);
  assert.equal(designFilled(answers), 1);
  assert.equal(workTitle(answers), '동글이의 바다');
  assert.equal(workTitle({}), '동글이의 수박 수영장');
});

test('서버 기록은 단계별 대답만 담고 빈 값은 뺀다', () => {
  assert.deepEqual(adventurePayload('READ', { cover: ' 눈사람이 여름에 놀러 가요 ' }), { cover: '눈사람이 여름에 놀러 가요' });
  assert.deepEqual(adventurePayload('READ', {}), {});
  assert.deepEqual(adventurePayload('TALK', { summer: '수영장', question: '' }), { summer: '수영장' });
  assert.deepEqual(adventurePayload('CREATE', { design: ['수영장', '주스', ''] }), {
    design: ['수영장', '주스', ''],
    title: '동글이의 수영장',
  });
  assert.deepEqual(adventurePayload('CREATE', {}), { title: '동글이의 수박 수영장' });
});

test('수요일 기록에서 금요일에 떠올릴 이야기를 꺼낸다', () => {
  assert.equal(talkMemory({ summer: '엄마랑 수영장 간 이야기' }), '엄마랑 수영장 간 이야기');
  assert.equal(talkMemory({ summer: '  ' }), null);
  assert.equal(talkMemory(null), null);
});
