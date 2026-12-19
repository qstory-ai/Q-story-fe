import assert from 'node:assert/strict';
import test from 'node:test';
import type { WelcomeContent } from '@/entities/admin-mail';
import { WELCOME_MAX_BODY, WELCOME_MAX_LINE, WELCOME_SECTIONS, WELCOME_VARIANTS, sameWelcome, welcomeProblems, welcomeVariantLabel } from './welcome-mail-fields';

const valid: WelcomeContent = {
  subject: '환영해요', greetingTitle: '반가워요', intro: '본문', benefitsTitle: '혜택',
  libraryTitle: '동화', libraryBody: '본문', buttonLabel: '서재로', buttonUrl: 'https://demo.qstory.ai.kr/login?next=/library',
  reportTitle: '리포트', reportBody: '본문', reportTip: '', reportCaption: '',
  worksTitle: '작품', worksBody: '본문', workLabel1: '', workLabel2: '', workLabel3: '', worksCaption: '',
  winterEnabled: true, winterEyebrow: '모험대', winterTitle: '제목', winterBody: '본문',
  winterBeforeOpen: '12월 28일', winterAfterOpen: '1월 3일까지', winterButtonLabel: '보기', winterButtonUrl: 'https://demo.qstory.ai.kr/login?next=/',
  closingTitle: '마무리', closingBody: '본문', signOff: '', signature: '대표 드림',
  replyTo: 'qstoryai@gmail.com', unsubscribeUrl: 'https://demo.qstory.ai.kr/login?next=/mypage', businessInfo: '큐스토리',
};

test('every editable text field appears once in the welcome editor', () => {
  const keys = WELCOME_SECTIONS.flatMap(section => section.fields.map(field => field.key));
  const expected = Object.keys(valid).filter(key => key !== 'winterEnabled');
  assert.deepEqual([...keys].sort(), [...expected].sort());
  assert.equal(new Set(keys).size, keys.length);
});

test('valid welcome content has no problems', () => {
  assert.deepEqual(welcomeProblems(valid), []);
});

test('winter fields are required only while the winter notice is on', () => {
  const blank = {
    ...valid, winterEyebrow: '', winterTitle: '', winterBody: '', winterBeforeOpen: '', winterAfterOpen: '',
    winterButtonLabel: '', winterButtonUrl: '',
  };
  assert.deepEqual(welcomeProblems(blank).map(item => item.key), [
    'winterEyebrow', 'winterTitle', 'winterBody', 'winterBeforeOpen', 'winterAfterOpen', 'winterButtonLabel', 'winterButtonUrl',
  ]);
  assert.deepEqual(welcomeProblems({ ...blank, winterEnabled: false }), []);
  assert.deepEqual(welcomeProblems({ ...blank, winterEnabled: false, winterButtonUrl: 'javascript:x' }).map(item => item.key), ['winterButtonUrl']);
});

test('winter title may use two lines up to twice a line', () => {
  assert.deepEqual(welcomeProblems({ ...valid, winterTitle: '“한 줄”\n“두 줄”' }), []);
  assert.deepEqual(welcomeProblems({ ...valid, winterTitle: 'a'.repeat(WELCOME_MAX_LINE * 2 + 1) }).map(item => item.key), ['winterTitle']);
});

test('three variants in mail order with labels', () => {
  assert.deepEqual(WELCOME_VARIANTS.map(item => item.value), ['BEFORE_PRESALE', 'PRESALE_OPEN', 'BASIC']);
  assert.equal(welcomeVariantLabel('BASIC'), '(3) 기본');
});

test('links, reply address, subject line and length are checked like the server', () => {
  const problems = welcomeProblems({
    ...valid, buttonUrl: 'http://example.com', replyTo: 'not-mail', subject: '두\n줄', intro: 'a'.repeat(WELCOME_MAX_BODY + 1),
  });
  assert.deepEqual(problems.map(item => item.key).sort(), ['buttonUrl', 'intro', 'replyTo', 'subject']);
  assert.deepEqual(welcomeProblems({ ...valid, replyTo: '' }), []);
});

test('sameWelcome compares every field', () => {
  assert.equal(sameWelcome(valid, { ...valid }), true);
  assert.equal(sameWelcome(valid, { ...valid, winterEnabled: false }), false);
  assert.equal(sameWelcome(valid, { ...valid, workLabel2: 'x' }), false);
});
