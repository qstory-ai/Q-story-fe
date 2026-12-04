import assert from 'node:assert/strict';
import { test } from 'node:test';

import { TRANSCRIPT_STALL_MS, createTranscriptStallTimer } from './transcript-stall';

function fakeClock() {
  let now = 0;
  let seq = 0;
  const timers = new Map<number, { at: number; fn: () => void }>();
  return {
    clock: {
      setTimeout: (fn: () => void, ms: number) => { seq += 1; timers.set(seq, { at: now + ms, fn }); return seq; },
      clearTimeout: (handle: unknown) => { timers.delete(handle as number); },
    },
    advance(ms: number) {
      now += ms;
      for (const [id, timer] of [...timers.entries()].sort((a, b) => a[1].at - b[1].at)) {
        if (timer.at <= now) { timers.delete(id); timer.fn(); }
      }
    },
  };
}

test('받아 적은 글이 4초 동안 그대로면 말이 끝난 것으로 본다', () => {
  const { clock, advance } = fakeClock();
  let stalls = 0;
  const timer = createTranscriptStallTimer(() => { stalls += 1; }, TRANSCRIPT_STALL_MS, clock);
  timer.update('바다로');
  advance(1_000);
  timer.update('바다로 여행');
  advance(3_900);
  assert.equal(stalls, 0);
  advance(100);
  assert.equal(stalls, 1);
  advance(10_000);
  assert.equal(stalls, 1);
});

test('빈 글이나 같은 글이 다시 와도 기다림을 새로 시작하지 않는다', () => {
  const { clock, advance } = fakeClock();
  let stalls = 0;
  const timer = createTranscriptStallTimer(() => { stalls += 1; }, TRANSCRIPT_STALL_MS, clock);
  timer.update('');
  advance(10_000);
  assert.equal(stalls, 0);
  timer.update('바다');
  advance(2_000);
  timer.update('바다 ');
  advance(2_000);
  assert.equal(stalls, 1);
});

test('취소하면 부르지 않는다', () => {
  const { clock, advance } = fakeClock();
  let stalls = 0;
  const timer = createTranscriptStallTimer(() => { stalls += 1; }, TRANSCRIPT_STALL_MS, clock);
  timer.update('바다');
  timer.cancel();
  advance(10_000);
  assert.equal(stalls, 0);
});
