import type { AuthResponse } from '../api/auth-api';
import { createUserCache } from './cached-user';
import { createTokenStore, tokenOwner, type Storages } from './session';

/**
 * QA iframe 안 로그인을 바깥 QA 창에서 다룬다. storages는 shared/qa의 qaSandboxStorages()를 넘긴다.
 * iframe 안 앱은 처음 뜰 때 이 저장소에서 토큰과 사용자 요약을 읽으므로, iframe을 띄우기 전에 넣어 두면 로그인한 채로 열린다.
 */
export function qaSandboxSessionOwner(storages: Storages): { userId: string; role: string } | null {
  const token = createTokenStore(storages).get();
  return token ? tokenOwner(token) : null;
}

export function seedQaSandboxSession(storages: Storages, auth: AuthResponse): void {
  createTokenStore(storages).store(auth.token);
  createUserCache(storages).write(auth.token, auth.user);
}

export function clearQaSandboxSession(storages: Storages): void {
  createTokenStore(storages).clear();
  createUserCache(storages).clear();
}
