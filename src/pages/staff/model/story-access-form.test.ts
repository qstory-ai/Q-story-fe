import assert from 'node:assert/strict';
import test from 'node:test';

import { describeStoryAccess, isoToKstInput, kstInputToIso } from './story-access-form';

test('한국 시간 입력을 +09:00 ISO로 바꾼다', () => {
  assert.equal(kstInputToIso('2027-01-04 00:00'), '2027-01-04T00:00:00+09:00');
  assert.equal(kstInputToIso('2027-01-11'), '2027-01-11T00:00:00+09:00');
  assert.equal(kstInputToIso(' 2027-01-18 9:30 '), '2027-01-18T09:30:00+09:00');
});

test('빈 칸은 지금 열기(null), 틀린 형식과 없는 날짜는 undefined', () => {
  assert.equal(kstInputToIso(''), null);
  assert.equal(kstInputToIso('   '), null);
  assert.equal(kstInputToIso('1월 4일'), undefined);
  assert.equal(kstInputToIso('2027-02-30 00:00'), undefined);
  assert.equal(kstInputToIso('2027-01-04 24:00'), undefined);
});

test('서버 값은 오프셋과 상관없이 한국 시간 입력칸으로 돌아온다', () => {
  assert.equal(isoToKstInput('2027-01-03T15:00:00Z'), '2027-01-04 00:00');
  assert.equal(isoToKstInput('2027-01-04T00:00:00+09:00'), '2027-01-04 00:00');
  assert.equal(isoToKstInput(null), '');
});

test('요약은 공개 전이면 날짜를, 지났거나 없으면 공개 중을 보여 준다', () => {
  const now = new Date('2026-12-24T00:00:00Z');
  assert.equal(
    describeStoryAccess({ requiresEntitlement: true, opensAt: '2027-01-03T15:00:00Z' }, now),
    '1월 4일 0시 공개 예정 · 이용권 전용',
  );
  assert.equal(describeStoryAccess({ requiresEntitlement: false, opensAt: null }, now), '공개 중 · 누구나');
  assert.equal(
    describeStoryAccess({ requiresEntitlement: true, opensAt: '2026-12-01T00:00:00+09:00' }, now),
    '공개 중 · 이용권 전용',
  );
});
