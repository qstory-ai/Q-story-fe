import assert from 'node:assert/strict';
import test from 'node:test';
import type { MailSavedTemplate } from '@/entities/admin-mail';
import { MAIL_TEMPLATE_MAX_NAME, emptyLetter, templateNameProblem, templateNamed, wouldDiscard } from './mail-library';

const saved = (name: string): MailSavedTemplate => ({ id: name, name, audience: 'ALL', subject: 's', body: 'b', updatedAt: '2026-12-19T00:00:00Z' });

test('template names must be filled and short like the server rule', () => {
  assert.notEqual(templateNameProblem('  '), '');
  assert.notEqual(templateNameProblem('a'.repeat(MAIL_TEMPLATE_MAX_NAME + 1)), '');
  assert.equal(templateNameProblem(` ${'a'.repeat(MAIL_TEMPLATE_MAX_NAME)} `), '');
});

test('template names match without case like the server overwrite', () => {
  const list = [saved('Dec 소식'), saved('점검 안내')];
  assert.equal(templateNamed(list, ' dec 소식 ')?.name, 'Dec 소식');
  assert.equal(templateNamed(list, '새 틀'), null);
});

test('loading asks only when it would throw away different writing', () => {
  const next = { audience: 'ALL' as const, subject: '제목', body: '본문' };
  assert.equal(wouldDiscard(emptyLetter(), next), false);
  assert.equal(wouldDiscard({ ...next }, next), false);
  assert.equal(wouldDiscard({ ...next, body: '고친 본문' }, next), true);
  assert.equal(wouldDiscard({ ...next, audience: 'MARKETING' }, next), true);
});
