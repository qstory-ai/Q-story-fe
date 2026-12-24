import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isNotYetOpen, opensOnLabel } from './story-open-date';
import { unlockStateFor } from './story-unlock';

const SN = { opensAt: '2027-01-04T00:00:00+09:00' };
const BEFORE = new Date('2027-01-03T14:59:59Z');
const AT = new Date('2027-01-03T15:00:00Z');

test('공개 직전까지는 안 열린 것으로 보고 한국 날짜로 공개일을 단다', () => {
  assert.equal(isNotYetOpen(SN, BEFORE), true);
  assert.equal(opensOnLabel(SN, BEFORE), '1월 4일 공개');
});

test('공개 시각이 되면 바로 열린다', () => {
  assert.equal(isNotYetOpen(SN, AT), false);
  assert.equal(opensOnLabel(SN, AT), null);
});

test('공개일이 없거나 읽을 수 없으면 열린 것으로 본다', () => {
  assert.equal(isNotYetOpen({ opensAt: null }), false);
  assert.equal(isNotYetOpen({}), false);
  assert.equal(isNotYetOpen({ opensAt: 'soon' }), false);
});

test('이용권이 있어도 공개일 전에는 잠긴 카드다', () => {
  const story = { storyId: 'SN', requiresEntitlement: true, ...SN } as Parameters<typeof unlockStateFor>[0];
  const paid = { status: 'authenticated', user: { role: 'PARENT', grantsAccess: true } } as unknown as Parameters<typeof unlockStateFor>[1];
  assert.equal(unlockStateFor(story, paid, BEFORE), 'locked');
  assert.equal(unlockStateFor(story, paid, AT), 'unlocked-paid');
});
