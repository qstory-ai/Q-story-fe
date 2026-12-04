#!/usr/bin/env node
/**
 * 개발서버(develop)와 운영서버(main)의 코드 차이를 PR 단위로 정리해 JSON으로 쓴다.
 * QA 페이지가 이 JSON을 읽어 "개발서버에만 있는 변경"을 보여 준다(.github/workflows/qa-server-diff.yml).
 *
 * main은 develop을 통째로 머지하지 않고 release 브랜치로 골라 담는다. 그래서 커밋 SHA나 PR 번호로는
 * 무엇이 운영에 들어갔는지 알 수 없다. 대신 두 브랜치의 실제 파일 차이를 줄 단위로 구하고,
 * 그 줄을 누가 넣었는지 git blame --first-parent로 따라가 develop에 머지된 PR별로 묶는다.
 * 반대 방향(main에만 있는 줄)도 같은 방법으로 구한다.
 *
 * 사용: node scripts/qa-server-diff.mjs --repo fe=<FE 저장소 경로> --repo be=<BE 저장소 경로> --out server-diff.json
 * 각 저장소는 전체 기록(fetch-depth 0)과 origin/main, origin/develop이 있어야 한다.
 */
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const REPOS = {
  fe: { label: '웹 화면(FE)', github: 'qstory-ai/Q-story-fe' },
  be: { label: '서버(BE)', github: 'qstory-ai/Q-story-be' },
};
const DEV = 'origin/develop';
const PROD = 'origin/main';
/** 기능과 상관없는 파일. PR 기록 문서와 잠금 파일은 차이로 세지 않는다. */
const IGNORED = [':!docs/adr', ':!package-lock.json'];

function git(dir, args) {
  return execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
}

/** git diff -U0 출력에서 파일별로 head 쪽에 새로 생긴 줄 범위를 뽑는다. */
export function addedRanges(diff) {
  const ranges = new Map();
  let file = null;
  for (const line of diff.split('\n')) {
    if (line.startsWith('+++ ')) {
      file = line === '+++ /dev/null' ? null : line.slice(6);
      continue;
    }
    const hunk = /^@@ -\S+ \+(\d+)(?:,(\d+))? @@/.exec(line);
    if (!hunk || !file) continue;
    const start = Number(hunk[1]);
    const count = hunk[2] === undefined ? 1 : Number(hunk[2]);
    if (count > 0) ranges.set(file, [...(ranges.get(file) ?? []), [start, start + count - 1]]);
  }
  return ranges;
}

/** 커밋 제목에서 PR 번호와 사람이 읽을 제목을 뽑는다. 머지 커밋은 본문 첫 줄이 PR 제목이다. */
export function describeCommit(subject, body) {
  const merge = /^Merge pull request #(\d+) from \S+/.exec(subject);
  if (merge) {
    const title = body.split('\n').map(line => line.trim()).find(Boolean) ?? subject;
    return { pr: Number(merge[1]), title };
  }
  const numbers = [...subject.matchAll(/\(#(\d+)\)/g)].map(match => Number(match[1]));
  const title = subject.replace(/\s*\(#\d+\)/g, '').trim();
  return { pr: numbers.length ? numbers[numbers.length - 1] : null, title };
}

function attribute(dir, base, head) {
  const diff = git(dir, ['-c', 'core.quotePath=false', 'diff', '-U0', '--no-renames', '--no-color', base, head, '--', '.', ...IGNORED]);
  const byCommit = new Map();
  for (const [file, ranges] of addedRanges(diff)) {
    const args = ranges.flatMap(([start, end]) => ['-L', `${start},${end}`]);
    const blame = git(dir, ['blame', '--first-parent', '--porcelain', ...args, head, '--', file]);
    for (const line of blame.split('\n')) {
      const match = /^([0-9a-f]{40}) \d+ \d+/.exec(line);
      if (!match) continue;
      const entry = byCommit.get(match[1]) ?? { lines: 0, files: new Set() };
      entry.lines += 1;
      entry.files.add(file);
      byCommit.set(match[1], entry);
    }
  }
  return [...byCommit].map(([sha, entry]) => {
    const [subject, date, ...body] = git(dir, ['log', '-1', '--format=%s%n%cI%n%b', sha]).split('\n');
    return { sha: sha.slice(0, 7), date, ...describeCommit(subject, body.join('\n')), lines: entry.lines, files: [...entry.files].sort() };
  }).sort((a, b) => b.date.localeCompare(a.date));
}

function head(dir, ref) {
  const [sha, date, subject] = git(dir, ['log', '-1', '--format=%H%n%cI%n%s', ref]).split('\n');
  return { sha: sha.slice(0, 7), date, subject };
}

function main() {
  const args = process.argv.slice(2);
  const repos = [];
  let out = 'server-diff.json';
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === '--repo') {
      const [id, dir] = args[++index].split(/=(.*)/s);
      if (!REPOS[id]) throw new Error(`모르는 저장소: ${id}`);
      repos.push({ id, dir });
    } else if (args[index] === '--out') out = args[++index];
  }
  const report = {
    version: 1,
    generatedAt: new Date().toISOString(),
    repos: repos.map(({ id, dir }) => ({
      id,
      ...REPOS[id],
      dev: { branch: 'develop', ...head(dir, DEV) },
      prod: { branch: 'main', ...head(dir, PROD) },
      devOnly: attribute(dir, PROD, DEV),
      prodOnly: attribute(dir, DEV, PROD),
    })),
  };
  writeFileSync(out, `${JSON.stringify(report, null, 2)}\n`);
  for (const repo of report.repos) console.log(`${repo.id}: 개발에만 ${repo.devOnly.length}건, 운영에만 ${repo.prodOnly.length}건`);
}

// 테스트에서 함수만 가져다 쓸 때는 실행하지 않는다.
if (process.argv[1]?.endsWith('qa-server-diff.mjs')) main();
