// @ts-nocheck
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { kidBorder, kidPx, kidScale, KID_SCALE_MAX, KID_SCALE_MIN } from './kid-scale';

test('시안 캔버스 크기에서는 그대로다', () => {
  assert.equal(kidScale(1920, 1080), 1);
  assert.equal(kidPx(88, 1), 88);
});

test('가로와 세로 가운데 더 빡빡한 쪽을 따른다', () => {
  assert.equal(kidScale(1280, 800), 1280 / 1920);
  assert.equal(kidScale(1920, 540), 0.5);
});

test('아주 작은 화면과 아주 큰 화면에서는 한계에서 멈춘다', () => {
  assert.equal(kidScale(390, 844), KID_SCALE_MIN);
  assert.equal(kidScale(3840, 2160), KID_SCALE_MAX);
});

test('크기를 모르면 1로 둔다', () => {
  assert.equal(kidScale(0, 0), 1);
});

test('가로 활동은 QA 도구를 제외한 낮은 영역에도 캔버스가 들어간다', () => {
  for (const [width, height] of [[1366, 658], [1024, 538], [1280, 370]]) {
    const scale = kidScale(width, height, true);
    assert.ok(1080 * scale <= height + 0.01);
    assert.ok(1920 * scale <= width + 0.01);
  }
  assert.equal(kidScale(390, 844), KID_SCALE_MIN);
});

test('테두리는 1.5px 아래로 내려가지 않는다', () => {
  assert.equal(kidBorder(3, 0.45), 1.5);
  assert.equal(kidBorder(6, 0.5), 3);
});
