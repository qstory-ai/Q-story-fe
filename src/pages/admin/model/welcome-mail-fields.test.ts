import assert from 'node:assert/strict';
import test from 'node:test';
import type { WelcomeContent } from '@/entities/admin-mail';
import { WELCOME_MAX_BODY, WELCOME_SECTIONS, sameWelcome, welcomeProblems } from './welcome-mail-fields';

const valid: WelcomeContent = {
  subject: '환영해요', greetingTitle: '반가워요', intro: '본문', greetingImage: '', introAfter: '', benefitsTitle: '혜택',
  libraryTitle: '동화', libraryBody: '본문', buttonLabel: '서재로', buttonUrl: 'https://demo.qstory.ai.kr/login?next=/library',
  reportTitle: '리포트', reportBody: '본문', reportTip: '', reportCaption: '',
  worksTitle: '작품', worksBody: '본문', workLabel1: '', workLabel2: '', workLabel3: '', worksCaption: '',
  closingTitle: '마무리', closingBody: '본문', signOff: '', signature: '대표 드림',
  replyTo: 'qstoryai@gmail.com', unsubscribeUrl: 'https://demo.qstory.ai.kr/login?next=/mypage', businessInfo: '큐스토리',
  heroImage: '', reportImage: 'none', workImage1: 'abcd2345', workImage2: '', workImage3: '',
  blockTop: '', blockAfterGreeting: '', blockAfterLibrary: '', blockAfterReport: '', blockAfterWorks: '', blockAfterClosing: '',
  blockAfterLogo: '', blockAfterBenefitsTitle: '', blockAfterEvent: '', blockBeforeClosing: '', blockBeforeSignature: '',
};

test('every editable text field appears once in the welcome editor', () => {
  const keys = WELCOME_SECTIONS.flatMap(section => section.fields.map(field => field.key));
  const expected = Object.keys(valid);
  assert.deepEqual([...keys].sort(), [...expected].sort());
  assert.equal(new Set(keys).size, keys.length);
});

test('valid welcome content has no problems', () => {
  assert.deepEqual(welcomeProblems(valid), []);
});

test('event copy lives in mail events, not in the welcome text', () => {
  const keys: string[] = WELCOME_SECTIONS.flatMap(section => section.fields.map(field => field.key));
  assert.equal(keys.some(key => key.startsWith('winter') || key.startsWith('promo')), false);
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
  assert.equal(sameWelcome(valid, { ...valid, subject: '다른 제목' }), false);
  assert.equal(sameWelcome(valid, { ...valid, workLabel2: 'x' }), false);
});

test('picture slots take the default, none or an uploaded photo key', () => {
  assert.deepEqual(welcomeProblems({ ...valid, heroImage: 'none', workImage3: 'zzzz9999' }), []);
  assert.deepEqual(welcomeProblems({ ...valid, heroImage: 'ABC', workImage2: 'abcd234' }).map(item => item.key), ['heroImage', 'workImage2']);
});

test('broken photo marks in body fields are caught before saving', () => {
  assert.deepEqual(welcomeProblems({ ...valid, intro: '안녕하세요\n\n[사진:abcd2345 https://qstory.ai.kr]' }), []);
  assert.deepEqual(welcomeProblems({ ...valid, libraryBody: '[사진:abc]', closingBody: '[사진:abcd2345 http://x.kr]' }).map(item => item.key).sort(), ['closingBody', 'libraryBody']);
});

test('extra blocks are optional but checked like bodies', () => {
  assert.deepEqual(welcomeProblems({ ...valid, blockAfterReport: '추가 글\n\n[사진:abcd2345 왼쪽 50%]' }), []);
  const problems = welcomeProblems({ ...valid, blockAfterWorks: '[사진:abc]' });
  assert.equal(problems.length, 1);
  assert.equal(problems[0].key, 'blockAfterWorks');
});

test('only body fields the server draws with photos take photos', () => {
  const fields = WELCOME_SECTIONS.flatMap(section => section.fields);
  const photoKeys = fields.filter(field => field.photos).map(field => field.key);
  assert.equal(photoKeys.includes('reportTip'), false);
  assert.equal(photoKeys.includes('businessInfo'), false);
  for (const key of ['intro', 'closingBody', 'blockAfterLogo', 'blockBeforeSignature', 'blockAfterEvent'] as const) assert.ok(photoKeys.includes(key), key);
});

test('section titles and the sign-off keep line breaks but stay short', () => {
  const fields = WELCOME_SECTIONS.flatMap(section => section.fields);
  const titleKeys = fields.filter(field => field.kind === 'title').map(field => field.key).sort();
  assert.deepEqual(titleKeys, ['benefitsTitle', 'closingTitle', 'libraryTitle', 'reportTitle', 'signOff', 'worksTitle']);
  assert.deepEqual(welcomeProblems({ ...valid, libraryTitle: '두 편의 동화를\n자유롭게 읽어요.' }), []);
  assert.deepEqual(welcomeProblems({ ...valid, libraryTitle: 'a'.repeat(121) }).map(item => item.key), ['libraryTitle']);
});
