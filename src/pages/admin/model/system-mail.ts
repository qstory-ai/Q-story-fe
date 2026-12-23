import type { SystemMailTemplate, SystemMailToken } from '@/entities/admin-mail';

/**
 * 자동 메일(가입 인증 코드, 비밀번호 재설정, 기사 도착) 문구 검사와 미리보기. 서버 SystemMail과 같은 규칙이다.
 * 서버가 최종으로 다시 검사하므로 여기서는 저장 전에 미리 알려 주는 용도다.
 */
export const SYSTEM_MAIL_MAX_SUBJECT = 120;
export const SYSTEM_MAIL_MAX_BODY = 5000;
const MARK = /\{([^{}\s]{1,10})\}/g;

const mark = (token: SystemMailToken) => `{${token.name}}`;

export function systemMailProblem(subject: string, body: string, tokens: SystemMailToken[]): string {
  if (!subject.trim()) return '제목을 써 주세요.';
  if (subject.length > SYSTEM_MAIL_MAX_SUBJECT) return `제목은 ${SYSTEM_MAIL_MAX_SUBJECT}자까지 쓸 수 있어요.`;
  if (/[\r\n]/.test(subject)) return '제목은 한 줄로 써 주세요.';
  if (!body.trim()) return '본문을 써 주세요.';
  if (body.length > SYSTEM_MAIL_MAX_BODY) return `본문은 ${SYSTEM_MAIL_MAX_BODY}자까지 쓸 수 있어요.`;
  const names = new Set(tokens.map(token => token.name));
  for (const text of [subject, body]) {
    for (const found of text.matchAll(MARK)) {
      if (!names.has(found[1])) return `${found[0]}는 이 메일에서 쓸 수 없는 자리표시예요. 쓸 수 있는 것: ${tokens.map(mark).join(', ')}.`;
    }
  }
  const missing = tokens.find(token => token.required && !subject.includes(mark(token)) && !body.includes(mark(token)));
  return missing ? `${mark(missing)}가 제목이나 본문에 꼭 있어야 해요. ${missing.description}가 들어가는 자리예요.` : '';
}

/** 자리표시를 예시 값으로 바꾼다. 모르는 자리표시는 그대로 두고, 제목의 줄바꿈은 빈칸이 된다. */
export function fillSystemMail(subject: string, body: string, tokens: SystemMailToken[]) {
  const values = new Map(tokens.map(token => [token.name, token.sample]));
  const replace = (text: string) => text.replace(MARK, (whole, name: string) => values.has(name) ? values.get(name) ?? '' : whole);
  return { subject: replace(subject).replace(/[\r\n]/g, ' '), body: replace(body) };
}

export type SystemMailDraft = { subject: string; body: string };

export const draftOf = (item: SystemMailTemplate): SystemMailDraft => ({ subject: item.subject, body: item.body });
export const isDefaultDraft = (item: SystemMailTemplate, draft: SystemMailDraft) =>
  draft.subject.trim() === item.defaultSubject && draft.body === item.defaultBody;
export const isDirtyDraft = (item: SystemMailTemplate, draft: SystemMailDraft) =>
  draft.subject !== item.subject || draft.body !== item.body;
