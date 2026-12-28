import assert from 'node:assert/strict';
import test from 'node:test';
import { QA_ACCOUNT_ACTIVITY, QA_ACCOUNT_STORY_ID, QA_PAGES_ACTIVITY, QA_TRIAL_ACTIVITY, QA_WEBSITE, qaActivityEnabled, qaAppActivity, qaAppStoryAllowed, qaAppUrl, qaPath, qaSelection } from './catalog';
import { QA_ACCOUNT_SANDBOX_NAME, isQaAccountSandbox, provideQaTestLogin, qaSandboxAuth, qaSandboxParam, qaSetupPreview, qaSignupFormStep, qaSignupSample, qaTestLogin, resetQaSandboxAuth } from './sandbox';

const frameOf = (name: string, hostname: string, top = false) => {
  const win = { name, location: { hostname } } as { name: string; location: { hostname: string }; parent?: unknown };
  win.parent = top ? win : {};
  return win as unknown as Window;
};

test('account checkpoints open app routes on the same origin', () => {
  for (const checkpoint of QA_ACCOUNT_ACTIVITY.checkpoints) {
    assert.equal(qaSelection('account', checkpoint.id)?.checkpoint, checkpoint);
    assert.ok(checkpoint.url?.startsWith('/') && !checkpoint.url.startsWith('//'));
  }
  assert.equal(qaPath(QA_ACCOUNT_STORY_ID, 'account', 'login'), '/qa/ACCOUNT/account?step=login');
  assert.equal(qaSelection('account', 'unknown'), null);
  assert.equal(qaActivityEnabled('account', ['AUTHOR', 'REPORTER', 'ROBOT', 'BEFORE']), false);
});

test('only a named frame on a QA host becomes the in-memory auth sandbox', () => {
  assert.equal(isQaAccountSandbox(undefined), false);
  assert.equal(isQaAccountSandbox(frameOf(QA_ACCOUNT_SANDBOX_NAME, 'localhost', true)), false);
  assert.equal(isQaAccountSandbox(frameOf('other', 'localhost')), false);
  assert.equal(isQaAccountSandbox(frameOf(QA_ACCOUNT_SANDBOX_NAME, 'evil.example')), false);
});

test('app page checkpoints are unique simple names with same-origin urls', () => {
  const ids = QA_PAGES_ACTIVITY.checkpoints.map(item => item.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const checkpoint of QA_PAGES_ACTIVITY.checkpoints) {
    assert.match(checkpoint.id, /^[A-Za-z][A-Za-z0-9]{0,39}$/);
    assert.ok(checkpoint.url.startsWith('/') && !checkpoint.url.startsWith('//') && !/^\/(?:qa|admin)(?:[/?]|$)/.test(checkpoint.url));
    assert.equal(qaSelection('pages', checkpoint.id)?.checkpoint, checkpoint);
  }
  assert.equal(qaAppActivity('pages')?.storyId, 'APP');
  assert.equal(qaAppActivity('author'), null);
});

test('trial checkpoints follow the Figma user flow and open on any book', () => {
  const ids = QA_TRIAL_ACTIVITY.checkpoints.map(item => item.id);
  assert.equal(new Set(ids).size, ids.length);
  // 피그마 유저 플로우(2573:4517)의 구역 순서: 2 체험과 후기 → 3 로그인·가입(보호자 → 선생님 → 기관) → 4 가입 후 리포트.
  const sections = ids.map(id => id.replace(/\d+$/, '')).filter(id => /^(log|try|com|rev|psu|rpt|tsu|org)$/.test(id));
  assert.deepEqual([...new Set(sections)], ['try', 'rev', 'log', 'com', 'psu', 'tsu', 'org', 'rpt']);
  // 피그마에서 화면 번호가 바뀐 단계. id는 QA 링크와 즐겨찾기에 남아 있어 그대로 둔다.
  const renamed: Record<string, string> = { log04: 'HOME-01', psu09: 'LIB-01', rpt06: 'RPT-07A' };
  for (const checkpoint of QA_TRIAL_ACTIVITY.checkpoints.filter(item => /^[a-z]{3}\d{2}$/.test(item.id))) {
    // 라벨은 피그마 화면 번호로 시작한다(예: psu02 → "PSU-02 ...").
    const code = renamed[checkpoint.id] ?? `${checkpoint.id.slice(0, 3).toUpperCase()}-${checkpoint.id.slice(3)}`;
    assert.ok(checkpoint.label.startsWith(code), checkpoint.label);
  }
  for (const checkpoint of QA_TRIAL_ACTIVITY.checkpoints) {
    assert.match(checkpoint.id, /^[A-Za-z][A-Za-z0-9]{0,39}$/);
    // 웹사이트 단계만 랜딩 자리표시(:website)이고 나머지는 같은 주소의 앱 화면이다.
    if (checkpoint.url.startsWith(QA_WEBSITE)) assert.match(checkpoint.url, /^:website(?:\?[^/]*)?$/);
    else assert.ok(checkpoint.url.startsWith('/') && !checkpoint.url.startsWith('//') && !/^\/(?:qa|admin)(?:[/?]|$)/.test(checkpoint.url));
    assert.equal(qaSelection('trial', checkpoint.id)?.checkpoint, checkpoint);
  }
  assert.equal(qaPath('HG', 'trial', 'start'), '/qa/HG/trial?step=start');
  assert.equal(qaAppStoryAllowed(QA_TRIAL_ACTIVITY, 'RR'), true);
  assert.equal(qaAppStoryAllowed(QA_TRIAL_ACTIVITY, '../x'), false);
  assert.equal(qaAppStoryAllowed(QA_PAGES_ACTIVITY, 'HG'), false);
  assert.equal(qaAppStoryAllowed(QA_PAGES_ACTIVITY, 'APP'), true);
  assert.equal(qaActivityEnabled('trial', ['PRE_READING']), false);
});

