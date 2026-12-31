import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  adventurePayload,
  canHearRequest,
  designFilled,
  designNote,
  FIRST_SCREEN,
  isScreenOf,
  nextScreen,
  parseAdventureStep,
  parseAdventureWeek,
  photoLine,
  recallLine,
  requestLead,
  talkMemory,
  talkRecord,
  withTapped,
  withTold,
  workTitle,
  type AdventureScreen,
  type AdventureAnswers,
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

test('월요일은 표지 질문 → 1~3장 → 물어보기 → 4~8장 → 물어보기 → 9~13장 → 닫힌 편지 → 완료다', () => {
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
  assert.equal(nextScreen('wed-10', 'more'), 'wed-07');
  assert.equal(nextScreen('wed-10', 'talk'), 'wed-08');
  // 첫 질문에서 도와줘를 눌러 여름 이야기를 아직 안 했으면 그 질문으로 돌아간다.
  assert.equal(nextScreen('wed-10', 'talk', { hasSummer: false }), 'wed-04');
  assert.equal(nextScreen('wed-10', 'talk', { hasSummer: true }), 'wed-08');
  assert.equal(nextScreen('wed-10', 'more', { hasSummer: false }), 'wed-07');
  // 여름휴가 사진은 사진첩 · 도와줘 어디서 눌러도 두 컷으로 간다.
  assert.equal(nextScreen('wed-07', 'photos'), 'wed-09');
  assert.equal(nextScreen('wed-10', 'photos'), 'wed-09');
  assert.equal(nextScreen('wed-08', 'photos'), 'wed-09');
  assert.equal(nextScreen('wed-08', 'more'), 'wed-07');
  // 동글이의 부탁 듣기는 사진첩 · 이야기 · 두 컷 어디서든 부탁으로 간다.
  assert.equal(nextScreen('wed-07', 'next'), 'wed-11');
  assert.equal(nextScreen('wed-08', 'next'), 'wed-11');
  assert.equal(nextScreen('wed-09', 'next'), 'wed-11');
  assert.equal(nextScreen('wed-09', 'more'), 'wed-07');
  assert.equal(nextScreen('wed-09', 'talk'), 'wed-08');
  assert.equal(nextScreen('wed-08', 'help'), 'wed-10');
  assert.equal(nextScreen('wed-09', 'help'), 'wed-10');
  assert.deepEqual(walk('wed-11', ['next', 'next']), ['wed-11', 'wed-12', 'done']);
});

test('금요일은 수요일 이야기가 있을 때만 FRI-02를 보인다', () => {
  assert.equal(nextScreen('fri-01', 'next', { hasTalkMemory: true }), 'fri-02');
  assert.equal(nextScreen('fri-01', 'next', { hasTalkMemory: false }), 'fri-03');
  assert.equal(nextScreen('fri-02', 'other'), 'fri-03');
  assert.equal(nextScreen('fri-02', 'next'), 'fri-05');
  assert.equal(nextScreen('fri-08', 'edit'), 'fri-03');
});

test('금요일 설계와 배달은 시안 화살표 순서다', () => {
  assert.deepEqual(walk('fri-03', ['next', 'next', 'next']), ['fri-03', 'fri-05', 'fri-06', 'fri-08']);
  assert.equal(nextScreen('fri-03', 'help'), 'fri-07');
  assert.equal(nextScreen('fri-05', 'help'), 'fri-07');
  assert.equal(nextScreen('fri-06', 'help'), 'fri-07');
  // 도와줘는 비어 있던 칸을 채우고 그 칸 다음으로, 내가 말할래는 그 칸으로 돌아간다.
  assert.equal(nextScreen('fri-07', 'next', { helpSlot: 0 }), 'fri-05');
  assert.equal(nextScreen('fri-07', 'next', { helpSlot: 1 }), 'fri-06');
  assert.equal(nextScreen('fri-07', 'next', { helpSlot: 2 }), 'fri-08');
  assert.equal(nextScreen('fri-07', 'talk', { helpSlot: 2 }), 'fri-06');
  assert.deepEqual(walk('fri-08', ['next', 'next', 'next', 'next', 'next', 'next', 'next', 'next']), [
    'fri-08',
    'fri-09',
    'fri-10',
    'fri-11',
    'fri-12',
    'fri-13',
    'fri-14',
    'fri-14-2',
    'done',
  ]);
  // FRI-15는 QA 주소로 열 때만 보이고 완료로 간다.
  assert.equal(nextScreen('fri-15'), 'done');
});

test('설계 노트 세 칸을 한 번에 채우면 바로 확인 화면으로 간다', () => {
  assert.equal(nextScreen('fri-03', 'next', { designFull: true }), 'fri-08');
  assert.equal(nextScreen('fri-05', 'next', { designFull: true }), 'fri-08');
  assert.equal(nextScreen('fri-03', 'next', { designFull: false }), 'fri-05');
  assert.equal(nextScreen('fri-03', 'help', { designFull: true }), 'fri-07');
});

test('사진첩은 직접 누른 사진만 선택으로 남기고, 같이 본 이야기는 따로 남긴다', () => {
  let answers: AdventureAnswers = {};
  answers = { ...answers, ...withTapped(answers, 'bingsu') };
  answers = { ...answers, ...withTapped(answers, 'skate') };
  answers = { ...answers, ...withTapped(answers, 'bingsu') };
  assert.deepEqual(answers, { photo: 'bingsu', tapped: ['bingsu', 'skate'] });
  assert.equal(canHearRequest(answers), false);
  answers = { ...answers, ...withTold(answers, 'bingsu') };
  assert.equal(canHearRequest(answers), true);
  // 말없이 기다려 동글이가 들려준 이야기도 부탁 듣기를 연다. 선택 기록에는 들어가지 않는다.
  assert.equal(canHearRequest({ told: ['icecream'] }), true);
  assert.equal(canHearRequest({ vacationCuts: 1 }), true);
});

