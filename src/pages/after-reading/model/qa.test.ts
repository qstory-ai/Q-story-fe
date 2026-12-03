import assert from 'node:assert/strict';
import test from 'node:test';
import { afterReadingQaState } from './qa';
import { activityToStart, afterReadingReducer, initialAfterReadingState } from './flow';

test('public after-reading screens keep their normal starting state', () => {
  assert.equal(afterReadingQaState(null), initialAfterReadingState);
  assert.equal(afterReadingQaState({ activity: 'before', step: 'pick', guest: null, imageUrl: null }), initialAfterReadingState);
});

test('QA can open the greeting, picker, and each selected activity without reading the book', () => {
  const session = { activity: 'after' as const, step: 'done', guest: null, imageUrl: null };
  const greeting = afterReadingQaState(session);
  assert.equal(greeting, initialAfterReadingState);
  const picking = afterReadingQaState({ ...session, step: 'pick' });
  assert.deepEqual(afterReadingReducer(greeting, { type: 'openPicker' }), picking);
  for (const id of ['reporter', 'author', 'robot'] as const) {
    const state = afterReadingQaState({ ...session, step: id });
    assert.equal(state.step, 'pick');
    assert.equal(activityToStart(state, ['reporter', 'author', 'robot']), id);
    const paused = afterReadingReducer(state, { type: 'pause' });
    assert.deepEqual(afterReadingReducer(paused, { type: 'resume' }), state);
  }
  assert.equal(activityToStart(afterReadingQaState({ ...session, step: 'robot' }), ['reporter', 'author']), 'reporter');
});
