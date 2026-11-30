// @ts-nocheck -- Node 테스트 러너 타입은 번들에서 의도적으로 제외한다.
import assert from 'node:assert/strict';
import test from 'node:test';

import { activityPath, blueprintRobot, blueprintRows, createRobotState, isNoteComplete, noteItems, robotPayload, robotReducer } from './flow';

const run = (actions, from = createRobotState()) => actions.reduce(robotReducer, from);
const mic = { type: 'mic' };
const toReview = [{ type: 'start' }, mic, mic, { type: 'nextQuestion' }, mic, mic, mic, mic];

test('기본은 소개 화면에서 시작하고 pick을 주면 활동 고르기부터 시작한다', () => {
  assert.equal(createRobotState().step, 'intro');
  const pick = createRobotState('pick');
  assert.equal(pick.selected, 'robot');
  assert.equal(run([{ type: 'select', id: 'author' }], pick).selected, 'author');
  assert.equal(run([{ type: 'start' }], pick).step, 'intro');
  assert.equal(activityPath('s1', 'reporter'), '/stories/s1/activities/reporter');
  assert.equal(activityPath('s1', 'reporter', '?lessonId=l1'), '/stories/s1/activities/reporter?lessonId=l1');
});

test('마이크를 누르면 듣는 중이 되고 다시 누르면 첫 답이 들어가 맞장구 화면으로 간다', () => {
  const asking = run([{ type: 'start' }]);
  assert.deepEqual([asking.step, asking.question, asking.answered], ['ask', 0, 0]);
  assert.equal(blueprintRobot(asking), 'robot-silhouette.svg');

  const listening = run([mic], asking);
  assert.equal(listening.step, 'listening');
  assert.equal(listening.answered, 0);

  const reply = run([mic], listening);
  assert.deepEqual([reply.step, reply.answered], ['reply', 1]);
  assert.equal(blueprintRobot(reply), 'robot-filled.svg');
  assert.deepEqual(
    blueprintRows(reply).map((row) => row.status),
    ['done', 'pending', 'pending'],
  );
});

test('둘째 답 뒤에는 셋째 질문으로, 셋째 답 뒤에는 설계 노트로 간다', () => {
  const q2 = run([{ type: 'start' }, mic, mic, { type: 'nextQuestion' }]);
  assert.deepEqual([q2.step, q2.question], ['ask', 1]);
  assert.deepEqual(
    blueprintRows(q2).map((row) => row.status),
    ['done', 'active', 'pending'],
  );

  const q3 = run([mic, mic], q2);
  assert.deepEqual([q3.step, q3.question, q3.answered], ['ask', 2, 2]);
  assert.equal(blueprintRows(q3)[1].label, '하는 일 · 밤에 불 켜 주기');

  const review = run([mic, mic], q3);
  assert.deepEqual([review.step, review.answered], ['review', 3]);
  assert.equal(isNoteComplete(review), true);
  assert.equal(noteItems(review).length, 3);
  // 이유 단계는 완료 글이 시안에 없어 진행 중으로 남는다.
  assert.equal(blueprintRows(review)[2].status, 'active');
});

test('더 말할래는 한 번 더 듣고 원래 화면으로 돌아온다', () => {
  const reply = run([{ type: 'start' }, mic, mic]);
  const more = run([{ type: 'speakMore' }], reply);
  assert.equal(more.step, 'more');
  assert.deepEqual(run([mic], more), reply);

  const review = run(toReview);
  assert.equal(run([{ type: 'speakMore' }, mic], review).step, 'review');
});

test('설계 노트에서 만들기를 누르면 끝까지 차례로 넘어간다', () => {
  const steps = [];
  let state = run(toReview);
  for (const type of ['build', 'built', 'sheetDone', 'keep', 'receive']) {
    state = robotReducer(state, { type });
    steps.push(state.step);
  }
  assert.deepEqual(steps, ['building', 'sheet', 'confirm', 'certificate', 'done']);
});

test('말로 고칠래는 첫 질문으로 돌아가 답을 비운다', () => {
  const confirm = run([...toReview, { type: 'build' }, { type: 'built' }, { type: 'sheetDone' }]);
  const again = run([{ type: 'fix' }], confirm);
  assert.deepEqual([again.step, again.question, again.answered], ['ask', 0, 0]);
});

test('단계에 맞지 않는 동작과 멈춘 동안의 동작은 무시한다', () => {
  const asking = run([{ type: 'start' }]);
  assert.deepEqual(run([{ type: 'build' }, { type: 'keep' }, { type: 'nextQuestion' }], asking), asking);

  const paused = run([{ type: 'pause' }], asking);
  assert.equal(run([mic], paused).step, 'ask');
  assert.equal(run([{ type: 'resume' }, mic], paused).step, 'listening');
});

test('설계 노트는 방 화면에서만 열리고 마이크를 누르면 닫힌다', () => {
  const asking = run([{ type: 'start' }, { type: 'openNote' }]);
  assert.equal(asking.noteOpen, true);
  assert.equal(run([mic], asking).noteOpen, false);
  assert.equal(run([{ type: 'openNote' }], createRobotState()).noteOpen, false);
});

test('저장할 내용에는 설계 노트의 답과 로봇 이름이 담긴다', () => {
  const payload = robotPayload({ answered: 3 });
  assert.equal(payload.scripted, true);
  assert.equal(payload.answers.length, 3);
  assert.deepEqual(payload.answers[0], { question: '어떻게 생겼으면 좋겠어?', answer: '동그란 머리에 무지개 바퀴' });
  assert.equal(payload.robotName, '무지개 바퀴 로봇');
  assert.equal(robotPayload({ answered: 1 }).answers.length, 1);
});
