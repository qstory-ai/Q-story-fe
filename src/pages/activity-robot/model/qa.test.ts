import assert from 'node:assert/strict';
import test from 'node:test';
import type { QaSession } from '@/shared/qa';
import { robotAnswers, robotReducer } from './flow';
import { robotQaState } from './qa';
const session = (step: string): QaSession => ({ activity: 'robot', step, guest: null, imageUrl: null });
test('later robot questions retain earlier answers and advance correctly', () => {
  const { state } = robotQaState(session('ask3'));
  assert.equal(state.question, 2);
  assert.equal(robotAnswers(state).filter(Boolean).length, 2);
  let next = robotReducer(state, { type: 'type' });
  next = robotReducer(next, { type: 'edit', text: '친구들을 돕고 싶어요.' });
  next = robotReducer(next, { type: 'submit' });
  next = robotReducer(next, { type: 'reply', text: '좋은 생각이야!' });
  next = robotReducer(next, { type: 'nextQuestion' });
  assert.equal(next.stage, 'review');
});
test('robot result starts ready and normal entry stays empty', () => {
  const { state, work } = robotQaState(session('sheet'));
  assert.equal(robotAnswers(state).filter(Boolean).length, 3);
  assert.ok(work?.body);
  assert.equal(robotQaState(null).state.stage, 'intro');
  assert.equal(robotQaState(null, 'pick').state.stage, 'pick');
  assert.equal(robotQaState(null).work, null);
});
