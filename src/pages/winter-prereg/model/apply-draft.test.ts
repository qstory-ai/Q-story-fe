import assert from 'node:assert/strict';
import test from 'node:test';

import { EMPTY_DRAFT, clearDraft, parseDraft, readDraft, writeDraft } from './apply-draft';

test('적어 둔 폼 값이 없거나 깨졌으면 빈 폼으로 시작한다', () => {
  assert.deepEqual(parseDraft(null), EMPTY_DRAFT);
  assert.deepEqual(parseDraft(''), EMPTY_DRAFT);
  assert.deepEqual(parseDraft('{oops'), EMPTY_DRAFT);
  assert.deepEqual(parseDraft('"text"'), EMPTY_DRAFT);
});

test('모양이 틀린 칸은 빈 값으로 둔다', () => {
  const draft = parseDraft(JSON.stringify({ email: 3, product: 'UNDECIDED', privacy: 'yes', mail: true, token: '', resendUntil: 'later' }));
  assert.equal(draft.email, '');
  assert.equal(draft.product, null);
  assert.equal(draft.privacy, false);
  assert.equal(draft.mail, true);
  assert.equal(draft.token, null);
  assert.equal(draft.resendUntil, null);
});

test('상세에 갔다 와도 이메일·인증·동의가 그대로 돌아온다', () => {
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
    const saved = {
      email: 'parent@example.com',
      product: 'PREMIUM' as const,
      privacy: true,
      mail: false,
      sentTo: 'parent@example.com',
      verifiedEmail: 'parent@example.com',
      token: 'verify-token',
      resendUntil: 1_767_000_000_000,
    };
    writeDraft('k', saved);
    assert.deepEqual(readDraft('k'), saved);
    clearDraft('k');
    assert.deepEqual(readDraft('k'), EMPTY_DRAFT);
  } finally {
    if (original) Object.defineProperty(globalThis, 'sessionStorage', original);
    else delete (globalThis as { sessionStorage?: unknown }).sessionStorage;
  }
});
