/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { UserSummary } from '@/entities/auth';

import { myPageMenuItem, myPageNavItems } from './menu';

function user(role: UserSummary['role']): UserSummary {
  return { id: 'u1', loginId: 'qa', displayName: '민재', role } as UserSummary;
}

test('왼쪽 목록 맨 위는 마이페이지 홈이다(12-27 시안)', () => {
  const items = myPageNavItems(user('PARENT'));
  assert.deepEqual(items.map((item) => item.key), ['home', 'children', 'classes', 'account', 'subscription', 'settings', 'support']);
  assert.equal(items[0].label, '마이페이지 홈');
  assert.equal(items[0].path, '/mypage');
});

test('이용권 아이콘은 티켓, 아이 관리는 users-round다', () => {
  assert.equal(myPageMenuItem(user('PARENT'), 'subscription')?.icon, 'ticket');
  assert.equal(myPageMenuItem(user('PARENT'), 'children')?.icon, 'usersRound');
});

test('선생님 목록도 마이페이지 홈으로 시작한다', () => {
  const keys = myPageNavItems(user('TUTOR')).map((item) => item.key);
  assert.equal(keys[0], 'home');
  assert.ok(keys.includes('organization'));
});
