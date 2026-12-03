// @ts-nocheck
import assert from 'node:assert/strict';
import test from 'node:test';
import { qaCurrentStep, qaScenario, qaScenarioStep, qaScreenPath } from './toolkit';

test('reports the current scene instead of the URL entry checkpoint', () => {
  assert.equal(qaCurrentStep('author', 'talk', 2), 'talk2');
  assert.equal(qaCurrentStep('author', 'theme'), 'theme');
  assert.equal(qaCurrentStep('robot', 'reply', 2), 'ask3');
  assert.equal(qaCurrentStep('before', 'thinking'), 'heard');
  assert.equal(qaCurrentStep('after', 'reporter'), 'reporter');
  assert.equal(qaCurrentStep('reporter', 'paper'), 'paper');
  assert.equal(qaCurrentStep('robot', 'pick'), null);
});
test('error links land on an interactive checkpoint and keep the second scene/question', () => {
  assert.equal(qaScenarioStep('after', 'pick'), null);
  assert.equal(qaScenarioStep('author', 'theme'), 'talk2');
  assert.equal(qaScenarioStep('robot', 'ask3'), 'ask3');
  assert.equal(qaScenarioStep('reporter', 'paper'), 'interview');
  assert.equal(qaScenarioStep('before', 'intro'), 'heard');
  assert.equal(qaScreenPath({ storyId: 'SLEEP', activity: 'robot', step: 'ask3', scenario: 'stt-failed' }), '/admin/qa/SLEEP/robot?step=ask3&scenario=stt-failed');
});
test('unsupported scenario query values fail closed', () => {
  assert.equal(qaScenario(null), 'normal');
  for (const value of ['normal', 'mic-denied', 'stt-failed', 'reply-delay']) assert.equal(qaScenario(value), value);
  for (const value of ['', 'toString', '__proto__', 'fake-admin']) assert.equal(qaScenario(value), null);
});
