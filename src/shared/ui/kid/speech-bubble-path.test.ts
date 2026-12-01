import assert from 'node:assert/strict';
import { test } from 'node:test';

import { speechBubblePath, speechBubbleTailPx } from './speech-bubble-path';

const points = (d: string) => [...d.matchAll(/(?:[ML]|0 0 1) (-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])] as const);

test('꼬리가 곧은 변 안에 있으면 꼬리 밑변이 변 위에 놓인다', () => {
  const d = speechBubblePath(400, 200, 40, 0, 'left', { center: 100, half: 20, reach: 30 });
  assert.equal((d.match(/A 40 40/g) ?? []).length, 4);
  assert.ok(d.includes('L 0 120 L -30 100 L 0 80'));
});

test('꼬리가 모서리에 걸치면 모서리 곡선에서 꼬리 끝으로 접선을 긋는다', () => {
  // 기자단 지난 질문 말풍선처럼 한 줄짜리(높이 105)에 오른쪽 꼬리
  const r = 40;
  const d = speechBubblePath(780, 105, r, 0, 'right', { center: 56, half: 28.4, reach: 33.44 });
  const tip = [780 + 33.44, 56] as const;
  const list = points(d);
  const at = list.findIndex(([x, y]) => x === tip[0] && y === tip[1]);
  assert.ok(at > 0);
  // 꼬리 앞뒤 점은 모서리 원 위에 있고, 그 점에서 꼬리 끝으로 가는 선은 반지름과 직각이다.
  for (const [point, center] of [[list[at - 1], [740, 40]], [list[at + 1], [740, 65]]] as const) {
    assert.ok(Math.abs(Math.hypot(point[0] - center[0], point[1] - center[1]) - r) < 0.05);
    const dot = (point[0] - center[0]) * (tip[0] - point[0]) + (point[1] - center[1]) * (tip[1] - point[1]);
    assert.ok(Math.abs(dot) < 2);
  }
});

test('몸통과 꼬리가 끊기지 않고 한 선으로 닫힌다', () => {
  const d = speechBubblePath(300, 120, 48, 6, 'down', { center: 150, half: 29, reach: 34 });
  assert.ok(d.startsWith('M ') && d.endsWith('Z'));
  assert.equal((d.match(/M /g) ?? []).length, 1);
  assert.ok(points(d).some(([x, y]) => x === 150 && y === 117 + 34));
});

test('아래 꼬리는 왼쪽에서부터 잰 자리에 놓인다', () => {
  const d = speechBubblePath(600, 200, 40, 0, 'down', { center: 200, half: 20, reach: 30 });
  assert.ok(d.includes('L 220 200 L 200 230 L 180 200'));
});

test('꼬리가 변보다 길면 변 안으로 줄이고 가운데로 옮긴다', () => {
  const d = speechBubblePath(200, 50, 0, 0, 'right', { center: 10, half: 40, reach: 20 });
  assert.ok(d.includes('L 200 0 L 220 25 L 200 50'));
});

test("'center' 꼬리는 변 가운데에 둔다", () => {
  assert.deepEqual(speechBubbleTailPx({ side: 'down', at: 'center', width: 60, reach: 34 }, (v) => v * 2, 500, 200), { center: 250, half: 60, reach: 68 });
});
