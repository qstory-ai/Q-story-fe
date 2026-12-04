/**
 * 개발서버(develop)와 운영서버(main)의 코드 차이. scripts/qa-server-diff.mjs가 GitHub Actions에서
 * 만들어 qa-server-diff 브랜치에 올린 JSON을 QA 페이지가 읽는다.
 */
export const QA_SERVER_DIFF_URL = 'https://raw.githubusercontent.com/qstory-ai/Q-story-fe/qa-server-diff/server-diff.json';

export type QaDiffChange = {
  sha: string;
  date: string;
  pr: number | null;
  title: string;
  /** 이 PR이 넣었는데 다른 서버에는 없는 줄 수. */
  lines: number;
  files: string[];
};

export type QaDiffHead = { branch: string; sha: string; date: string; subject: string };

export type QaDiffRepo = {
  id: string;
  label: string;
  github: string;
  dev: QaDiffHead;
  prod: QaDiffHead;
  devOnly: QaDiffChange[];
  prodOnly: QaDiffChange[];
};

export type QaServerDiff = { version: 1; generatedAt: string; repos: QaDiffRepo[] };

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const text = (value: unknown) => (typeof value === 'string' ? value : '');

function change(value: unknown): QaDiffChange | null {
  if (!isRecord(value) || !text(value.sha)) return null;
  return {
    sha: text(value.sha),
    date: text(value.date),
    pr: typeof value.pr === 'number' && Number.isInteger(value.pr) ? value.pr : null,
    title: text(value.title) || text(value.sha),
    lines: typeof value.lines === 'number' ? value.lines : 0,
    files: Array.isArray(value.files) ? value.files.filter((file): file is string => typeof file === 'string') : [],
  };
}

function head(value: unknown, branch: string): QaDiffHead {
  const record = isRecord(value) ? value : {};
  return { branch: text(record.branch) || branch, sha: text(record.sha), date: text(record.date), subject: text(record.subject) };
}

const changes = (value: unknown) => (Array.isArray(value) ? value.map(change).filter((item): item is QaDiffChange => item !== null) : []);

/** 받은 JSON을 화면에서 쓸 모양으로 맞춘다. 모양이 다르면 null(화면은 "불러오지 못했어요"). */
export function parseQaServerDiff(value: unknown): QaServerDiff | null {
  if (!isRecord(value) || value.version !== 1 || !Array.isArray(value.repos)) return null;
  const repos = value.repos.flatMap((repo): QaDiffRepo[] => {
    if (!isRecord(repo) || !text(repo.id) || !text(repo.github)) return [];
    return [{
      id: text(repo.id),
      label: text(repo.label) || text(repo.id),
      github: text(repo.github),
      dev: head(repo.dev, 'develop'),
      prod: head(repo.prod, 'main'),
      devOnly: changes(repo.devOnly),
      prodOnly: changes(repo.prodOnly),
    }];
  });
  return { version: 1, generatedAt: text(value.generatedAt), repos };
}

/** PR이 있으면 PR 주소, 없으면 커밋 주소. */
export function qaDiffLink(github: string, item: Pick<QaDiffChange, 'pr' | 'sha'>) {
  return item.pr === null ? `https://github.com/${github}/commit/${item.sha}` : `https://github.com/${github}/pull/${item.pr}`;
}
