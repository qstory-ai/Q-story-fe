import { apiBaseUrl } from '@/shared/config';
import { requestJson } from '@/shared/api';

/**
 * 관리자 회원 메일(BE adminmail, db/schema 166). 모두 승인 관리자만 부를 수 있다.
 * MARKETING은 마케팅 수신 동의 회원에게 홍보 메일을, ALL은 전체 회원에게 서비스 안내 메일을 보낸다.
 * 서버가 MARKETING 메일 제목 앞에 (광고)를 붙이고 아래에 수신 거부 방법을 적는다.
 */
export class AdminMailApiError extends Error {
  constructor(message: string, public readonly code?: string, public readonly status?: number) {
    super(message);
    this.name = 'AdminMailApiError';
  }
}

export type MailAudience = 'MARKETING' | 'ALL';
export type MailAudienceCounts = { marketing: number; all: number; mailEnabled: boolean };
export type WelcomeTemplate = { subject: string; body: string; enabled: boolean; imageDataUrl: string | null; updatedAt: string | null };
export type MailCampaign = {
  id: string; audience: MailAudience; subject: string; hasImage: boolean; recipientCount: number;
  sentCount: number; failedCount: number; status: 'SENDING' | 'DONE'; createdAt: string; finishedAt: string | null;
};

const options = (token: string) => ({ baseUrl: apiBaseUrl, token });

function form(fields: Record<string, string | number | boolean | null | undefined>, image?: File | null) {
  const body = new FormData();
  for (const [key, value] of Object.entries(fields)) if (value !== null && value !== undefined) body.append(key, String(value));
  if (image) body.append('image', image);
  return body;
}

export function fetchMailAudience(token: string, signal?: AbortSignal) {
  return requestJson<MailAudienceCounts, AdminMailApiError>(AdminMailApiError, '/v1/admin/mail/audience', { method: 'GET', signal, cache: 'no-store' }, options(token));
}

export function sendTestMail(token: string, input: { subject: string; body: string; audience: MailAudience; image?: File | null; useWelcomeImage?: boolean }) {
  return requestJson<{ sentTo: string }, AdminMailApiError>(AdminMailApiError, '/v1/admin/mail/test', {
    method: 'POST', body: form({ subject: input.subject, body: input.body, audience: input.audience, useWelcomeImage: input.useWelcomeImage ?? false }, input.image),
  }, options(token));
}

export function startMailCampaign(token: string, input: { subject: string; body: string; audience: MailAudience; confirmCount: number; image?: File | null }) {
  return requestJson<{ id: string; recipientCount: number }, AdminMailApiError>(AdminMailApiError, '/v1/admin/mail/campaigns', {
    method: 'POST', body: form({ subject: input.subject, body: input.body, audience: input.audience, confirmCount: input.confirmCount }, input.image),
  }, options(token));
}

export function listMailCampaigns(token: string, signal?: AbortSignal) {
  return requestJson<MailCampaign[], AdminMailApiError>(AdminMailApiError, '/v1/admin/mail/campaigns', { method: 'GET', signal, cache: 'no-store' }, options(token));
}

export function fetchWelcomeTemplate(token: string, signal?: AbortSignal) {
  return requestJson<WelcomeTemplate, AdminMailApiError>(AdminMailApiError, '/v1/admin/mail/templates/welcome', { method: 'GET', signal, cache: 'no-store' }, options(token));
}

export function saveWelcomeTemplate(token: string, input: { subject: string; body: string; enabled: boolean; image?: File | null; removeImage?: boolean }) {
  return requestJson<WelcomeTemplate, AdminMailApiError>(AdminMailApiError, '/v1/admin/mail/templates/welcome', {
    method: 'PUT', body: form({ subject: input.subject, body: input.body, enabled: input.enabled, removeImage: input.removeImage ?? false }, input.image),
  }, options(token));
}
