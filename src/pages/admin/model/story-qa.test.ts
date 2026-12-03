import assert from 'node:assert/strict';
import test from 'node:test';
import type { StoryCatalogEntry } from '@/entities/story';
import { qaActivityEnabled } from '@/shared/qa';
import { storyQaActivities } from './story-qa';

test('QA book availability preserves explicit restrictions and old-server defaults', () => {
  const entry = (activities?: StoryCatalogEntry['activities']) => ({ activities } as StoryCatalogEntry);
  assert.deepEqual(storyQaActivities(entry({ preReading: false, afterReading: [] })), []);
  const enabled = storyQaActivities(entry({ preReading: true, afterReading: ['author', 'reporter'] }));
  assert.equal(qaActivityEnabled('before', enabled), true);
  assert.equal(qaActivityEnabled('after', enabled), true);
  assert.equal(qaActivityEnabled('robot', enabled), false);
  assert.equal(qaActivityEnabled('robot', storyQaActivities(entry())), true);
});
