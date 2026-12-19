import type { MailAudience, MailSavedTemplate } from '@/entities/admin-mail';

/** 홍보·안내 메일 작성 칸에 들어가는 내용. 보낸 기록과 저장한 템플릿 모두 이 모양으로 불러온다. */
export type MailLetter = { audience: MailAudience; subject: string; body: string };

export const MAIL_TEMPLATE_MAX_NAME = 40;
export const MAIL_TEMPLATE_LIMIT = 50;

export const emptyLetter = (): MailLetter => ({ audience: 'MARKETING', subject: '', body: '' });

/** 서버 AdminMailService.saveTemplate과 같은 이름 규칙. 문제가 없으면 빈 문자열. */
export function templateNameProblem(name: string) {
  const trimmed = name.trim();
  if (!trimmed) return '템플릿 이름을 써 주세요.';
  if (trimmed.length > MAIL_TEMPLATE_MAX_NAME) return `템플릿 이름은 ${MAIL_TEMPLATE_MAX_NAME}자까지 쓸 수 있어요.`;
  return '';
}

/** 서버는 이름을 대소문자 구분 없이 비교해 덮어쓴다. 화면에서도 같은 기준으로 덮어쓸지 묻는다. */
export function templateNamed(list: MailSavedTemplate[], name: string) {
  const key = name.trim().toLowerCase();
  return list.find(item => item.name.toLowerCase() === key) ?? null;
}

/** 불러오면 지금 쓰던 글이 사라지는지. 비어 있거나 불러올 내용과 같으면 묻지 않는다. */
export function wouldDiscard(current: MailLetter, next: MailLetter) {
  if (!current.subject.trim() && !current.body.trim()) return false;
  return current.subject !== next.subject || current.body !== next.body || current.audience !== next.audience;
}
