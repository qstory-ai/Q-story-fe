// @ts-nocheck -- Node test runner types are excluded from the application bundle.
import assert from 'node:assert/strict';
import test from 'node:test';
import { TrialStore } from '@/entities/trial-session';
import { qaSampleTrialLocal, qaTrialPreset } from './qa-sample-trial';

test('only known QA trial presets are accepted', () => {
  assert.equal(qaTrialPreset('done'), 'done');
  assert.equal(qaTrialPreset('report'), 'report');
  assert.equal(qaTrialPreset('1'), null);
  assert.equal(qaTrialPreset(null), null);
});

test('the sample trial reads to the ending and carries both after-reading results', async () => {
  const local = qaSampleTrialLocal('SLEEP', 'done', ['SLEEP-1', 'SLEEP-2', 'SLEEP-3'], 'SLEEP-3');
  assert.equal(local.qaSample, true);
  assert.equal(local.guardianCodeSet, true);
  assert.equal(qaSampleTrialLocal('SLEEP', 'report', ['A'], null).guardianCodeSet, false);
  const reading = local.parts.READING.snapshot;
  assert.deepEqual(reading.state, { status: 'complete', storyId: 'SLEEP', completedSceneId: 'SLEEP-3' });
  assert.ok(reading.turns.every(turn => ['SLEEP-1', 'SLEEP-2', 'SLEEP-3'].includes(turn.sceneId)));
  assert.equal(local.parts.REPORTER.snapshot.state.screen, 'done');
  assert.equal(local.parts.REPORTER.snapshot.state.savedView, true);
  const sent = [];
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const store = new TrialStore(local, storage, async path => { sent.push(path); return {}; });
  assert.deepEqual(store.results().map(row => row.activityType).sort(), ['REPORTER', 'ROBOT']);
  assert.equal(store.results().find(row => row.activityType === 'REPORTER').payload.work.title, '함께하면 더 든든해요');
  assert.deepEqual(sent, []);
});
