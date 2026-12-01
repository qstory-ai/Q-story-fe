import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bubbleTailCorners, bubbleTailGeometry, type BubbleTailSpec } from './bubble-tail';

test('꼬리가 곧은 변 안에 있으면 모서리를 그대로 둔다', () => {
  assert.deepEqual(bubbleTailCorners('left', 30, 40, 45, 200), { borderTopLeftRadius: 30, borderBottomLeftRadius: 30 });
});

test('꼬리가 모서리에 걸치면 꼬리가 시작하는 곳까지만 둥글린다', () => {
  assert.deepEqual(bubbleTailCorners('right', 25, 14, 45, 70), { borderTopRightRadius: 14, borderBottomRightRadius: 11 });
});

test('꼬리가 변을 넘으면 그쪽 모서리는 각지게 한다', () => {
  assert.deepEqual(bubbleTailCorners('down', 30, 10, 60, 50), { borderBottomLeftRadius: 10, borderBottomRightRadius: 0 });
});

test('크기를 재기 전에는 꼬리 뒤쪽 모서리를 그대로 둔다', () => {
  assert.deepEqual(bubbleTailCorners('left', 30, 40, 45, null), { borderTopLeftRadius: 30, borderBottomLeftRadius: 30 });
});

test('꼬리 선이 바깥 테두리를 지나는 구간은 밑변보다 좁다', () => {
  // 기자단 인물 말풍선의 왼쪽 꼬리(밑변 68, 꼭짓점까지 40, 테두리 밖으로 34)
  const spec: BubbleTailSpec = { side: 'left', offset: 60, reach: 34, depth: 44.94, along: 72.57, tip: 3, gap: 1.94, cross: 2.29 };
  const g = bubbleTailGeometry(spec, (v) => v, 0);
  assert.ok(Math.abs(g.length - 68 * (34 / 40)) < 0.1);
  assert.ok(Math.abs(g.start - (60 + 34 - 34 * (34 / 40))) < 0.1);
  assert.deepEqual(g.image, { width: 44.94, height: 72.57, left: -37, top: 57.71 });
});
