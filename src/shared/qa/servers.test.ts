import assert from 'node:assert/strict';
import test from 'node:test';

import { qaServerForHost, qaServerSwitchUrl } from './servers';

test('only the qa host is the production server', () => {
  assert.equal(qaServerForHost('qa.qstory.ai.kr'), 'prod');
  for (const host of ['admin.qstory.ai.kr', 'dev.qstory.ai.kr', 'localhost', 'demo.qstory.ai.kr', 'qa.qstory.ai.kr.evil.com']) {
    assert.equal(qaServerForHost(host), 'dev');
  }
});

test('switch url keeps the path and query on the fixed origin', () => {
  assert.equal(qaServerSwitchUrl('prod', '/admin', '?story=SLEEP&activity=robot'), 'https://qa.qstory.ai.kr/admin?story=SLEEP&activity=robot');
  assert.equal(qaServerSwitchUrl('dev', '/admin/issues'), 'https://admin.qstory.ai.kr/admin/issues');
  assert.equal(new URL(qaServerSwitchUrl('prod', '//evil.com/x')).host, 'qa.qstory.ai.kr');
});