test('사진 이야기는 처음엔 에피소드, 다시 오면 이어 말한다', () => {
  assert.match(photoLine('bingsu'), /숟가락이 내 쪽으로/);
  assert.match(photoLine('bingsu', ['bingsu']), /숟가락을 들이댔던 손님 기억나/);
  assert.match(photoLine('vacation'), /바다에 갔어/);
  // 예전 기록의 birthday는 미리 보기 사진 이야기로 본다.
  assert.match(photoLine('birthday'), /눈사람 하나 주세요/);
});

test('부탁 앞말은 본 사진에 따라 달라진다', () => {
  assert.match(requestLead({ told: ['icecream'] }), /일하다가도 재미있는 일이 많았어/);
  assert.match(requestLead({ vacationCuts: 1 }), /트럭 문을 여니까/);
  assert.match(requestLead({ vacationCuts: 2 }), /튜브까지 챙겨 갔는데/);
});

test('금요일 첫마디는 직접 누른 사진만 "골랐었지"로 떠올린다', () => {
  assert.equal(recallLine(talkRecord({ tapped: ['bingsu', 'vacation'], photo: 'vacation' })), '여름휴가 사진을 골랐었지?');
  assert.equal(recallLine(talkRecord({ tapped: ['skate'], photo: 'icecream' })), '스케이트장 사진을 골랐었지?');
  // 미리 보기로만 본 아이스크림 가게는 고른 것이 아니다.
  assert.equal(recallLine(talkRecord({ photo: 'icecream', told: ['icecream'] })), '동글이가 아이스크림 가게 이야기를 들려줬지?');
  assert.equal(recallLine(talkRecord({ photo: 'icecream' })), null);
  assert.equal(recallLine(talkRecord(undefined)), null);
});

test('?screen=은 그 단계 화면만 받는다', () => {
  assert.equal(isScreenOf('TALK', 'wed-07'), true);
  assert.equal(isScreenOf('READ', 'wed-07'), false);
  for (const screen of ['mon-06', 'mon-07', 'mon-10', 'mon-13', 'mon-14']) assert.equal(isScreenOf('READ', screen), true);
  assert.equal(isScreenOf('TALK', 'mon-07'), false);
  assert.equal(isScreenOf('CREATE', 'done'), true);
  assert.equal(isScreenOf('CREATE', null), false);
});

test('설계 노트는 아이 대답만 담고 찬 칸만 센다', () => {
  const answers = { design: ['바다', '', '  '] };
  assert.deepEqual(designNote(answers), ['바다', '', '']);
  assert.equal(designFilled(answers), 1);
  assert.equal(workTitle(answers), '동글이의 바다');
  assert.equal(workTitle({ ...answers, work: { title: '동글이의 파도 바다' } }), '동글이의 파도 바다');
  assert.equal(workTitle({}), '동글이의 여름');
});

test('서버 기록은 단계별 대답만 담고 빈 값은 뺀다', () => {
  assert.deepEqual(adventurePayload('READ', { cover: ' 눈사람이 여름에 놀러 가요 ' }), { cover: '눈사람이 여름에 놀러 가요' });
  assert.deepEqual(adventurePayload('READ', {}), {});
  assert.deepEqual(adventurePayload('TALK', { summer: '수영장', question: '' }), { summer: '수영장' });
  assert.deepEqual(adventurePayload('CREATE', { design: ['수영장', '주스', ''] }), {
    design: ['수영장', '주스', ''],
    title: '동글이의 수영장',
  });
  assert.deepEqual(adventurePayload('CREATE', {}), { title: '동글이의 여름' });
});

test('서버 기록에 대화와 작품을 함께 남긴다', () => {
  const turns = [{ from: 'child' as const, text: '바다 갔어' }, { from: 'friend' as const, text: '우와!' }];
  assert.deepEqual(
    adventurePayload('TALK', { summer: '바다', idea: ' 얼음 튜브 ', photo: 'vacation', tapped: ['vacation'], told: ['vacation'], vacationCuts: 2, offered: true, orderForm: true, turns }),
    { summer: '바다', idea: '얼음 튜브', photo: 'vacation', tapped: ['vacation'], told: ['vacation'], vacationCuts: 2, orderForm: true, turns },
  );
  assert.deepEqual(adventurePayload('CREATE', { delivered: true }), { title: '동글이의 여름', delivered: true });
  assert.deepEqual(
    adventurePayload('CREATE', {
      design: ['바다', '얼음 배', '파도 타기'],
      picked: ['바다'],
      work: { title: '동글이의 얼음 바다', summary: '정리', story: null, imageUrl: 'https://cdn.example/w.png' },
    }),
    { design: ['바다', '얼음 배', '파도 타기'], title: '동글이의 얼음 바다', summary: '정리', imageUrl: 'https://cdn.example/w.png', picked: ['바다'] },
  );
});

test('수요일 기록에서 금요일에 떠올릴 이야기를 꺼낸다', () => {
  assert.equal(talkMemory({ summer: '엄마랑 수영장 간 이야기' }), '엄마랑 수영장 간 이야기');
  assert.equal(talkMemory({ summer: '  ' }), null);
  assert.equal(talkMemory(null), null);
  assert.deepEqual(talkRecord({ summer: '바다', question: ' 왜 트럭에 있어? ', idea: '' }), { summer: '바다', question: '왜 트럭에 있어?', hasRecord: true });
  assert.deepEqual(talkRecord({ photo: 'birthday', tapped: ['skate', 'birthday', 3] }), { tapped: ['skate'], hasRecord: true });
  assert.deepEqual(talkRecord(undefined), {});
});
