import assert from 'node:assert/strict';
import test from 'node:test';

import { parseQaBridgeEvent, parseQaBridgeRequest, qaBridgeOriginAllowed, qaSplitFrameUrl, qaSplitPath, qaSplitTarget } from './bridge';

const screen = { storyId: 'SLEEP', storyTitle: '잠꾸러기', activity: 'robot', step: 'ask2', scenario: 'normal', runtimeStage: 'ask2' };

test('bridge accepts only the two exact QA origins, plus localhost in dev builds', () => {
  assert.equal(qaBridgeOriginAllowed('https://admin.qstory.ai.kr', false), true);
  assert.equal(qaBridgeOriginAllowed('https://qa.qstory.ai.kr', false), true);
  for (const origin of ['http://admin.qstory.ai.kr', 'https://admin.qstory.ai.kr:8443', 'https://qa.qstory.ai.kr.evil.com', 'https://evil.qa.qstory.ai.kr',
    'https://dev.qstory.ai.kr', 'https://demo.qstory.ai.kr', 'null', '', 'https://admin.qstory.ai.kr/']) {
    assert.equal(qaBridgeOriginAllowed(origin, true), false, origin);
  }
  assert.equal(qaBridgeOriginAllowed('http://localhost:5173', false), false);
  assert.equal(qaBridgeOriginAllowed('http://localhost:5173', true), true);
  assert.equal(qaBridgeOriginAllowed('http://127.0.0.1:4173', true), true);
  assert.equal(qaBridgeOriginAllowed('http://localhost.evil.com:5173', true), false);
  assert.equal(qaBridgeOriginAllowed('https://localhost:5173', true), false);
});

test('bridge requests keep only well-formed list and set messages', () => {
  assert.deepEqual(parseQaBridgeRequest({ type: 'qa-bridge:hello', token: 'x' }), { type: 'qa-bridge:hello' });
  assert.deepEqual(parseQaBridgeRequest({ type: 'qa-bridge:list', id: 'a-1', storyId: 'SLEEP' }), { type: 'qa-bridge:list', id: 'a-1', storyId: 'SLEEP' });
  assert.deepEqual(parseQaBridgeRequest({ type: 'qa-bridge:set', id: 'b', screen: { ...screen, extra: 1 }, status: 'PASSED', expectedVersion: 3, release: 'x' }),
    { type: 'qa-bridge:set', id: 'b', screen, status: 'PASSED', expectedVersion: 3 });
  for (const data of [null, 'qa-bridge:hello', [], { type: 'qa-bridge:list', id: 'a', storyId: '../x' }, { type: 'qa-bridge:list', storyId: 'SLEEP' },
    { type: 'qa-bridge:list', id: 'a b', storyId: 'SLEEP' }, { type: 'qa-bridge:delete', id: 'a' },
    { type: 'qa-bridge:set', id: 'b', screen, status: 'DONE', expectedVersion: 0 },
    { type: 'qa-bridge:set', id: 'b', screen, status: 'PASSED', expectedVersion: -1 },
    { type: 'qa-bridge:set', id: 'b', screen, status: 'PASSED', expectedVersion: 1.5 },
    { type: 'qa-bridge:set', id: 'b', screen: { ...screen, activity: 'admin' }, status: 'PASSED', expectedVersion: 0 },
    { type: 'qa-bridge:set', id: 'b', screen: { ...screen, step: 'nope' }, status: 'PASSED', expectedVersion: 0 },
    { type: 'qa-bridge:set', id: 'b', screen: { ...screen, scenario: 'boom' }, status: 'PASSED', expectedVersion: 0 },
    { type: 'qa-bridge:set', id: 'b', screen: { ...screen, runtimeStage: 'x'.repeat(81) }, status: 'PASSED', expectedVersion: 0 }]) {
    assert.equal(parseQaBridgeRequest(data), null, JSON.stringify(data));
  }
});

test('bridge events validate each check and drop unknown shapes', () => {
  const check = { path: '/qa/SLEEP/robot?step=ask2', screen, status: 'ISSUE', version: 2, updatedBy: '윤', updatedAt: '2026-12-19T00:00:00Z', release: 'main-1' };
  assert.deepEqual(parseQaBridgeEvent({ type: 'qa-bridge:result', id: 'r1', ok: true, checks: [check, { ...check, status: 'NOPE' }, 'x'] }),
    { type: 'qa-bridge:result', id: 'r1', ok: true, checks: [check] });
  assert.deepEqual(parseQaBridgeEvent({ type: 'qa-bridge:result', id: 'r1', ok: false, error: '권한 없음', status: 403 }),
    { type: 'qa-bridge:result', id: 'r1', ok: false, error: '권한 없음', status: 403 });
  assert.deepEqual(parseQaBridgeEvent({ type: 'qa-bridge:ready', server: 'prod', user: '윤' }), { type: 'qa-bridge:ready', server: 'prod', user: '윤' });
  assert.deepEqual(parseQaBridgeEvent({ type: 'qa-bridge:auth-required' }), { type: 'qa-bridge:auth-required' });
  assert.equal(parseQaBridgeEvent({ type: 'qa-bridge:ready', server: 'evil', user: '윤' }), null);
  assert.equal(parseQaBridgeEvent({ type: 'qa-bridge:result', ok: true }), null);
  assert.equal(parseQaBridgeEvent({ type: 'qa-bridge:result', id: 'r1', ok: true, checks: 'x' }), null);
  assert.equal(parseQaBridgeEvent({ type: 'other' }), null);
});

test('split view keeps the step params and frames fixed origins', () => {
  const target = qaSplitTarget(new URLSearchParams('story=SLEEP&activity=robot&step=ask3&scenario=stt-failed'));
  assert.deepEqual(target, { storyId: 'SLEEP', activity: 'robot', step: 'ask3', scenario: 'stt-failed' });
  assert.equal(qaSplitPath(target!), '/qa/split?story=SLEEP&activity=robot&step=ask3&scenario=stt-failed');
  assert.equal(qaSplitFrameUrl('dev', target!), 'https://admin.qstory.ai.kr/qa/SLEEP/robot?step=ask3&scenario=stt-failed');
  assert.equal(qaSplitFrameUrl('prod', { ...target!, scenario: 'normal' }), 'https://qa.qstory.ai.kr/qa/SLEEP/robot?step=ask3');
  assert.deepEqual(qaSplitTarget(new URLSearchParams('story=SLEEP&activity=before')), { storyId: 'SLEEP', activity: 'before', step: 'intro', scenario: 'normal' });
  for (const query of ['story=//evil.com&activity=robot', 'story=SLEEP&activity=admin', 'story=SLEEP&activity=robot&step=x', 'story=SLEEP&activity=robot&scenario=x', 'activity=robot']) {
    assert.equal(qaSplitTarget(new URLSearchParams(query)), null, query);
  }
});
