import assert from 'node:assert/strict';
import test from 'node:test';
import type { SystemMailSlot, SystemMailTemplate, SystemMailToken } from '@/entities/admin-mail';
import {
  PURCHASE_GUIDE_KEY, defaultDraftOf, draftOf, fillSystemMail, htmlMailProblem, isDefaultDraft, isDirtyDraft, isHtmlMail, productField, slotChanged,
  systemMailProblem, usesProduct,
} from './system-mail';

const tokens: SystemMailToken[] = [
  { name: '코드', description: '인증 코드 여섯 자리', required: true, sample: '482913' },
  { name: '분', description: '코드를 쓸 수 있는 시간(분)', required: false, sample: '10' },
];

test('required and unknown marks follow the server rule', () => {
  assert.match(systemMailProblem('인증 코드', '입력해 주세요.', tokens), /\{코드\}/);
  assert.equal(systemMailProblem('코드 {코드}', '본문', tokens), '');
  assert.match(systemMailProblem('코드 {코드}', '{이름}님', tokens), /\{이름\}.*\{코드\}, \{분\}/);
  assert.equal(systemMailProblem('코드 {코드}', '{ 그냥 괄호 }', tokens), '');
  assert.match(systemMailProblem('두\n줄 {코드}', '본문', tokens), /한 줄/);
  assert.match(systemMailProblem(' ', '{코드}', tokens), /제목/);
});

test('preview fills samples without re-expanding values', () => {
  const filled = fillSystemMail('코드 {코드}\n안내', '{분}분 안에 {코드} 입력, {모름}', tokens);
  assert.equal(filled.subject, '코드 482913 안내');
  assert.equal(filled.body, '10분 안에 482913 입력, {모름}');
});

test('default and dirty state compare with saved and default text', () => {
  const item: SystemMailTemplate = {
    key: 'system-email-verification', label: '', description: '', subject: '새 {코드}', body: 'b {코드}',
    defaultSubject: '기본 {코드}', defaultBody: '기본 본문 {코드}', tokens, customized: true, updatedAt: null,
  };
  assert.equal(isHtmlMail(item), false);
  assert.equal(isDirtyDraft(item, { subject: '새 {코드}', body: 'b {코드}', slots: {} }), false);
  assert.equal(isDefaultDraft(item, { subject: '기본 {코드}', body: '기본 본문 {코드}', slots: {} }), true);
});

const slots: SystemMailSlot[] = [
  { name: 'preheader', label: '받은편지함 미리보기', description: '', defaultValue: '인증번호 {코드}', value: '인증번호 {코드}', multiline: false },
  { name: 'title', label: '머리말', description: '', defaultValue: '가입\n인증번호예요', value: '새 머리말', multiline: true },
  { name: 'code', label: '인증번호 칸', description: '', defaultValue: '{코드}', value: '{코드}', multiline: false },
];
const htmlItem: SystemMailTemplate = {
  key: 'system-email-verification', label: '', description: '', subject: '코드 {코드}', body: '읽기 전용',
  defaultSubject: '코드 {코드}', defaultBody: '기본', tokens, customized: true, updatedAt: null, html: true, slots,
};

test('html mail slots follow the server slot rule', () => {
  const ok = { preheader: '인증번호 {코드}', title: '두\n줄', code: '{코드}' };
  assert.equal(htmlMailProblem('코드 {코드}', ok, slots, tokens), '');
  assert.match(htmlMailProblem('코드 {코드}', { ...ok, title: ' ' }, slots, tokens), /머리말.*비어/);
  assert.match(htmlMailProblem('코드 {코드}', { ...ok, code: '줄\n바꿈 {코드}' }, slots, tokens), /한 줄/);
  // 받은편지함 미리보기에만 있으면 본문에 코드가 안 보여서 막는다.
  assert.match(htmlMailProblem('코드 {코드}', { ...ok, code: '번호' }, slots, tokens), /\{코드\}.*본문 칸/);
  assert.equal(htmlMailProblem('코드 {코드}', { ...ok, code: '번호', title: '번호 {코드}' }, slots, tokens), '');
  assert.match(htmlMailProblem('코드 {코드}', { ...ok, title: '{이름}님' }, slots, tokens), /\{이름\}/);
});

test('html draft compares slots for dirty, default and per-slot change', () => {
  assert.equal(isHtmlMail(htmlItem), true);
  const draft = draftOf(htmlItem);
  assert.equal(draft.slots.title, '새 머리말');
  assert.equal(isDirtyDraft(htmlItem, draft), false);
  assert.equal(isDirtyDraft(htmlItem, { ...draft, body: '무시' }), false);
  assert.equal(isDirtyDraft(htmlItem, { ...draft, slots: { ...draft.slots, code: '번호 {코드}' } }), true);
  assert.equal(isDefaultDraft(htmlItem, draft), false);
  assert.equal(isDefaultDraft(htmlItem, defaultDraftOf(htmlItem)), true);
  assert.equal(slotChanged(slots[1], draft), true);
  assert.equal(slotChanged(slots[2], draft), false);
});

test('only the winter mails carry a product, and 미선택 goes as null', () => {
  assert.equal(usesProduct('system-winter-prereg-confirmed'), true);
  assert.equal(usesProduct('system-winter-order-paid'), true);
  assert.equal(usesProduct(PURCHASE_GUIDE_KEY), true);
  assert.equal(usesProduct('system-email-verification'), false);
  assert.deepEqual(productField('system-winter-order-paid', 'BASIC'), { product: 'BASIC' });
  assert.deepEqual(productField('system-winter-order-paid', 'PREMIUM'), { product: 'PREMIUM' });
  assert.deepEqual(productField('system-winter-order-paid', 'NONE'), { product: null });
  assert.deepEqual(productField('system-email-verification', 'PREMIUM'), {});
});
