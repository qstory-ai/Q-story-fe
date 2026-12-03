import assert from 'node:assert/strict';
import { test } from 'node:test';
import { qaReturnPath } from './navigation';

test('QA return navigation preserves the selected list filters and issue', () => {
  const dashboard = '/admin?story=HG&activity=author&q=장면&status=ISSUE';
  const issues = '/admin/issues?story=HG&status=RETEST&page=2&issue=123';
  assert.equal(qaReturnPath({ qaReturnTo: dashboard }, 'HG', 'author'), dashboard);
  assert.equal(qaReturnPath({ qaReturnTo: issues }, 'HG', 'author'), issues);
  assert.equal(qaReturnPath({ qaReturnTo: '/admin' }, 'HG', 'author'), '/admin');
});

test('unknown or external return targets fall back to this activity list', () => {
  for (const state of [null, undefined, {}, { qaReturnTo: 123 }, { qaReturnTo: 'https://example.com/admin' },
    { qaReturnTo: '//example.com/admin' }, { qaReturnTo: '/admin/qa/HG/author' },
    { qaReturnTo: '/staff' }, { qaReturnTo: '/admin/issues/extra' }]) {
    assert.equal(qaReturnPath(state, 'HG', 'author'), '/admin?story=HG&activity=author');
  }
});
