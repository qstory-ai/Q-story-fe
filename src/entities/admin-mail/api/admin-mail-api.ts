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

/** WINTER_PREREG_PURCHASE: 겨울방학 모험대 사전신청 때 구매 안내 메일 받기를 고른 분(비회원 포함, 이미 산 분은 뺌). 메일 전용이다. */
/** MARKETING_NOT_PREREG: 마케팅 수신 동의 회원 중 이번 모험대 사전신청을 아직 안 한 분(사전신청 오픈 안내용). 메일 전용이다. */
export type MailAudience = 'MARKETING' | 'ALL' | 'WINTER_PREREG_PURCHASE' | 'MARKETING_NOT_PREREG';
/** teamAddress: 시험 메일을 팀 메일함으로 보낼 때 쓰는 주소(서버 설정). 없으면 null이고 팀 메일 선택지를 숨긴다. */
export type MailAudienceCounts = { marketing: number; all: number; mailEnabled: boolean; teamAddress: string | null; winterPrereg?: number; marketingNotPrereg?: number };
/** 시험 메일 받는 곳. ME는 내 계정 주소, TEAM은 서버에 정해 둔 팀 메일 주소. 화면에서 주소를 직접 받지 않는다. */
export type TestTarget = 'ME' | 'TEAM';
/**
 * 가입 안내 메일에서 운영자가 고칠 수 있는 문구(BE WelcomeContent). 디자인은 서버에 고정돼 있고, 그림 여섯 자리는 올린 사진으로 바꾸거나 숨길 수 있다.
 * 본문 칸은 빈 줄로 문단을 나누고 **굵게**는 보라색 굵은 글씨가 된다. {이름}은 받는 사람 이름이 된다.
 */
export type WelcomeContent = {
  subject: string; greetingTitle: string; intro: string; benefitsTitle: string;
  /** 인사 본문 아래 그림 자리와 그 아래 본문. 인사는 가운데 정렬이다. */
  greetingImage: string; introAfter: string;
  libraryTitle: string; libraryBody: string; buttonLabel: string; buttonUrl: string;
  reportTitle: string; reportBody: string; reportTip: string; reportCaption: string;
  worksTitle: string; worksBody: string; workLabel1: string; workLabel2: string; workLabel3: string; worksCaption: string;
  closingTitle: string; closingBody: string; signOff: string; signature: string;
  replyTo: string; unsubscribeUrl: string; businessInfo: string;
  /** 그림 자리. 빈 값은 시안 그림, 'none'은 숨김, 그 밖은 올린 사진 키. */
  heroImage: string; reportImage: string; workImage1: string; workImage2: string; workImage3: string;
  /** 섹션 사이 추가 칸. 비우면 안 나온다. 본문 칸과 같은 규칙. */
  blockTop: string; blockAfterGreeting: string; blockAfterLibrary: string; blockAfterReport: string; blockAfterWorks: string; blockAfterClosing: string;
  blockAfterLogo: string; blockAfterBenefitsTitle: string; blockAfterEvent: string; blockBeforeClosing: string; blockBeforeSignature: string;
};
/** 이벤트 안내 블록(BE MailEvent.Block). schedule은 "월 / 새 그림책을 읽어요"처럼 짧은 이름과 글 목록. icon은 '', 'snow', 올린 사진 키. */
export type MailEventScheduleItem = { label: string; text: string };
export type MailEventBlock = { eyebrow: string; title: string; intro: string; schedule: MailEventScheduleItem[]; outro: string; icon: string };
/** 티켓 안 흰 카드의 가격표 한 줄. 예: 기본형 / 5,000원 할인 / 24,900원 / 19,900원. discount와 list는 비워도 된다. */
export type MailEventPrice = { name: string; discount: string; list: string; sale: string };
/** 티켓 안 흰 카드의 기간 한 줄. 예: 사전 신청 기간 / 12월 28일~1월 3일. */
export type MailEventPeriod = { label: string; value: string };
/**
 * 단계 하나. endsAt이 없으면 다음 단계 시작(마지막 단계면 이벤트 끝)까지. 버튼 글자와 링크가 둘 다 비면 버튼 없이 나간다.
 * badge는 인사 본문 아래 분홍 강조 한 줄, prices와 periods는 티켓 안 흰 카드다. 예전 이벤트는 셋이 없을 수 있어 선택으로 둔다.
 */
