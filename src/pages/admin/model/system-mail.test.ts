import assert from 'node:assert/strict';
import test from 'node:test';
import type { SystemMailTemplate, SystemMailToken } from '@/entities/admin-mail';
import { fillSystemMail, isDefaultDraft, isDirtyDraft, systemMailProblem } from './system-mail';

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
  assert.equal(isDirtyDraft(item, { subject: '새 {코드}', body: 'b {코드}' }), false);
  assert.equal(isDefaultDraft(item, { subject: '기본 {코드}', body: '기본 본문 {코드}' }), true);
});
