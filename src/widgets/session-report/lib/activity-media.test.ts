// @ts-nocheck -- Node test runner.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activityMedia } from './activity-media';

test('saved book pages keep their own text and image; gallery does not duplicate the same URL', () => {
  const media = activityMedia({ pages: [{ text: '내 깃발', imageUrl: 'https://images.test/flag.png' }],
    images: [{ id: 'job', status: 'READY', imageUrl: 'https://images.test/flag.png' }] });
  assert.equal(media.images.length, 1);
  assert.deepEqual(media.pages, [{ text: '내 깃발', imageUrl: 'https://images.test/flag.png' }]);
});
test('pending, failed and old records without media remain distinguishable', () => {
  assert.deepEqual(activityMedia({}).images, []);
  assert.equal(activityMedia({ work: { imageJobId: 'job' } }).images[0].status, 'pending');
  const media = activityMedia({ images: [{ id: '1', status: 'FAILED' }, { id: '2', status: 'GENERATING' }] });
  assert.deepEqual(media.images.map(image => image.status), ['failed', 'pending']);
});
test('camera data and executable URLs do not enter report media', () => {
  assert.deepEqual(activityMedia({ work: { imageUrl: 'javascript:alert(1)' }, pages: [{ text: '작품', imageUrl: 'data:image/png;base64,abc' }] }),
    { images: [], pages: [{ text: '작품', imageUrl: '' }] });
});
