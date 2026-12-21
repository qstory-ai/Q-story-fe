/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { lastGeneratedArt, lastSceneArt } from './scene-art';

test('묶어 둔 그림 목록은 마지막 그림을 쓴다', () => {
  assert.equal(lastGeneratedArt({ p01: { uri: 'a.webp' }, p39: { uri: 'z.webp' } }), 'z.webp');
  assert.equal(lastGeneratedArt(undefined), null);
  assert.equal(lastGeneratedArt({}), null);
});

test('본문은 마지막 장면의 마지막 그림을 쓰고, 그림 없는 장면은 건너뛴다', () => {
  const scenes = [{ visuals: [{ assetId: 'p01' }] }, { visuals: [{ assetId: 'p38' }, { assetId: 'p39' }] }, { visuals: [] }];
  assert.equal(lastSceneArt(scenes, (id) => ({ uri: `${id}.webp` })), 'p39.webp');
  assert.equal(lastSceneArt([], () => ({ uri: 'x' })), null);
  assert.equal(lastSceneArt(scenes, () => null), null);
});
