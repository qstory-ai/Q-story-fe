import assert from 'node:assert/strict';
import { test } from 'node:test';

import { QA_SAMPLE_GUEST_EMAIL, qaSampleApplication, qaSampleDraft, winterQaSample } from './qa-sample';

test('QA iframe 밖에서는 예시 모드가 꺼진다', () => {
  assert.equal(winterQaSample(false, null), null);
  assert.equal(winterQaSample(false, 'empty'), null);
});

test('QA iframe 안에서는 기본이 채운 폼이고 qaSample로 빈 폼·신청 없음을 고른다', () => {
  assert.deepEqual(winterQaSample(true, null), { empty: false, none: false });
  assert.deepEqual(winterQaSample(true, 'empty'), { empty: true, none: false });
  assert.deepEqual(winterQaSample(true, 'none'), { empty: false, none: true });
});

test('예시 폼은 이메일·이용권·동의를 채우고 인증은 받기 전으로 둔다', () => {
  const draft = qaSampleDraft({ empty: false, none: false }, QA_SAMPLE_GUEST_EMAIL);
  assert.equal(draft.email, QA_SAMPLE_GUEST_EMAIL);
  assert.equal(draft.product, 'BASIC');
  assert.equal(draft.privacy, true);
  assert.equal(draft.mail, true);
  assert.equal(draft.sentTo, null);
  assert.equal(draft.token, null);
  const empty = qaSampleDraft({ empty: true, none: false }, QA_SAMPLE_GUEST_EMAIL);
  assert.equal(empty.email, '');
  assert.equal(empty.product, null);
  assert.equal(empty.privacy, false);
});

test('예시 신청은 고른 값을 그대로 담는다', () => {
  const now = new Date('2027-01-02T00:00:00Z');
  const application = qaSampleApplication({ email: 'a@b.co', product: 'PREMIUM', mail: false, member: true, now });
  assert.equal(application.email, 'a@b.co');
  assert.equal(application.product, 'PREMIUM');
  assert.equal(application.purchaseMailOptIn, false);
  assert.equal(application.member, true);
  assert.equal(application.createdAt, now.toISOString());
});
