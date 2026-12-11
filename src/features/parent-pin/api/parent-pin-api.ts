import { apiBaseUrl } from '@/shared/config';
import { requestJson, type PublicRequestOptions } from '@/shared/api';

/**
 * 부모 리포트 비밀번호(계정마다 숫자 6자리). BE /v1/me/parent-pin.
 * 화면 잠금이다. 리포트 API는 여전히 로그인 토큰만 본다.
 * - 5번 틀리면 5분 잠김(429 RATE_LIMITED). remaining은 4부터 1까지 온다.
 * - 지우기(잊었을 때)는 계정 비밀번호로 확인한다. 소셜 계정은 다시 로그인한 뒤 10분 안이면 비밀번호 없이 된다(403 FORBIDDEN).
 */
export class ParentPinApiError extends Error {
  constructor(
    message: string,
    public readonly code?: string,
    public readonly status?: number,
  ) {
    super(message);
  }
}

export type ParentPinCheck = { verified: true } | { verified: false; remaining?: number };

function request<T>(init: RequestInit & { path?: string }, token: string, options: PublicRequestOptions = {}): Promise<T> {
  const { path = '', ...rest } = init;
  return requestJson(ParentPinApiError, `/v1/me/parent-pin${path}`, rest, { baseUrl: apiBaseUrl, ...options, token });
}

export async function getParentPinStatus(token: string, options?: PublicRequestOptions): Promise<{ set: boolean }> {
  const reply = await request<{ set?: unknown }>({ method: 'GET' }, token, options);
  return { set: reply.set === true };
}

export function setParentPin(token: string, pin: string, currentPin: string | null = null, options?: PublicRequestOptions): Promise<{ set: true }> {
  return request({ method: 'PUT', body: JSON.stringify({ pin, currentPin }) }, token, options);
}

export async function verifyParentPin(token: string, pin: string, options?: PublicRequestOptions): Promise<ParentPinCheck> {
  const reply = await request<{ verified?: unknown; remaining?: unknown }>(
    { path: '/verify', method: 'POST', body: JSON.stringify({ pin }) },
    token,
    options,
  );
  if (reply.verified === true) return { verified: true };
  return { verified: false, remaining: typeof reply.remaining === 'number' ? reply.remaining : undefined };
}

export function clearParentPin(token: string, password: string | null, options?: PublicRequestOptions): Promise<{ set: false }> {
  return request({ method: 'DELETE', body: JSON.stringify({ password }) }, token, options);
}