export type MailEventPhase = {
  name: string; startsAt: string; endsAt: string | null; notice: string; buttonLabel: string; buttonUrl: string;
  badge?: string; prices?: MailEventPrice[]; periods?: MailEventPeriod[];
};
/**
 * 메일 이벤트(BE 174-mail-event). 마케팅 동의 보호자가 진행 중인 이벤트 기간에 가입하면 가입 안내 메일에 이 블록과 지금 단계 안내가 붙는다.
 * 진행 중: 켜져 있고, 기간 안이고, 지금 시각에 맞는 단계가 있을 때. 여럿이면 시작이 가장 늦은 이벤트를 쓴다.
 */
export type MailEvent = {
  id: string; code: string; name: string; enabled: boolean; startsAt: string; endsAt: string;
  block: MailEventBlock; phases: MailEventPhase[]; createdAt: string; updatedAt: string;
};
export type MailEventInput = Omit<MailEvent, 'id' | 'createdAt' | 'updatedAt'>;
/** 메일에 쓰인(또는 쓰일) 이벤트와 단계. phase는 0부터. */
export type WelcomeEventRef = { eventId: string; code: string; name: string; phase: number; phaseName: string };
/** activeEventNow: 지금 마케팅 동의 보호자가 가입하면 붙는 이벤트와 단계. 없으면 동의자도 기본판을 받는다. */
export type WelcomeTemplate = {
  content: WelcomeContent; enabled: boolean; updatedAt: string | null; defaults: WelcomeContent; activeEventNow?: WelcomeEventRef | null;
};
/** event: 미리보기에 그린 이벤트와 단계. 기본판이면 null. */
export type WelcomePreview = { subject: string; html: string; event?: WelcomeEventRef | null };
/**
 * 미리보기와 시험 메일에서 고르는 판. BASIC은 광고 없는 기본판, EVENT는 그 이벤트의 phase 단계 광고판.
 * 꺼진 이벤트도 고를 수 있다. 켜기 전에 확인하려는 것이다.
 */
export type WelcomeEdition = { kind: 'BASIC' } | { kind: 'EVENT'; eventId: string; phase: number };
/** body는 보낸 그대로의 본문. 이미지는 서버에 남지 않아 hasImage만 있다. */
export type MailCampaign = {
  id: string; audience: MailAudience; subject: string; body: string; hasImage: boolean; recipientCount: number;
  sentCount: number; failedCount: number; status: 'SENDING' | 'DONE'; createdAt: string; finishedAt: string | null;
};
/** 이름 붙여 저장해 둔 홍보·안내 메일 틀(BE 172-mail-saved-template). 이미지는 저장하지 않는다. */
export type MailSavedTemplate = { id: string; name: string; audience: MailAudience; subject: string; body: string; updatedAt: string };

