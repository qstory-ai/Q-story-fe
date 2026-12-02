import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  DEFAULT_NARRATION_SPEED,
  loadNarrationSpeed,
  narrationSpeedRate,
  nextNarrationSpeed,
} from './narration-speed';

test('토끼는 지금까지의 0.9배, 거북이는 더 느린 0.7배', () => {
  assert.equal(narrationSpeedRate('rabbit'), 0.9);
  assert.equal(narrationSpeedRate('turtle'), 0.7);
});

test('속도 버튼은 토끼와 거북이 두 가지만 오간다', () => {
  assert.equal(nextNarrationSpeed('rabbit'), 'turtle');
  assert.equal(nextNarrationSpeed('turtle'), 'rabbit');
});

test('저장소가 없으면 토끼로 시작한다', () => {
  assert.equal(DEFAULT_NARRATION_SPEED, 'rabbit');
  assert.equal(loadNarrationSpeed(), 'rabbit');
});
