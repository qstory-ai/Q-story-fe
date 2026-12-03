import assert from 'node:assert/strict';
import test from 'node:test';

import { QA_ACTIVITIES } from './catalog';
import { qaCheckRelease, qaLivePath, qaLiveUrl, qaServerFrom } from './servers';

test('qaServerFrom only switches to prod on the exact value', () => {
  assert.equal(qaServerFrom('prod'), 'prod');
  for (const value of [null, undefined, '', 'dev', 'PROD', 'production']) assert.equal(qaServerFrom(value), 'dev');
});

test('every QA activity maps to the real route a user enters', () => {
  assert.equal(qaLivePath('SLEEP', 'before'), '/stories/SLEEP/before');
  assert.equal(qaLivePath('SLEEP', 'after'), '/stories/SLEEP/after');
  assert.equal(qaLivePath('HG', 'author'), '/stories/HG/activities/author');
  assert.equal(qaLivePath('HG', 'reporter'), '/stories/HG/activities/reporter');
  assert.equal(qaLivePath('HG', 'robot'), '/stories/HG/activities/robot');
  for (const activity of QA_ACTIVITIES) assert.match(qaLivePath('X', activity.id), /^\/stories\/X\//);
});

test('live urls stay on the fixed origins and escape the story id', () => {
  assert.equal(qaLiveUrl('prod', 'SLEEP', 'before'), 'https://demo.qstory.ai.kr/stories/SLEEP/before');
  assert.equal(qaLiveUrl('dev', 'SLEEP', 'robot'), 'https://dev.qstory.ai.kr/stories/SLEEP/activities/robot');
  assert.equal(new URL(qaLiveUrl('prod', '../evil/x?y', 'before')).host, 'demo.qstory.ai.kr');
  assert.equal(new URL(qaLiveUrl('prod', '../evil/x?y', 'before')).search, '');
});

test('check release records which server was checked', () => {
  assert.equal(qaCheckRelease('dev', 'abc123'), 'abc123');
  assert.match(qaCheckRelease('prod', 'abc123'), /^운영서버 확인/);
  assert.ok(qaCheckRelease('prod', 'abc123').length <= 100);
});