/** 메일 본문에 넣으려고 올린 사진(BE 175-mail-image). 파일은 fetchMailPhoto로 따로 받는다. */
export type MailPhoto = {
  key: string; name: string; contentType: string; sizeBytes: number; width: number | null; height: number | null; createdAt: string;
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

/**
 * 메일 한 통 보낸 기록(BE 207 mail_send_log). 서버는 받는 주소를 저장하지 않고 계정·사전신청 id만 남긴다.
 * email은 그 계정이나 신청에 지금 있는 주소이고, 둘 다 없으면(팀 주소 시험 메일 등) null이다.
 */
export type MailSendLogEntry = {
  id: number; sentAt: string; subject: string; status: 'SENT' | 'FAILED'; error: string | null;
  userId: string | null; userName: string | null; email: string | null; preregId: string | null;
};

/**
 * 최근 200통. query에 이메일이나 아이디를 넣으면 그 사람에게 간 메일만 온다.
 * 이메일이 주소(접속 기록)에 남지 않도록 POST 본문으로 보낸다.
 */
export function listMailSendLog(token: string, query: string, signal?: AbortSignal) {
  return requestJson<MailSendLogEntry[], AdminMailApiError>(AdminMailApiError, '/v1/admin/mail/send-log', {
    method: 'POST', signal, cache: 'no-store', body: JSON.stringify({ q: query.trim() }),
  }, options(token));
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

function editionFields(edition: WelcomeEdition) {
  // marketing은 이벤트를 고르지 않았을 때 서버가 쓰는 예전 칸이다. 기본판이면 false라 광고 없이 그린다.
  return edition.kind === 'EVENT' ? { eventId: edition.eventId, phase: edition.phase, marketing: true } : { marketing: false };
}

/** 고른 판으로 그린 메일. 이미지는 data URL로 들어 있다. 이벤트 내용은 저장된 것으로 그린다. */
export function previewWelcomeMail(token: string, input: { content: WelcomeContent; edition: WelcomeEdition }, signal?: AbortSignal) {
  return requestJson<WelcomePreview, AdminMailApiError>(AdminMailApiError, '/v1/admin/mail/templates/welcome/preview', {
    method: 'POST', signal, body: JSON.stringify({ content: input.content, ...editionFields(input.edition) }),
  }, options(token));
}

export function sendWelcomeTestMail(token: string, input: { content: WelcomeContent; edition: WelcomeEdition; target: TestTarget }) {
  return requestJson<{ sentTo: string }, AdminMailApiError>(AdminMailApiError, '/v1/admin/mail/templates/welcome/test', {
    method: 'POST', body: JSON.stringify({ content: input.content, ...editionFields(input.edition), target: input.target }),
  }, options(token));
}

export function listMailEvents(token: string, signal?: AbortSignal) {
  return requestJson<MailEvent[], AdminMailApiError>(AdminMailApiError, '/v1/admin/mail/events', { method: 'GET', signal, cache: 'no-store' }, options(token));
}

/** 같은 코드가 있으면 409. 시각은 ISO-8601(예: 2026-12-27T15:00:00.000Z)로 보낸다. */
export function createMailEvent(token: string, input: MailEventInput) {
  return requestJson<MailEvent, AdminMailApiError>(AdminMailApiError, '/v1/admin/mail/events', {
    method: 'POST', body: JSON.stringify(input),
  }, options(token));
}

export function updateMailEvent(token: string, id: string, input: MailEventInput) {
  return requestJson<MailEvent, AdminMailApiError>(AdminMailApiError, `/v1/admin/mail/events/${encodeURIComponent(id)}`, {
    method: 'PUT', body: JSON.stringify(input),
  }, options(token));
}

export function setMailEventEnabled(token: string, id: string, enabled: boolean) {
  return requestJson<MailEvent, AdminMailApiError>(AdminMailApiError, `/v1/admin/mail/events/${encodeURIComponent(id)}/enabled`, {
    method: 'PUT', body: JSON.stringify({ enabled }),
  }, options(token));
}

export function listMailPhotos(token: string, signal?: AbortSignal) {
  return requestJson<MailPhoto[], AdminMailApiError>(AdminMailApiError, '/v1/admin/mail/photos', { method: 'GET', signal, cache: 'no-store' }, options(token));
}

/** PNG·JPG·GIF 2MB까지. 돌려준 key를 본문에 [사진:key]로 쓴다. */
export function uploadMailPhoto(token: string, file: File, name?: string) {
  const body = new FormData();
  body.append('file', file);
  if (name?.trim()) body.append('name', name.trim());
  return requestJson<MailPhoto, AdminMailApiError>(AdminMailApiError, '/v1/admin/mail/photos', { method: 'POST', body }, options(token));
}

/** 사진 파일. 주소도 로그인 토큰이 있어야 열려서 fetch로 받아 blob으로 돌려준다. */
export async function fetchMailPhoto(token: string, key: string, signal?: AbortSignal) {
  const response = await fetch(`${apiBaseUrl}/v1/admin/mail/photos/${encodeURIComponent(key)}`, {
    headers: { Authorization: `Bearer ${token}` }, signal,
  });
  if (!response.ok) throw new AdminMailApiError('사진을 불러오지 못했어요.', undefined, response.status);
  return response.blob();
}

/** 자동 메일 자리표시(BE SystemMail.Token). name은 중괄호 없이, required면 제목이나 본문에 꼭 있어야 한다. */
export type SystemMailToken = { name: string; description: string; required: boolean; sample: string };
/** HTML 자동 메일의 문구 칸 하나(BE SystemMailSlots). value는 지금 나가는 값이고 저장 안 했으면 defaultValue와 같다. */
export type SystemMailSlot = { name: string; label: string; description: string; defaultValue: string; value: string; multiline: boolean };
/**
 * 서버가 자동으로 보내는 메일. subject·body는 지금 나가는 문구이고, customized가 false면 기본 문구와 같다.
 * html이면 디자인된 HTML로 나가는 메일(가입 인증번호, 사전신청 인증번호, 사전신청 완료)이라 본문 대신 slots를 칸별로 고친다.
 * 이때 body는 칸 값으로 만든 글자 본문이라 읽기만 한다.
 */
export type SystemMailTemplate = {
  key: string; label: string; description: string; subject: string; body: string;
  defaultSubject: string; defaultBody: string; tokens: SystemMailToken[]; customized: boolean; updatedAt: string | null;
  html?: boolean; slots?: SystemMailSlot[];
};
/** 저장 전 문구로 만든 미리보기. html은 그림까지 넣은 HTML 문서(글자 메일이면 null), problem은 저장을 막는 문제(없으면 null). */
export type SystemMailPreview = { subject: string; text: string; html: string | null; problem: string | null };
/** HTML 메일이면 slots를 쓰고 body는 서버가 무시한다. */
export type SystemMailInput = { subject: string; body: string; slots?: Record<string, string> };
/** 겨울 모험대 메일 미리보기·시험 메일을 어느 상품으로 그릴지. null은 상품을 안 고른 경우다. 다른 메일은 서버가 무시한다. */
export type SystemMailProduct = 'BASIC' | 'PREMIUM' | null;
/** 1월 4일 할인 구매 안내를 받을 사람(사전신청 때 구매 안내 받기를 고른 분). undecided는 상품을 안 고른 분. */
export type PurchaseGuideAudience = { total: number; basic: number; premium: number; undecided: number };

export function listSystemMailTemplates(token: string, signal?: AbortSignal) {
  return requestJson<SystemMailTemplate[], AdminMailApiError>(AdminMailApiError, '/v1/admin/mail/system-templates', { method: 'GET', signal, cache: 'no-store' }, options(token));
}

/** 저장하면 다음에 나가는 메일부터 바로 바뀐다. 꼭 필요한 자리표시가 빠지거나 모르는 자리표시가 있으면 400. */
export function saveSystemMailTemplate(token: string, key: string, input: SystemMailInput) {
  return requestJson<SystemMailTemplate, AdminMailApiError>(AdminMailApiError, `/v1/admin/mail/system-templates/${encodeURIComponent(key)}`, {
    method: 'PUT', body: JSON.stringify(input),
  }, options(token));
}

/** 저장한 문구를 지우고 기본 문구로 되돌린다. */
export function resetSystemMailTemplate(token: string, key: string) {
  return requestJson<SystemMailTemplate, AdminMailApiError>(AdminMailApiError, `/v1/admin/mail/system-templates/${encodeURIComponent(key)}`, {
    method: 'DELETE',
  }, options(token));
}

/** 저장 전 문구에 견본 값을 채워 한 통 보낸다. 제목 앞에 [시험]이 붙는다. */
export function sendSystemMailTest(token: string, key: string, input: SystemMailInput & { target: TestTarget; product?: SystemMailProduct }) {
  return requestJson<{ sentTo: string }, AdminMailApiError>(AdminMailApiError, `/v1/admin/mail/system-templates/${encodeURIComponent(key)}/test`, {
    method: 'POST', body: JSON.stringify(input),
  }, options(token));
}

/** 저장 전 문구에 견본 값을 채운 미리보기. 문제가 있어도 400 없이 problem에 담아 준다. */
export function previewSystemMailTemplate(token: string, key: string, input: SystemMailInput & { product?: SystemMailProduct }, signal?: AbortSignal) {
  return requestJson<SystemMailPreview, AdminMailApiError>(AdminMailApiError, `/v1/admin/mail/system-templates/${encodeURIComponent(key)}/preview`, {
    method: 'POST', body: JSON.stringify(input), signal,
  }, options(token));
}

/** 한 번에 보내기를 쓰는 메일은 할인 구매 안내 하나라 키를 고정해 둔다. 프록시도 이 키만 연다. */
export const PURCHASE_GUIDE_MAIL_KEY = 'system-winter-purchase-guide';

/** 할인 구매 안내를 지금 보내면 받을 사람 수(상품별). */
export function fetchPurchaseGuideAudience(token: string, signal?: AbortSignal) {
  return requestJson<PurchaseGuideAudience, AdminMailApiError>(AdminMailApiError, '/v1/admin/mail/system-templates/system-winter-purchase-guide/audience', {
    method: 'GET', signal, cache: 'no-store',
  }, options(token));
}

/**
 * 저장된 할인 구매 안내 문구로 받는 사람 모두에게 보낸다. confirmCount는 화면에서 확인한 total이고, 그사이 수가 바뀌었으면 서버가 막는다.
 * 진행은 단체 메일 목록(listMailCampaigns)에서 본다.
 */
export function sendPurchaseGuide(token: string, confirmCount: number) {
  return requestJson<{ id: string; recipientCount: number }, AdminMailApiError>(AdminMailApiError, '/v1/admin/mail/system-templates/system-winter-purchase-guide/send', {
    method: 'POST', body: JSON.stringify({ confirmCount }),
  }, options(token));
}
