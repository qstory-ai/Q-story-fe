import assert from 'node:assert/strict';
import test from 'node:test';
import { QA_ACTIVITIES, isAdminHost, qaHostAllowed, qaPath, qaSelection } from './catalog';

test('every QA checkpoint has a stable, unambiguous deep link', () => {
  const paths = QA_ACTIVITIES.flatMap(group => group.checkpoints.map(checkpoint => {
    const path = qaPath('HG', group.id, checkpoint.id);
    const parsed = new URL(path, 'https://admin.qstory.ai.kr');
    assert.equal(qaSelection(group.id, parsed.searchParams.get('step'))?.checkpoint, checkpoint);
    return path;
  }));
  assert.equal(new Set(paths).size, paths.length);
  assert.equal(qaSelection('author', 'unknown'), null);
  assert.equal(qaSelection('unknown', 'intro'), null);
  assert.equal(qaSelection('author', null)?.checkpoint.id, 'intro');
});

test('QA is restricted to explicit development hosts', () => {
  for (const host of ['admin.qstory.ai.kr', 'qa.qstory.ai.kr', 'dev.qstory.ai.kr', 'localhost', '127.0.0.1']) assert.ok(qaHostAllowed(host));
  for (const host of ['demo.qstory.ai.kr', 'app.qstory.ai.kr', 'admin.qstory.ai.kr.evil.test', 'evil-admin.qstory.ai.kr']) assert.equal(qaHostAllowed(host), false);
  assert.equal(isAdminHost('dev.qstory.ai.kr'), false);
});
