import assert from 'node:assert/strict';
import test from 'node:test';

import { ageBandFromAge, learningRequest, dialogueAgeBand } from './learning-session';

test('나이대는 서버와 같이 4~5, 6~7, 8~9', () => {
  assert.equal(ageBandFromAge(4), '4-5');
  assert.equal(ageBandFromAge(6), '6-7');
  assert.equal(ageBandFromAge(7), '6-7');
  assert.equal(ageBandFromAge(11), '8-9');
});

test('모르거나 범위 밖이면 나이를 추측하지 않는다', () => {
  assert.equal(ageBandFromAge(null), 'UNKNOWN');
  assert.equal(ageBandFromAge(0), 'UNKNOWN');
  assert.equal(ageBandFromAge(40), 'UNKNOWN');
  assert.equal(ageBandFromAge(Number.NaN), 'UNKNOWN');
});

test('every dialogue mode sends an age profile even when the learning extension is off', () => {
  for (const activity of [undefined, 'PRE_READING', 'ROBOT', 'REPORTER', 'AUTHOR']) {
    assert.equal(learningRequest({ storyId: 'SLEEP', sceneId: 'SLEEP-F08', conversationId: 'test', activity }).learning?.ageBand, 'UNKNOWN');
  }
  assert.equal(dialogueAgeBand({ childId: 'selected-child' }), 'UNKNOWN');
});
