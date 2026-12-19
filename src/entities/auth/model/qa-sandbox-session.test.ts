import assert from 'node:assert/strict';
import { test } from 'node:test';

import { qaSandboxAuth, qaSandboxStorages } from '@/shared/qa';
import type { UserSummary } from '../api/auth-api';
import { createUserCache } from './cached-user';
import { clearQaSandboxSession, qaSandboxSessionOwner, seedQaSandboxSession } from './qa-sandbox-session';

function base64url(value: string): string {
  return Buffer.from(value, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function jwt(claims: Record<string, unknown>): string {
  return `${base64url(JSON.stringify({ alg: 'HS256' }))}.${base64url(JSON.stringify(claims))}.sig`;
}

const user = { id: 'u-parent', role: 'PARENT', displayName: 'QA 보호자', organizationId: null, subscriptionStatus: 'NONE', grantsAccess: true } as unknown as UserSummary;

test('QA 창이 넣은 테스트 계정 로그인을 iframe 저장소에서 읽고 지운다', () => {
  const host = {} as Window;
  const storages = qaSandboxStorages(host);
  assert.equal(qaSandboxSessionOwner(storages), null);

  const token = jwt({ sub: 'u-parent', role: 'PARENT', rm: false, exp: 4_000_000_000 });
  seedQaSandboxSession(storages, { token, user });
  // 로그인 유지가 아닌 토큰이라 탭 저장소 쪽 Map에 들어간다.
  assert.equal(qaSandboxAuth(host).session.size, 2);
  assert.equal(qaSandboxAuth(host).local.size, 0);
  assert.deepEqual(qaSandboxSessionOwner(storages), { userId: 'u-parent', role: 'PARENT' });
  assert.equal(createUserCache(storages).read(token)?.displayName, 'QA 보호자');

  // 체험 기록 같은 다른 값은 남기고 로그인만 지운다.
  qaSandboxAuth(host).local.set('qstory.trial', 'keep');
  clearQaSandboxSession(storages);
  assert.equal(qaSandboxSessionOwner(storages), null);
  assert.equal(qaSandboxAuth(host).session.size, 0);
  assert.equal(qaSandboxAuth(host).local.get('qstory.trial'), 'keep');
});
