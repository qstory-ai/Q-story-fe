import assert from 'node:assert/strict';
import test from 'node:test';
import { QA_ACCOUNT_ACTIVITY, QA_ACCOUNT_STORY_ID, qaActivityEnabled, qaPath, qaSelection } from './catalog';
import { QA_ACCOUNT_SANDBOX_NAME, isQaAccountSandbox } from './sandbox';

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
