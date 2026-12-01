import { authorizationHeader } from '@/shared/api';
import { apiBaseUrl } from '@/shared/config';

import { parseIssuedCredential, type IssuedCredential } from '../model/credential';

/**
 * 서재의 자격증 모음(GET /v1/credentials). 부른 계정이 그 아이(학생) 몫으로 받은 것만 최근 순으로 온다.
 * 형식이 틀린 카드는 빼고 보여 준다.
 */
export async function listCredentials(owner: { childId?: string; tutorStudentId?: string }, signal?: AbortSignal): Promise<IssuedCredential[]> {
  const query = owner.childId ? `?childId=${encodeURIComponent(owner.childId)}`
    : owner.tutorStudentId ? `?tutorStudentId=${encodeURIComponent(owner.tutorStudentId)}` : '';
  const response = await fetch(`${apiBaseUrl}/v1/credentials${query}`, { signal, headers: { ...authorizationHeader() } });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body || body.ok === false) throw new Error(body?.failure?.safeDetail ?? '자격증을 불러오지 못했어요.');
  const list: unknown[] = Array.isArray(body.credentials) ? body.credentials : [];
  return list.map(parseIssuedCredential).filter((item): item is IssuedCredential => item !== null);
}
