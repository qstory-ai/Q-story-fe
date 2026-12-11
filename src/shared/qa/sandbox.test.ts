import assert from 'node:assert/strict';
import test from 'node:test';
import { QA_ACCOUNT_ACTIVITY, QA_ACCOUNT_STORY_ID, QA_PAGES_ACTIVITY, QA_TRIAL_ACTIVITY, qaActivityEnabled, qaAppActivity, qaAppStoryAllowed, qaAppUrl, qaPath, qaSelection } from './catalog';
import { QA_ACCOUNT_SANDBOX_NAME, isQaAccountSandbox, qaSandboxAuth, qaSandboxParam, qaSignupFormStep, resetQaSandboxAuth } from './sandbox';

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
  assert.equal(qaPath(QA_ACCOUNT_STORY_ID, 'account', 'login'), '/admin/qa/ACCOUNT/account?step=login');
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
    assert.ok(checkpoint.url.startsWith('/') && !checkpoint.url.startsWith('//') && !checkpoint.url.startsWith('/admin'));
    assert.equal(qaSelection('pages', checkpoint.id)?.checkpoint, checkpoint);
  }
  assert.equal(qaAppActivity('pages')?.storyId, 'APP');
  assert.equal(qaAppActivity('author'), null);
});

test('trial checkpoints follow the guide order and open on any book', () => {
  const ids = QA_TRIAL_ACTIVITY.checkpoints.map(item => item.id);
  assert.deepEqual(ids, ['start', 'lastScene', 'after', 'finish', 'report', 'signup', 'signupLogin', 'signupTerms', 'onboardingParent', 'login', 'saveTrial', 'saved']);
  for (const checkpoint of QA_TRIAL_ACTIVITY.checkpoints) {
    assert.match(checkpoint.id, /^[A-Za-z][A-Za-z0-9]{0,39}$/);
    assert.ok(checkpoint.url.startsWith('/') && !checkpoint.url.startsWith('//') && !checkpoint.url.startsWith('/admin'));
    assert.equal(qaSelection('trial', checkpoint.id)?.checkpoint, checkpoint);
  }
  assert.equal(qaPath('HG', 'trial', 'start'), '/admin/qa/HG/trial?step=start');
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
  assert.deepEqual(QA_TRIAL_ACTIVITY.checkpoints.filter(item => item.url.includes('sign-up')).map(item => item.id), ['signup', 'signupLogin', 'signupTerms']);
  assert.equal(QA_TRIAL_ACTIVITY.storyId, 'SLEEP');
});
