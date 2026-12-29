import { PURCHASE_GUIDE_MAIL_KEY, type SystemMailProduct, type SystemMailSlot, type SystemMailTemplate, type SystemMailToken } from '@/entities/admin-mail';

/**
 * 자동 메일 문구 검사와 미리보기. 글자 메일은 서버 SystemMail, HTML 메일 칸은 서버 SystemMailSlots와 같은 규칙이다.
 * 서버가 최종으로 다시 검사하므로 여기서는 저장 전에 미리 알려 주는 용도다.
 */
export const SYSTEM_MAIL_MAX_SUBJECT = 120;
export const SYSTEM_MAIL_MAX_BODY = 5000;
export const SYSTEM_MAIL_MAX_LINE = 200;
export const SYSTEM_MAIL_MAX_MULTILINE = 600;
/** 받은편지함 미리보기 칸은 본문에 안 보여서 꼭 넣을 자리표시를 셀 때 빼고 본다. */
const PREHEADER = 'preheader';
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

/** HTML 메일 칸 검사. 칸이 비거나 길거나 한 줄 칸에 줄바꿈이 있으면, 꼭 넣을 자리표시가 본문 칸에 없으면 막는다. */
export function htmlMailProblem(subject: string, slots: Record<string, string>, defs: SystemMailSlot[], tokens: SystemMailToken[]): string {
  for (const def of defs) {
    const value = slots[def.name] ?? '';
    if (!value.trim()) return `'${def.label}' 칸이 비어 있어요. 기본 문구로 두려면 칸 되돌리기를 눌러 주세요.`;
    const max = def.multiline ? SYSTEM_MAIL_MAX_MULTILINE : SYSTEM_MAIL_MAX_LINE;
    if (value.length > max) return `'${def.label}' 칸은 ${max}자까지 쓸 수 있어요.`;
    if (!def.multiline && /[\r\n]/.test(value)) return `'${def.label}' 칸은 한 줄로 써 주세요.`;
  }
  const body = defs.filter(def => def.name !== PREHEADER).map(def => slots[def.name] ?? '');
  const missing = tokens.find(token => token.required && !body.some(value => value.includes(mark(token))));
  if (missing) return `${mark(missing)}가 본문 칸 중 하나에 꼭 있어야 해요. ${missing.description}가 들어가는 자리예요.`;
  return systemMailProblem(subject, defs.map(def => slots[def.name] ?? '').join('\n'), tokens);
}

export type SystemMailDraft = { subject: string; body: string; slots: Record<string, string> };

const slotValues = (item: SystemMailTemplate, pick: (slot: SystemMailSlot) => string) =>
  Object.fromEntries((item.slots ?? []).map(slot => [slot.name, pick(slot)]));
const sameSlots = (item: SystemMailTemplate, a: Record<string, string>, b: Record<string, string>) =>
  (item.slots ?? []).every(slot => (a[slot.name] ?? '') === (b[slot.name] ?? ''));

export const isHtmlMail = (item: SystemMailTemplate) => Boolean(item.html && item.slots?.length);
export const draftOf = (item: SystemMailTemplate): SystemMailDraft =>
  ({ subject: item.subject, body: item.body, slots: slotValues(item, slot => slot.value) });
export const defaultDraftOf = (item: SystemMailTemplate): SystemMailDraft =>
  ({ subject: item.defaultSubject, body: item.defaultBody, slots: slotValues(item, slot => slot.defaultValue) });
export const isDefaultDraft = (item: SystemMailTemplate, draft: SystemMailDraft) =>
  draft.subject.trim() === item.defaultSubject && (isHtmlMail(item)
    ? sameSlots(item, draft.slots, slotValues(item, slot => slot.defaultValue))
    : draft.body === item.defaultBody);
export const isDirtyDraft = (item: SystemMailTemplate, draft: SystemMailDraft) =>
  draft.subject !== item.subject || (isHtmlMail(item)
    ? !sameSlots(item, draft.slots, slotValues(item, slot => slot.value))
    : draft.body !== item.body);
/** 이 칸이 기본 문구와 다른지. 칸 옆 표시와 칸 되돌리기에 쓴다. */
export const slotChanged = (slot: SystemMailSlot, draft: SystemMailDraft) => (draft.slots[slot.name] ?? '') !== slot.defaultValue;

/** 고른 상품에 따라 문구가 달라지는 겨울 모험대 메일. 이 메일만 미리보기·시험 메일에서 상품을 고른다. */
export const WINTER_PRODUCT_MAIL_KEYS = ['system-winter-prereg-confirmed', 'system-winter-order-paid', 'system-winter-purchase-guide'] as const;
/** 자동으로 안 나가고 관리자가 한 번에 보내는 1월 4일 할인 구매 안내. */
export const PURCHASE_GUIDE_KEY = PURCHASE_GUIDE_MAIL_KEY;
export const usesProduct = (key: string) => (WINTER_PRODUCT_MAIL_KEYS as readonly string[]).includes(key);
/** 상품 고르기 칸. 'NONE'은 상품을 안 고른 경우(서버에는 null). */
export type ProductChoice = 'BASIC' | 'PREMIUM' | 'NONE';
export const PRODUCT_CHOICES: { value: ProductChoice; label: string }[] = [
  { value: 'BASIC', label: '기본형' }, { value: 'PREMIUM', label: '프리미엄' }, { value: 'NONE', label: '미선택' },
];
/** 미리보기·시험 메일에 실을 product. 상품을 안 쓰는 메일이면 칸을 빼고 보낸다. */
export const productField = (key: string, choice: ProductChoice): { product?: SystemMailProduct } =>
  usesProduct(key) ? { product: choice === 'NONE' ? null : choice } : {};
