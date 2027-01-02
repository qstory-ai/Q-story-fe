import assert from 'node:assert/strict';
import test from 'node:test';

import type { WinterPreregApplication } from '@/entities/winter-prereg';

import {
  GUEST_DONE_KEY,
  GUEST_DONE_TTL_MS,
  clearGuestDone,
  guestDoneUntil,
  parseGuestDone,
  readGuestDone,
  updateGuestDoneApplication,
  writeGuestDone,
} from './guest-done';

const application = { email: 'parent@example.com', product: 'BASIC', purchaseMailOptIn: true } as WinterPreregApplication;
const NOW = Date.parse('2027-01-02T10:00:00+09:00');

function withStorage(run: (store: Map<string, string>) => void) {
  const store = new Map<string, string>();
  const original = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    },
  });
  try {
    run(store);
  } finally {
    if (original) Object.defineProperty(globalThis, 'sessionStorage', original);
    else delete (globalThis as { sessionStorage?: unknown }).sessionStorage;
  }
}

test('기억 시간은 열쇠 만료와 30분 중 빠른 쪽이다', () => {
  assert.equal(guestDoneUntil(NOW), NOW + GUEST_DONE_TTL_MS);
  assert.equal(guestDoneUntil(NOW, new Date(NOW + 10 * 60 * 1000).toISOString()), NOW + 10 * 60 * 1000);
  assert.equal(guestDoneUntil(NOW, new Date(NOW + 2 * GUEST_DONE_TTL_MS).toISOString()), NOW + GUEST_DONE_TTL_MS);
  assert.equal(guestDoneUntil(NOW, 'later'), NOW + GUEST_DONE_TTL_MS);
});

test('깨졌거나 지났거나 너무 먼 값은 버린다', () => {
  assert.equal(parseGuestDone(null, NOW), null);
  assert.equal(parseGuestDone('{oops', NOW), null);
  assert.equal(parseGuestDone(JSON.stringify({ application, guestKey: 'k', until: NOW - 1 }), NOW), null);
  assert.equal(parseGuestDone(JSON.stringify({ application, guestKey: 'k', until: NOW + GUEST_DONE_TTL_MS + 1 }), NOW), null);
  assert.equal(parseGuestDone(JSON.stringify({ application: { email: 3 }, until: NOW + 1000 }), NOW), null);
});

test('같은 탭에서는 30분 동안 다시 꺼내고, 취소하면 지운다', () => {
  withStorage((store) => {
    writeGuestDone({ application, guestKey: 'key-1', until: NOW + 1000 });
    assert.deepEqual(readGuestDone(NOW), { application, guestKey: 'key-1', until: NOW + 1000 });

    const next = { ...application, purchaseMailOptIn: false };
    updateGuestDoneApplication(next, NOW);
    assert.equal(readGuestDone(NOW)?.application.purchaseMailOptIn, false);
    assert.equal(readGuestDone(NOW)?.until, NOW + 1000);

    assert.equal(readGuestDone(NOW + 2000), null);
    assert.equal(store.has(GUEST_DONE_KEY), false);

    writeGuestDone({ application, guestKey: null, until: NOW + 1000 });
    assert.equal(readGuestDone(NOW)?.guestKey, null);
    clearGuestDone();
    assert.equal(readGuestDone(NOW), null);
  });
});
