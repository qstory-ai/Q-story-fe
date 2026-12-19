import { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { QA_SERVER_DIFF_URL, parseQaServerDiff, qaDiffLink, type QaDiffChange, type QaDiffRepo, type QaServerDiff as Diff } from '@/shared/qa';
import { qaDate } from './QaBuildInfo';

function ChangeList({ repo, items }: { repo: QaDiffRepo; items: QaDiffChange[] }) {
  return <ul className="qa-diff-list">{items.map(item => <li key={item.sha}>
    <a href={qaDiffLink(repo.github, item)} target="_blank" rel="noreferrer">{item.pr === null ? item.sha : `#${item.pr}`} <ExternalLink size={11} aria-hidden="true" /></a>
    <span className="qa-diff-title">{item.title}</span>
    <small title={item.files.join('\n')}>{qaDate(item.date)} · {item.lines}줄 · 파일 {item.files.length}개</small>
  </li>)}</ul>;
}

/**
 * 개발서버(develop)에는 있고 운영서버(main)에는 아직 없는 변경을 PR 단위로 보여 준다.
 * 운영에서 안 되는 게 개발에서 되면, 여기 있는 PR이 아직 운영에 안 들어가서다.
 */
export function QaServerDiff({ open = false }: { open?: boolean }) {
  const [diff, setDiff] = useState<Diff | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch(QA_SERVER_DIFF_URL, { cache: 'no-store', signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10_000)]) })
      .then(response => { if (!response.ok) throw new Error(); return response.json() as Promise<unknown>; })
      .then(value => { const parsed = parseQaServerDiff(value); if (!parsed) throw new Error(); setDiff(parsed); setState('ready'); })
      .catch(() => { if (!controller.signal.aborted) setState('error'); });
    return () => controller.abort();
  }, [attempt]);

  const total = diff?.repos.reduce((sum, repo) => sum + repo.devOnly.length, 0) ?? 0;
  return <details className="qa-server-diff" open={open}>
    <summary><strong>개발서버와 운영서버 차이</strong>
      <span>{state === 'loading' ? '불러오는 중…' : state === 'error' ? '불러오지 못했어요'
        : total === 0 ? '차이 없음' : `개발서버에만 ${total}건 (${diff!.repos.map(repo => `${repo.label} ${repo.devOnly.length}`).join(' · ')})`}</span></summary>
    {state === 'error' && <p className="qa-inline-error" role="alert">차이 목록을 불러오지 못했어요. <button onClick={() => { setState('loading'); setAttempt(value => value + 1); }}>다시 불러오기</button></p>}
    {state === 'ready' && diff && <>
      <p className="qa-diff-note">develop과 main 브랜치의 실제 코드 차이를 PR별로 묶었어요. 개발서버에서 되는데 운영서버에서 안 되면 아래 PR이 아직 운영에 안 들어간 거예요. 기준 {qaDate(diff.generatedAt)} · 30분마다, 그리고 develop·main에 머지될 때 새로 계산해요.</p>
      {diff.repos.map(repo => <section className="qa-diff-repo" key={repo.id} aria-label={`${repo.label} 차이`}>
        <h3>{repo.label}</h3>
        <p className="qa-diff-heads">개발 <code>{repo.dev.sha}</code> {qaDate(repo.dev.date)} · 운영 <code>{repo.prod.sha}</code> {qaDate(repo.prod.date)}</p>
        {repo.devOnly.length ? <ChangeList repo={repo} items={repo.devOnly} /> : <p className="qa-diff-empty">개발서버에만 있는 변경이 없어요.</p>}
        {repo.prodOnly.length > 0 && <details className="qa-diff-prod-only"><summary>운영서버에만 있는 줄 {repo.prodOnly.reduce((sum, item) => sum + item.lines, 0)}줄</summary>
          <p className="qa-diff-note">운영에 바로 넣은 수정이나 머지 충돌을 정리한 흔적이에요. 대부분 몇 줄짜리라 화면 차이는 거의 없어요.</p>
          <ChangeList repo={repo} items={repo.prodOnly} /></details>}
      </section>)}
    </>}
  </details>;
}
