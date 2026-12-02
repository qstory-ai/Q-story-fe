import assert from 'node:assert/strict';
import test from 'node:test';
import { preReadingQaState } from './qa';
import { initialPreReadingState, preReadingReducer, shouldAutoSubmit } from './flow';
test('sample text waits for user submission and supports the real flow', () => {
  const state = preReadingQaState({ activity: 'before', step: 'heard', guest: null, imageUrl: null });
  assert.equal(shouldAutoSubmit(state), false);
  assert.equal(preReadingReducer(state, { type: 'submit' }).stage, 'thinking');
  assert.equal(preReadingQaState(null), initialPreReadingState);
});
