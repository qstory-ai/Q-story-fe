import { apiBaseUrl } from '@/shared/config';
import { requestJson } from '@/shared/api';

import type { GuardianContact } from '../model/guardian-contacts';

export class GuardianContactApiError extends Error {
  constructor(
    message: string,
    public readonly code?: string,
    public readonly status?: number,
  ) {
    super(message);
  }
}

/** 최근 30일 체험 보호자 연락처(STAFF만). 최신순. */
export function listGuardianContacts(token: string): Promise<GuardianContact[]> {
  return requestJson(
    GuardianContactApiError,
    '/v1/admin/trial-guardian-contacts',
    { method: 'GET' },
    { baseUrl: apiBaseUrl, token },
  );
}

/** 문자를 보냈다고 표시한다. sent=false면 표시를 지운다. */
export function markGuardianContactsSent(token: string, ids: string[], sent: boolean): Promise<{ updated: number }> {
  return requestJson(
    GuardianContactApiError,
    '/v1/admin/trial-guardian-contacts/sent',
    { method: 'POST', body: JSON.stringify({ ids, sent }) },
    { baseUrl: apiBaseUrl, token },
  );
}
