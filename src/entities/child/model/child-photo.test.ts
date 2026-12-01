/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { childPhotoKey, coverCrop } from './child-photo';

test('coverCrop keeps the middle of a wide photo at the credential ratio', () => {
  const crop = coverCrop(4000, 3000, 440, 540);
  assert.equal(crop.height, 3000);
  assert.ok(Math.abs(crop.width / crop.height - 440 / 540) < 1e-9);
  assert.ok(Math.abs(crop.x - (4000 - crop.width) / 2) < 1e-9);
  assert.equal(crop.y, 0);
});

test('coverCrop trims the top and bottom of a tall photo', () => {
  const crop = coverCrop(1080, 1920, 440, 540);
  assert.equal(crop.width, 1080);
  assert.ok(crop.y > 0);
  assert.equal(crop.x, 0);
});

test('childPhotoKey changes when the photo changes and is null without a photo', () => {
  assert.equal(childPhotoKey({ id: 'c1', photoUpdatedAt: null }), null);
  assert.equal(childPhotoKey({ id: 'c1' }), null);
  assert.equal(childPhotoKey(null), null);
  assert.notEqual(
    childPhotoKey({ id: 'c1', photoUpdatedAt: '2026-12-01T00:00:00Z' }),
    childPhotoKey({ id: 'c1', photoUpdatedAt: '2026-12-01T00:00:01Z' }),
  );
});
