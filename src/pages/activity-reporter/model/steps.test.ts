// @ts-nocheck
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { canAskMore, initialReporterState, reporterPayload, reporterReducer, TURN_COUNT, WRITING_STEP_COUNT } from './steps';

const run = (state, ...types) => types.reduce((acc, type) => reporterReducer(acc, { type }), state);
const atInterview = () => run(initialReporterState, 'next', 'next', 'next');

test('활동 선택 뒤 취재 요청부터 시작하고 동의한 뒤에만 기자증으로 넘어간다', () => {
  assert.equal(initialReporterState.screen, 'request');
  assert.equal(run(initialReporterState, 'issuePass', 'tick').screen, 'request');
  assert.equal(run(initialReporterState, 'next').screen, 'pass');
  assert.equal(run(initialReporterState, 'next', 'next').screen, 'who');
  const state = atInterview();
  assert.equal(state.screen, 'interview');
  assert.equal(state.phase, 'greet');
});

test('기자증은 발급 신호가 와야 보라로 바뀌고 다른 화면에서는 무시한다', () => {
  assert.equal(run(initialReporterState, 'issuePass').passIssued, false);
  assert.equal(run(initialReporterState, 'next', 'issuePass').passIssued, true);
});

test('마이크를 두 번 누르면 질문이 들어가고 노트가 하나 늘어난다', () => {
  const listening = run(atInterview(), 'mic');
  assert.equal(listening.phase, 'listening');
  assert.equal(listening.notes, 0);
  const answered = run(listening, 'mic');
  assert.equal(answered.phase, 'answer');
  assert.equal(answered.notes, 1);
  assert.equal(canAskMore(answered), true);
});

test('더 물어보기는 다음 질문으로 넘어가고 답 대사가 없는 마지막 질문은 노트를 펼친다', () => {
  const second = run(atInterview(), 'mic', 'mic', 'askMore', 'mic');
  assert.equal(second.turn, 1);
  assert.equal(second.notes, 2);
  assert.equal(second.overlay, null);
  const last = run(second, 'askMore', 'mic');
  assert.equal(last.turn, TURN_COUNT - 1);
  assert.equal(last.notes, TURN_COUNT);
  assert.equal(last.overlay, 'note');
  assert.equal(canAskMore(run(last, 'closeOverlay')), false);
  assert.equal(run(last, 'closeOverlay', 'askMore').turn, TURN_COUNT - 1);
});

test('덮개가 떠 있으면 마이크가 먹지 않는다', () => {
  const hint = run(atInterview(), 'openHint');
  assert.equal(hint.overlay, 'hint');
  assert.equal(run(hint, 'mic').phase, 'greet');
  assert.equal(run(hint, 'closeOverlay', 'mic').phase, 'listening');
});

test('노트가 비어 있으면 기사 쓰러 갈 수 없다', () => {
  const empty = run(atInterview(), 'openNote', 'writeArticle');
  assert.equal(empty.overlay, 'note');
});

test('기사 쓰러 가기 → 취재 마치기 → 생각 한마디 → 기사 만드는 중', () => {
  const asking = run(atInterview(), 'mic', 'mic', 'openNote', 'writeArticle');
  assert.equal(asking.overlay, 'finish');
  assert.equal(run(asking, 'closeOverlay').screen, 'interview');
  const thought = run(asking, 'finishInterview');
  assert.equal(thought.screen, 'thought');
  assert.equal(thought.overlay, null);
  assert.equal(run(thought, 'next').screen, 'writing');
});

test('기사 만드는 중은 단계가 다 차면 신문으로 넘어가고 끝까지 간다', () => {
  let state = { ...initialReporterState, screen: 'writing' };
  for (let i = 1; i < WRITING_STEP_COUNT; i += 1) {
    state = run(state, 'tick');
    assert.equal(state.screen, 'writing');
    assert.equal(state.writingDone, i);
  }
  state = run(state, 'tick');
  assert.equal(state.screen, 'paper');
  assert.equal(run(state, 'next').screen, 'license');
  assert.equal(run(state, 'next', 'next').screen, 'done');
  assert.equal(run(state, 'next', 'next', 'next').screen, 'done');
});

test('멈춘 동안에는 아무것도 넘어가지 않고 이어 하면 그대로 돌아온다', () => {
  const paused = run({ ...initialReporterState, screen: 'writing' }, 'pause');
  assert.equal(paused.paused, true);
  assert.equal(run(paused, 'tick').writingDone, 0);
  const resumed = run(paused, 'resume', 'tick');
  assert.equal(resumed.paused, false);
  assert.equal(resumed.writingDone, 1);
});

test('저장할 내용에는 취재 노트에 적힌 질문까지만 담긴다', () => {
  const one = reporterPayload({ notes: 1 });
  assert.equal(one.scripted, true);
  assert.equal(one.interviewee, '두두');
  assert.equal(one.questions.length, 1);
  assert.equal(one.questions[0].question, '왜 종이 말고 양말로 깃발을 만들었어?');
  assert.equal(reporterPayload({ notes: TURN_COUNT }).questions.at(-1).answer, null);
  assert.equal(reporterPayload({ notes: 0 }).questions.length, 0);
  assert.equal(one.article.headline.includes('\n'), false);
});