test('trial urls fill in the book and its last scene', () => {
  assert.equal(qaAppUrl('/stories/:story/before', 'HG'), '/stories/HG/before');
  assert.equal(qaAppUrl('/stories/:story/play?resume=1&scene=:lastScene', 'HG', 's12'), '/stories/HG/play?resume=1&scene=s12');
  assert.equal(qaAppUrl('/stories/:story/play?resume=1&scene=:lastScene', 'HG', null), '/stories/HG/play?resume=1');
  assert.equal(qaAppUrl('/login', 'HG'), '/login');
});

test('sandbox login lives in the host window and can be cleared', () => {
  const host = {} as Window;
  qaSandboxAuth(host).local.set('token', 'abc');
  assert.equal(qaSandboxAuth(host).local.get('token'), 'abc');
  resetQaSandboxAuth(host);
  assert.equal(qaSandboxAuth(host).local.size, 0);
});

test('signup step and preview params are ignored outside the QA frame', () => {
  const outside = { name: 'other', parent: {}, location: { hostname: 'localhost', search: '?flow=sign-up&role=parent&qaStep=2&qaPreview=1' } } as unknown as Window;
  assert.equal(qaSandboxParam('qaPreview', outside), null);
  assert.equal(qaSignupFormStep(outside), 0);
  assert.equal(qaSignupFormStep(undefined), 0);
});

test('parent signup steps are listed in order in both account and trial flows', () => {
  assert.deepEqual(QA_ACCOUNT_ACTIVITY.checkpoints.filter(item => item.url.includes('role=parent') || item.url.startsWith('/onboarding')).map(item => item.url),
    ['/?flow=sign-up&role=parent', '/?flow=sign-up&role=parent&qaStep=1', '/?flow=sign-up&role=parent&qaStep=2', '/onboarding/parent?qaPreview=1']);
  assert.deepEqual(QA_TRIAL_ACTIVITY.checkpoints.filter(item => item.url.includes('role=parent')).map(item => item.id), ['psu01', 'psu02', 'psu03', 'psu04', 'psu05', 'psu06']);
  assert.equal(QA_TRIAL_ACTIVITY.storyId, 'SLEEP');
});

test('signup sample state is read only inside the QA frame', () => {
  const outside = { name: 'other', parent: {}, location: { hostname: 'localhost', search: '?qaSample=agreed' } } as unknown as Window;
  assert.equal(qaSignupSample(outside), null);
  assert.equal(qaSignupSample(undefined), null);
});

test('user flow previews never send real survey, signup or PIN requests by url alone', () => {
  const urls = QA_TRIAL_ACTIVITY.checkpoints.map(item => item.url);
  for (const url of urls.filter(item => item.startsWith('/qa-preview/'))) assert.ok(url.startsWith('/qa-preview/survey'));
  for (const id of ['psu02', 'psu03', 'psu04', 'psu05', 'psu06', 'tsu02', 'tsu06', 'org02']) {
    assert.match(QA_TRIAL_ACTIVITY.checkpoints.find(item => item.id === id)!.url, /qaSample=(code|verified|agreed)/);
  }
});

test('setup preview and test login only work inside the QA frame', async () => {
  const outside = { name: 'other', parent: {}, location: { hostname: 'localhost', search: '' } } as unknown as Window;
  assert.equal(qaSetupPreview(outside), false);
  assert.equal(qaSetupPreview(undefined), false);
  await assert.rejects(qaTestLogin('PARENT'));
});

test('the QA window lends its test login to the frame and takes it back', () => {
  const host = {} as Window;
  const login = async () => ({ token: 't' });
  const release = provideQaTestLogin(login, host);
  assert.equal((host as unknown as Record<string, unknown>).__qstoryQaTestLogin, login);
  release();
  assert.equal((host as unknown as Record<string, unknown>).__qstoryQaTestLogin, undefined);
});

test('user flow also lists app pages that the flow does not cover, so the sidebar needs one entry', () => {
  const ids = QA_TRIAL_ACTIVITY.checkpoints.map(item => item.id);
  assert.equal(new Set(ids).size, ids.length);
  const paths = new Set(QA_TRIAL_ACTIVITY.checkpoints.map(item => item.url.split('?')[0]));
  for (const checkpoint of [...QA_ACCOUNT_ACTIVITY.checkpoints, ...QA_PAGES_ACTIVITY.checkpoints]) assert.ok(paths.has(checkpoint.url.split('?')[0]), checkpoint.url);
  const extra = QA_TRIAL_ACTIVITY.checkpoints.find(item => item.id === 'appMypageClasses');
  assert.equal(extra?.group, '5 앱 화면 둘러보기 · 마이페이지');
  assert.equal(extra?.login, '선생님');
  assert.equal(qaSelection('pages', 'mypageClasses')?.checkpoint.id, 'mypageClasses');
});
