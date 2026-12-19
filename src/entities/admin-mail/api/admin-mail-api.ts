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
/** teamAddress: 시험 메일을 팀 메일함으로 보낼 때 쓰는 주소(서버 설정). 없으면 null이고 팀 메일 선택지를 숨긴다. */
export type MailAudienceCounts = { marketing: number; all: number; mailEnabled: boolean; teamAddress: string | null };
/** 시험 메일 받는 곳. ME는 내 계정 주소, TEAM은 서버에 정해 둔 팀 메일 주소. 화면에서 주소를 직접 받지 않는다. */
export type TestTarget = 'ME' | 'TEAM';
/**
 * 가입 안내 메일에서 운영자가 고칠 수 있는 문구(BE WelcomeContent). 디자인과 이미지는 서버에 고정돼 있다.
 * 본문 칸은 빈 줄로 문단을 나누고 **굵게**는 보라색 굵은 글씨가 된다. {이름}은 받는 사람 이름이 된다.
 */
export type WelcomeContent = {
  subject: string; greetingTitle: string; intro: string; benefitsTitle: string;
  libraryTitle: string; libraryBody: string; buttonLabel: string; buttonUrl: string;
  reportTitle: string; reportBody: string; reportTip: string; reportCaption: string;
  worksTitle: string; worksBody: string; workLabel1: string; workLabel2: string; workLabel3: string; worksCaption: string;
  promoEnabled: boolean; promoEyebrow: string; promoTitle: string; promoBody: string;
  closingTitle: string; closingBody: string; signOff: string; signature: string;
  replyTo: string; unsubscribeUrl: string; businessInfo: string;
};
export type WelcomeTemplate = { content: WelcomeContent; enabled: boolean; updatedAt: string | null; defaults: WelcomeContent };
export type WelcomePreview = { subject: string; html: string };
/** body는 보낸 그대로의 본문. 이미지는 서버에 남지 않아 hasImage만 있다. */
export type MailCampaign = {
  id: string; audience: MailAudience; subject: string; body: string; hasImage: boolean; recipientCount: number;
  sentCount: number; failedCount: number; status: 'SENDING' | 'DONE'; createdAt: string; finishedAt: string | null;
};
/** 이름 붙여 저장해 둔 홍보·안내 메일 틀(BE 172-mail-saved-template). 이미지는 저장하지 않는다. */
export type MailSavedTemplate = { id: string; name: string; audience: MailAudience; subject: string; body: string; updatedAt: string };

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

export function sendTestMail(token: string, input: { subject: string; body: string; audience: MailAudience; target: TestTarget; image?: File | null }) {
  return requestJson<{ sentTo: string }, AdminMailApiError>(AdminMailApiError, '/v1/admin/mail/test', {
    method: 'POST', body: form({ subject: input.subject, body: input.body, audience: input.audience, target: input.target }, input.image),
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

export function listMailTemplates(token: string, signal?: AbortSignal) {
  return requestJson<MailSavedTemplate[], AdminMailApiError>(AdminMailApiError, '/v1/admin/mail/saved-templates', { method: 'GET', signal, cache: 'no-store' }, options(token));
}

/** 같은 이름(대소문자 무시)이 있으면 서버가 덮어쓴다. 저장 뒤 목록 전체를 돌려준다. */
export function saveMailTemplate(token: string, input: { name: string; audience: MailAudience; subject: string; body: string }) {
  return requestJson<MailSavedTemplate[], AdminMailApiError>(AdminMailApiError, '/v1/admin/mail/saved-templates', {
    method: 'POST', body: JSON.stringify(input),
  }, options(token));
}

export function deleteMailTemplate(token: string, id: string) {
  return requestJson<MailSavedTemplate[], AdminMailApiError>(AdminMailApiError, `/v1/admin/mail/saved-templates/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  }, options(token));
}

export function fetchWelcomeTemplate(token: string, signal?: AbortSignal) {
  return requestJson<WelcomeTemplate, AdminMailApiError>(AdminMailApiError, '/v1/admin/mail/templates/welcome', { method: 'GET', signal, cache: 'no-store' }, options(token));
}

export function saveWelcomeTemplate(token: string, input: { content: WelcomeContent; enabled: boolean }) {
  return requestJson<WelcomeTemplate, AdminMailApiError>(AdminMailApiError, '/v1/admin/mail/templates/welcome', {
    method: 'PUT', body: JSON.stringify({ content: input.content, enabled: input.enabled }),
  }, options(token));
}

/** marketing이 true면 마케팅 동의자에게 가는 판((광고)·할인 안내·수신 거부), false면 서비스 안내 판. 이미지는 data URL로 들어 있다. */
export function previewWelcomeMail(token: string, input: { content: WelcomeContent; marketing: boolean }, signal?: AbortSignal) {
  return requestJson<WelcomePreview, AdminMailApiError>(AdminMailApiError, '/v1/admin/mail/templates/welcome/preview', {
    method: 'POST', signal, body: JSON.stringify({ content: input.content, marketing: input.marketing }),
  }, options(token));
}

export function sendWelcomeTestMail(token: string, input: { content: WelcomeContent; marketing: boolean; target: TestTarget }) {
  return requestJson<{ sentTo: string }, AdminMailApiError>(AdminMailApiError, '/v1/admin/mail/templates/welcome/test', {
    method: 'POST', body: JSON.stringify({ content: input.content, marketing: input.marketing, target: input.target }),
  }, options(token));
}
