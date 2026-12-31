import assert from 'node:assert/strict';
import test from 'node:test';

import { coverCrop } from './cover-crop';

test('세로로 긴 그림은 focusY만큼 아래쪽을 남긴다', () => {
  // 시안 HOME-08 최근 표지: 308×227 칸에 4:5 그림, 세로 0.322~0.912 구간이 보인다.
  const crop = coverCrop({ width: 308, height: 227 }, { width: 800, height: 1000 }, 0.785);
  assert.ok(crop);
  assert.equal(crop.width, 308);
  assert.equal(crop.height, 385);
  assert.equal(crop.left, 0);
  assert.ok(Math.abs(-crop.top / crop.height - 0.322) < 0.005);
});

test('focusY 0.5는 cover처럼 가운데를 남긴다', () => {
  const crop = coverCrop({ width: 200, height: 100 }, { width: 100, height: 100 }, 0.5);
  assert.deepEqual(crop, { width: 200, height: 200, left: 0, top: -50 });
});

test('가로로 긴 그림은 가로 가운데를 남긴다', () => {
  const crop = coverCrop({ width: 100, height: 100 }, { width: 300, height: 100 }, 0.9);
  assert.deepEqual(crop, { width: 300, height: 100, left: -100, top: 0 });
});

test('크기를 모르면 null', () => {
  assert.equal(coverCrop({ width: 0, height: 100 }, { width: 10, height: 10 }, 0.5), null);
  assert.equal(coverCrop({ width: 10, height: 10 }, { width: 0, height: 0 }, 0.5), null);
});
