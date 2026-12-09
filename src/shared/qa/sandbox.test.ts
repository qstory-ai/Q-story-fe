import assert from 'node:assert/strict';
import test from 'node:test';
import { QA_ACCOUNT_ACTIVITY, QA_ACCOUNT_STORY_ID, QA_PAGES_ACTIVITY, qaActivityEnabled, qaAppActivity, qaPath, qaSelection } from './catalog';
import { QA_ACCOUNT_SANDBOX_NAME, isQaAccountSandbox, qaSandboxAuth, resetQaSandboxAuth } from './sandbox';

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

test('sandbox login lives in the host window and can be cleared', () => {
  const host = {} as Window;
  qaSandboxAuth(host).local.set('token', 'abc');
  assert.equal(qaSandboxAuth(host).local.get('token'), 'abc');
  resetQaSandboxAuth(host);
  assert.equal(qaSandboxAuth(host).local.size, 0);
});
