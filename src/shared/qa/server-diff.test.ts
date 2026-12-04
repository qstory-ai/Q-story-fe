import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseQaServerDiff, qaDiffLink } from './server-diff';

const sample = {
  version: 1,
  generatedAt: '2026-12-04T08:00:00.000Z',
  repos: [{
    id: 'fe', label: '웹 화면(FE)', github: 'qstory-ai/Q-story-fe',
    dev: { branch: 'develop', sha: '84942fc', date: '2026-12-04T16:23:06+09:00', subject: 'fix' },
    prod: { branch: 'main', sha: 'c55d476', date: '2026-12-03T16:52:10+09:00', subject: 'release' },
    devOnly: [{ sha: '84942fc', date: '2026-12-04T16:23:06+09:00', pr: 316, title: '첫 마이크', lines: 217, files: ['a.ts'] }],
    prodOnly: [{ sha: 'c2af0bf', date: '2026-09-21T00:00:00+09:00', pr: null, title: '옛 커밋', lines: 12, files: ['b.ts'] }],
  }],
};

test('스크립트가 만든 JSON을 그대로 읽는다', () => {
  const diff = parseQaServerDiff(sample);
  assert.equal(diff?.repos.length, 1);
  assert.equal(diff?.repos[0]?.devOnly[0]?.pr, 316);
  assert.equal(diff?.repos[0]?.prodOnly[0]?.pr, null);
});

test('모양이 다르면 null, 깨진 항목은 건너뛴다', () => {
  assert.equal(parseQaServerDiff({ version: 2, repos: [] }), null);
  assert.equal(parseQaServerDiff('nope'), null);
  const diff = parseQaServerDiff({ ...sample, repos: [{ ...sample.repos[0], devOnly: [null, { sha: 'abc1234', pr: '7', files: [1, 'x.ts'] }] }, { id: '' }] });
  assert.equal(diff?.repos.length, 1);
  assert.deepEqual(diff?.repos[0]?.devOnly, [{ sha: 'abc1234', date: '', pr: null, title: 'abc1234', lines: 0, files: ['x.ts'] }]);
});

test('PR이 없으면 커밋 주소로 잇는다', () => {
  assert.equal(qaDiffLink('qstory-ai/Q-story-fe', { pr: 316, sha: '84942fc' }), 'https://github.com/qstory-ai/Q-story-fe/pull/316');
  assert.equal(qaDiffLink('qstory-ai/Q-story-be', { pr: null, sha: 'c2af0bf' }), 'https://github.com/qstory-ai/Q-story-be/commit/c2af0bf');
});
