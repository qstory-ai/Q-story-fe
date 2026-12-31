// @ts-nocheck
import assert from 'node:assert/strict';
import test from 'node:test';
import { qaCurrentStep, qaNextCurrent, qaScenario, qaScenarioStep, qaScreenPath } from './toolkit';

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
  assert.equal(qaScreenPath({ storyId: 'SLEEP', activity: 'robot', step: 'ask3', scenario: 'stt-failed' }), '/qa/SLEEP/robot?step=ask3&scenario=stt-failed');
});
test('unsupported scenario query values fail closed', () => {
  assert.equal(qaScenario(null), 'normal');
  for (const value of ['normal', 'mic-denied', 'stt-failed', 'reply-delay']) assert.equal(qaScenario(value), value);
  for (const value of ['', 'toString', '__proto__', 'fake-admin']) assert.equal(qaScenario(value), null);
});

test('단계 목록에 없는 장면으로 가도 플레이어 상태는 바뀐다', () => {
  const question = { step: 'question', runtimeStage: 'awaiting-question:SN-C03' };
  // 12-26 눈사람 QA: 첫 질문 장면 뒤 가운데 장면에서 남긴 제보가 SN-C03 질문 상태로 남았다
  assert.deepEqual(qaNextCurrent(question, null, 'playing-fixed:SN-C05'), { step: 'question', runtimeStage: 'playing-fixed:SN-C05' });
  assert.deepEqual(qaNextCurrent(question, 'last', 'playing-fixed:SN-C12'), { step: 'last', runtimeStage: 'playing-fixed:SN-C12' });
  assert.equal(qaNextCurrent(question, 'question', 'awaiting-question:SN-C03'), question);
  assert.equal(qaNextCurrent(question, null, 'awaiting-question:SN-C03'), question);
});
