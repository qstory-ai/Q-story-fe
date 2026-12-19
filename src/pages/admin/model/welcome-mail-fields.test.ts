import assert from 'node:assert/strict';
import test from 'node:test';
import type { WelcomeContent } from '@/entities/admin-mail';
import { WELCOME_MAX_BODY, WELCOME_SECTIONS, sameWelcome, welcomeProblems } from './welcome-mail-fields';

const valid: WelcomeContent = {
  subject: '환영해요', greetingTitle: '반가워요', intro: '본문', benefitsTitle: '혜택',
  libraryTitle: '동화', libraryBody: '본문', buttonLabel: '서재로', buttonUrl: 'https://demo.qstory.ai.kr/login?next=/library',
  reportTitle: '리포트', reportBody: '본문', reportTip: '', reportCaption: '',
  worksTitle: '작품', worksBody: '본문', workLabel1: '', workLabel2: '', workLabel3: '', worksCaption: '',
  promoEnabled: true, promoEyebrow: '모험대', promoTitle: '할인', promoBody: '본문',
  closingTitle: '마무리', closingBody: '본문', signOff: '', signature: '대표 드림',
  replyTo: 'qstoryai@gmail.com', unsubscribeUrl: 'https://demo.qstory.ai.kr/login?next=/mypage', businessInfo: '큐스토리',
};

test('every editable text field appears once in the welcome editor', () => {
  const keys = WELCOME_SECTIONS.flatMap(section => section.fields.map(field => field.key));
  const expected = Object.keys(valid).filter(key => key !== 'promoEnabled');
  assert.deepEqual([...keys].sort(), [...expected].sort());
  assert.equal(new Set(keys).size, keys.length);
});

test('valid welcome content has no problems', () => {
  assert.deepEqual(welcomeProblems(valid), []);
});

test('promo fields are required only while the promo is on', () => {
  const blankPromo = { ...valid, promoEyebrow: '', promoTitle: '', promoBody: '' };
  assert.deepEqual(welcomeProblems(blankPromo).map(item => item.key), ['promoEyebrow', 'promoTitle', 'promoBody']);
  assert.deepEqual(welcomeProblems({ ...blankPromo, promoEnabled: false }), []);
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
  assert.equal(sameWelcome(valid, { ...valid, promoEnabled: false }), false);
  assert.equal(sameWelcome(valid, { ...valid, workLabel2: 'x' }), false);
});
