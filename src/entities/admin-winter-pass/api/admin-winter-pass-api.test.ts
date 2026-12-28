import assert from 'node:assert/strict';
import test from 'node:test';

import { winterActionBody, winterLastDay, winterPassQuery } from './admin-winter-pass-api';

test('마지막 날은 1일 차에서 한 달 뒤 전날이다(달과 해를 넘겨도, 서버 plusMonths와 같다)', () => {
  assert.equal(winterLastDay('2027-01-04'), '2027-02-03');
  assert.equal(winterLastDay('2027-01-13'), '2027-02-12');
  assert.equal(winterLastDay('2026-12-30'), '2027-01-29');
  assert.equal(winterLastDay('2027-01-31'), '2027-02-27');
  assert.equal(winterLastDay('2027-01-29'), '2027-02-27');
  assert.equal(winterLastDay('2027-01-01'), '2027-01-31');
});

test('보호자 찾기는 검색어가 있을 때만 q를 붙인다', () => {
  assert.equal(winterPassQuery('  김  ', 2), 'page=2&q=%EA%B9%80');
  assert.equal(winterPassQuery(' ', 0), 'page=0');
});

test('주문 동작은 지금 상태와 그 동작에 필요한 값만 보낸다', () => {
  assert.deepEqual(winterActionBody('PAID', { action: 'SET_START', startsOn: '2027-01-10' }),
    { action: 'SET_START', expectedStatus: 'PAID', note: null, startsOn: '2027-01-10', product: null });
  assert.deepEqual(winterActionBody('PAID', { action: 'CHANGE_PRODUCT', product: 'BASIC' }),
    { action: 'CHANGE_PRODUCT', expectedStatus: 'PAID', note: null, startsOn: null, product: 'BASIC' });
  assert.deepEqual(winterActionBody('REFUND_REQUESTED', { action: 'REFUND', note: '환불 완료' }),
    { action: 'REFUND', expectedStatus: 'REFUND_REQUESTED', note: '환불 완료', startsOn: null, product: null });
  assert.equal(winterActionBody('PAID', { action: 'REFUND' }).note, null);
});
