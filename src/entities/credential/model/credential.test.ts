// @ts-nocheck -- Node test runner.
import assert from 'node:assert/strict';
import test from 'node:test';
import { credentialTemplate, fillCredentialText, parseCredentialContent, parseIssuedCredential, renderCredential } from './credential';

const license = {
  screenTitle: '꼬마 기자 자격증이 나왔어!', cardTitle: '꼬마 기자 자격증', brand: 'Q-STORY PRESS', theme: 'license',
  icon: 'activity-reporter/icon-newspaper-cert', stamp: '합격', photo: 'camera',
  fields: [{ label: '이름', value: '{owner}' }, { label: '{ordinal} 기사', value: '{workTitle}' }],
  guide: '{editorComment}', guideFallback: '{owner}의 {ordinal} 기사가 자격증에 기록됐어!', cta: '자격증 받기',
};

test('조사는 받침에 맞추고 모르는 변수는 비운다(BE fill과 같다)', () => {
  assert.equal(fillCredentialText('{guest:을/를} 인터뷰했어', { guest: '두두' }), '두두를 인터뷰했어');
  assert.equal(fillCredentialText('{guest:을/를} 인터뷰했어', { guest: '곰돌' }), '곰돌을 인터뷰했어');
  assert.equal(fillCredentialText('{guest:을/를} 봤어', { guest: 'R2' }), 'R2를 봤어');
  assert.equal(fillCredentialText('「{title}」 {nope} 인터뷰', { title: '{owner}' }), '「{owner}」 인터뷰');
});

test('채운 안내 글이 비면 guideFallback을 쓰고 그 키는 남기지 않는다', () => {
  const template = parseCredentialContent(license);
  const card = renderCredential(template, { owner: '아름 기자', ordinal: '두 번째', workTitle: '잠 안 자는 두두', editorComment: '' });
  assert.equal(card.guide, '아름 기자의 두 번째 기사가 자격증에 기록됐어!');
  assert.deepEqual(card.fields, [{ label: '이름', value: '아름 기자' }, { label: '두 번째 기사', value: '잠 안 자는 두두' }]);
  assert.equal('guideFallback' in card, false);
  assert.equal(renderCredential(template, { editorComment: '질문이 멋졌어!' }).guide, '질문이 멋졌어!');
});

test('형식이 틀린 서버 값은 버리고 모르는 테마와 낯선 아이콘 경로는 막는다', () => {
  assert.equal(parseCredentialContent(null), null);
  assert.equal(parseCredentialContent({ ...license, cardTitle: '' }), null);
  assert.equal(parseCredentialContent({ ...license, fields: [] }), null);
  assert.equal(parseCredentialContent({ ...license, fields: [{ label: 1, value: 'a' }] }), null);
  const odd = parseCredentialContent({ ...license, theme: 'gold', icon: '../../evil', stamp: '', photo: 'video' });
  assert.equal(odd.theme, 'license');
  assert.equal(odd.icon, null);
  assert.equal(odd.stamp, null);
  assert.equal(odd.photo, 'none');
});

test('activity-context 템플릿 묶음에서 직업과 종류로 꺼낸다', () => {
  const templates = { REPORTER: { LICENSE: license } };
  assert.equal(credentialTemplate(templates, 'REPORTER', 'LICENSE').cardTitle, '꼬마 기자 자격증');
  assert.equal(credentialTemplate(templates, 'REPORTER', 'PASS'), null);
  assert.equal(credentialTemplate(undefined, 'ROBOT', 'LICENSE'), null);
});

test('발급 카드는 익명(id null)도 받는다', () => {
  const issued = parseIssuedCredential({ id: null, job: 'ROBOT', kind: 'LICENSE', storyId: 'SLEEP', workId: null, issuedAt: null, rendered: license });
  assert.equal(issued.id, null);
  assert.equal(issued.rendered.cardTitle, '꼬마 기자 자격증');
  assert.equal(parseIssuedCredential({ job: 'ROBOT', kind: 'OTHER', rendered: license }), null);
});
