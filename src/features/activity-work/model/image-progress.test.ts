// @ts-nocheck -- Node test runner.
import assert from 'node:assert/strict';
import test from 'node:test';
import { parseImageProgress } from './use-activity-work';

test('image progress reads stage and percent from the poll and tolerates old servers', () => {
  assert.deepEqual(parseImageProgress({ status: 'GENERATING', stage: 'DRAWING', percent: 47.6 }), { stage: 'DRAWING', percent: 48, failed: false });
  assert.deepEqual(parseImageProgress({ status: 'READY' }), { stage: 'DONE', percent: null, failed: false });
  assert.deepEqual(parseImageProgress({ status: 'FAILED', stage: 'DRAWING', percent: 30 }), { stage: 'DRAWING', percent: 30, failed: true });
  assert.equal(parseImageProgress({ status: 'GENERATING' }), null);
  assert.equal(parseImageProgress({ status: 'GENERATING', stage: 'PAINTING' }), null);
  assert.equal(parseImageProgress({ status: 'QUEUED', stage: 'QUEUED', percent: 140 }).percent, 100);
});
