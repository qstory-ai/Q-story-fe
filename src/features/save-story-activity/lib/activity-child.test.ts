// @ts-nocheck
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { activityChildId } from './activity-child';

test('보호자가 아니면 저장할 아이가 없다', () => {
  assert.equal(activityChildId({ isParent: false, childIds: ['c1'], selectedChildId: 'c1' }), null);
});

test('주소의 아이가 내 아이면 그 아이를 쓴다', () => {
  assert.equal(activityChildId({ isParent: true, childIds: ['c1', 'c2'], selectedChildId: 'c1', requestedChildId: 'c2' }), 'c2');
});

test('주소의 아이를 찾지 못하면 다른 아이의 기록으로 저장하지 않는다', () => {
  assert.equal(activityChildId({ isParent: true, childIds: ['c1', 'c2'], selectedChildId: 'c1', requestedChildId: '남의-아이' }), null);
  assert.equal(activityChildId({ isParent: true, childIds: [], selectedChildId: 'c1', requestedChildId: 'c2' }), null);
});

test('주소에 아이가 없을 때만 선택된 아이를 쓴다', () => {
  assert.equal(activityChildId({ isParent: true, childIds: ['c1'], selectedChildId: 'c1' }), 'c1');
});

test('선택된 아이가 없거나 목록에 없으면 저장하지 않는다', () => {
  assert.equal(activityChildId({ isParent: true, childIds: ['c1'], selectedChildId: null }), null);
  assert.equal(activityChildId({ isParent: true, childIds: [], selectedChildId: 'c1' }), null);
});
