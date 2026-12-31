import assert from 'node:assert/strict';
import test from 'node:test';

import { childIdsInClass, claimJoinFailure, isClassCode, normalizeClassCode, phoneCheckFailure, rosterSeats } from './join-flow';

class FakeApiError extends Error {
  constructor(
    message: string,
    public readonly code?: string,
  ) {
    super(message);
  }
}

test('띄어 적거나 소문자로 적은 반 코드를 같은 코드로 본다', () => {
  assert.equal(normalizeClassCode(' hs - 4827 '), 'HS4827');
  assert.equal(isClassCode('HS4827'), true);
  assert.equal(isClassCode('HS4'), false);
});

test('새 서버는 출석 번호 순서로, 옛 서버는 목록 순서로 자리를 만든다', () => {
  assert.deepEqual(
    rosterSeats([
      { id: 'b', name: '이준', number: 2, hasPhoneLast4: false },
      { id: 'a', name: '김서연', number: 1, hasPhoneLast4: true },
    ]).map(({ id, number, needsPhoneLast4 }) => ({ id, number, needsPhoneLast4 })),
    [
      { id: 'a', number: 1, needsPhoneLast4: true },
      { id: 'b', number: 2, needsPhoneLast4: false },
    ],
  );
  assert.deepEqual(
    rosterSeats([{ id: 'x', name: '박하준', phoneLast4: '1234' }]).map(({ number, needsPhoneLast4 }) => ({ number, needsPhoneLast4 })),
    [{ number: 1, needsPhoneLast4: false }],
  );
});

test('뒷자리 불일치와 잠금을 구분한다', () => {
  assert.deepEqual(phoneCheckFailure(new FakeApiError('선생님이 등록한 번호와 달라요. 2번 더 시도할 수 있어요.', 'PHONE_LAST4_MISMATCH')), {
    kind: 'mismatch',
    message: '선생님이 등록한 번호와 달라요. 2번 더 시도할 수 있어요.',
  });
  assert.equal(phoneCheckFailure(new FakeApiError('잠김', 'PHONE_LAST4_LOCKED'))?.kind, 'locked');
  assert.equal(phoneCheckFailure(new FakeApiError('다른 오류', 'CLASS_NOT_FOUND')), null);
  assert.equal(phoneCheckFailure('문자열'), null);
});

test('체험 QR 연결 실패 중 이미 쓴 QR과 반에 이미 있는 프로필을 가린다', () => {
  assert.equal(claimJoinFailure(Object.assign(new Error('x'), { code: 'NOT_FOUND', status: 404 }), true), 'used-claim');
  assert.equal(claimJoinFailure(Object.assign(new Error('x'), { code: 'NOT_FOUND', status: 404 }), false), null);
  assert.equal(claimJoinFailure(Object.assign(new Error('x'), { code: 'DUPLICATE_CHILD_LINK', status: 409 }), true), 'duplicate-child');
  assert.equal(claimJoinFailure(Object.assign(new Error('x'), { code: 'INVALID_JOIN_CODE', status: 400 }), true), null);
  assert.equal(claimJoinFailure(null, true), null);
});

test('이미 이 반에 있는 아이 프로필을 반 이름·기관과 이름으로 찾는다', () => {
  const children = [
    { id: 'c1', name: '강소윤' },
    { id: 'c2', name: '강 채윤' },
    { id: 'c3', name: '민서' },
  ];
  const memberships = [
    { studentName: '강소윤', className: '송파 반', organizationName: '도서관' },
    { studentName: '강채윤', className: '다른 반', organizationName: '도서관' },
    { studentName: '민서', className: '송파 반', organizationName: null },
  ];
  assert.deepEqual([...childIdsInClass(children, memberships, { className: '송파 반', organizationName: '도서관' })], ['c1']);
  assert.deepEqual([...childIdsInClass(children, [], { className: '송파 반', organizationName: '도서관' })], []);
});
