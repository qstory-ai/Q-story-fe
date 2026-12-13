import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Bug, RefreshCw } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { QaSidebar, QaBuildInfo, QaIssueShot, qaDate, qaRelease, qaRequest, useQaResource, type QaIssue } from '@/features/qa-workspace';
import { listStories, type StoryCatalogEntry } from '@/entities/story';
import { QA_STATUSES, qaScreenLabel, type QaCheckStatus } from '@/shared/qa';

const issueStatuses = Object.entries(QA_STATUSES).filter(([status]) => status !== 'UNREVIEWED');
const statusHint = { ISSUE: '발견한 문제를 확인하고 있어요.', RETEST: '수정한 내용을 화면에서 다시 확인해 주세요.', PASSED: '수정된 동작을 확인했어요.' };

export function QaIssuesPage() {
  const [params, setParams] = useSearchParams();
  const rawPage = Number(params.get('page'));
  const page = Number.isFinite(rawPage) ? Math.max(0, Math.floor(rawPage)) : 0;
  const filter = issueStatuses.some(([status]) => status === params.get('status')) ? params.get('status')! : '';
  const story = params.get('story') ?? '';
  const id = params.get('issue');
  const list = useQaResource<{ items: QaIssue[]; hasNext: boolean }>(`issues?page=${page}${filter ? '&status=' + encodeURIComponent(filter) : ''}${story ? '&storyId=' + encodeURIComponent(story) : ''}`);
  const detail = useQaResource<QaIssue>(id ? `issues/${encodeURIComponent(id)}` : null);
  const [stories, setStories] = useState<StoryCatalogEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const lastOpened = useRef('');
  const listScroll = useRef(0);
  const shell = useRef<HTMLElement>(null);
  const issueButtons = useRef(new Map<string, HTMLButtonElement>());
  useEffect(() => { let active = true; void listStories().then(items => { if (active) setStories(items); }).catch(() => {}); return () => { active = false; }; }, []);
  useEffect(() => {
    if (id && detail.data?.id === id) { detailHeading.current?.focus(); shell.current?.scrollTo(0, 0); }
    if (!id && list.data) {
      issueButtons.current.get(lastOpened.current)?.focus({ preventScroll: true });
      shell.current?.scrollTo(0, listScroll.current);
    }
    // Focus only on a detail/list transition, not each background refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, detail.data?.id, Boolean(list.data)]);
  const setFilter = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    next.delete('page'); next.delete('issue'); setParams(next); setError(''); setNotice(''); listScroll.current = 0;
  };
  const closeDetail = () => { const next = new URLSearchParams(params); next.delete('issue'); setParams(next); setError(''); setNotice(''); };
  const update = async (issue: QaIssue, status: QaCheckStatus) => {
    setBusy(true); setError(''); setNotice('');
    try {
      await qaRequest(list.token, `issues/${issue.id}`, { status, expectedVersion: issue.version, release: qaRelease() }, 'PATCH');
      list.refresh(); detail.refresh(); setNotice(`‘${QA_STATUSES[status]}’으로 변경했어요.`);
    } catch (failure) { setError(failure instanceof Error ? failure.message : '상태를 변경하지 못했어요.'); list.refresh(); detail.refresh(); }
    finally { setBusy(false); }
  };
  const openScreenState = (issueId: string) => { const next = new URLSearchParams(params); next.set('issue', issueId); return { qaReturnTo: '/admin/issues?' + next.toString() }; };
  const changePage = (nextPage: number) => { const next = new URLSearchParams(params); next.set('page', String(nextPage)); next.delete('issue'); setParams(next); listScroll.current = 0; shell.current?.scrollTo(0, 0); };

  return <main ref={shell} className="qa-shell qa-dashboard"><QaSidebar /><section className="qa-content">
    <header className="qa-heading qa-home-heading"><div><span className="qa-eyebrow">TEAM QA</span><h1>버그 제보</h1><p>문제 확인부터 수정 검증까지, 팀의 진행 상황을 한곳에서.</p></div><span className="qa-environment">개발서버</span></header>
    {id ? <>
      <button className="qa-detail-back" onClick={closeDetail}><ArrowLeft size={15} aria-hidden="true" />제보 목록으로</button>
      {(error || detail.error) && <p className="qa-inline-error" role="alert">{error || detail.error} <button onClick={detail.refresh}>다시 불러오기</button></p>}
      {!detail.data && !detail.error && <div className="qa-empty" role="status">제보를 불러오고 있어요…</div>}
      {detail.data && <article className="qa-issue-detail">
        <div className="qa-detail-heading"><h2 ref={detailHeading} tabIndex={-1}>제보 내용</h2><span className={`qa-status-badge qa-status-${detail.data.status.toLowerCase()}`}>{QA_STATUSES[detail.data.status]}</span></div>
        <p>{qaScreenLabel(detail.data.screen)}</p>
        <p className="qa-preserve">{detail.data.description}</p>
        {detail.data.situation && <><h3>상황</h3><p className="qa-preserve">{detail.data.situation}</p></>}
        {detail.data.screenshot && <QaIssueShot issueId={detail.data.id} token={detail.token} />}
        <div className="qa-issue-meta"><span>제보 {detail.data.reporter}</span><span>{qaDate(detail.data.createdAt)}</span><span>화면 버전 {detail.data.release || '알 수 없음'}</span></div>
        <div className="qa-review-bar">
          <label>버그 상태<select disabled={busy} value={detail.data.status} onChange={event => void update(detail.data!, event.target.value as QaCheckStatus)}>
            {issueStatuses.map(([status, label]) => <option key={status} value={status}>{label}</option>)}
          </select></label><div><p>{statusHint[detail.data.status]}</p><small>마지막 확인: {detail.data.updatedBy} · {qaDate(detail.data.updatedAt)}</small></div>
          <Link className="qa-primary" state={openScreenState(detail.data.id)} to={detail.data.path}>제보 화면 다시 열기 <ArrowUpRight size={16} aria-hidden="true" /></Link>
        </div>
        <div role="status" className="qa-review-notice">{notice}</div>
        <p className="qa-footnote">화면을 다시 열면 같은 단계의 예시 상태로 시작해요. 제보 당시 실제 대화는 첨부 기록에서 확인하세요.</p>
        <details open={detail.data.transcript.length > 0}><summary>첨부 대화 · {detail.data.transcript.length}줄</summary>
          {!detail.data.transcript.length && <p>첨부한 대화가 없어요.</p>}
          <ol className="qa-transcript">{detail.data.transcript.map((message, index) => <li key={index} className="qa-message"><strong>{message.role === 'CHILD' ? '테스트 입력' : message.role === 'ERROR' ? '오류' : 'AI'}{message.sample ? ' · 예시' : ''}</strong><small>{qaDate(message.at)}</small><span>{message.text}</span></li>)}</ol>
        </details>
        <details className="qa-report-metadata"><summary>화면 정보</summary><code className="qa-wrap">{detail.data.path}</code><small>진행 상태: {detail.data.screen.runtimeStage}</small>
          {detail.data.environment && Object.keys(detail.data.environment).length > 0 && <dl className="qa-environment-list">{Object.entries(detail.data.environment).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>}</details>
      </article>}
    </> : <>
      <div className="qa-issue-filters">
        <label><span className="qa-sr-only">책 필터</span><select aria-label="책 필터" value={story} onChange={event => setFilter('story', event.target.value)}><option value="">전체 책</option>{story && !stories.some(item => item.storyId === story) && <option value={story}>{story}</option>}{stories.map(item => <option key={item.storyId} value={item.storyId}>{item.title}</option>)}</select></label>
        <div className="qa-filter-tabs" aria-label="제보 상태 필터"><button aria-pressed={!filter} onClick={() => setFilter('status', '')}>전체 상태</button>{issueStatuses.map(([status, label]) => <button key={status} aria-pressed={filter === status} onClick={() => setFilter('status', status)}>{label}</button>)}</div>
        <button className="qa-icon-button" aria-label="제보 목록 새로고침" onClick={list.refresh}><RefreshCw size={17} aria-hidden="true" /></button>
      </div>
      {list.error && <p className="qa-inline-error" role="alert">{list.error} <button onClick={list.refresh}>다시 불러오기</button></p>}
      {!list.data && !list.error && <div className="qa-empty" role="status">제보 목록을 불러오고 있어요…</div>}
      {list.data && !list.data.items.length && <div className="qa-empty"><Bug size={30} aria-hidden="true" /><p>{filter || story ? '선택한 조건의 제보가 없어요.' : '아직 제보한 버그가 없어요.'}</p>{filter || story ? <button onClick={() => setParams({})}>필터 초기화</button> : <Link className="qa-text-link" to="/admin">QA 화면 확인하러 가기 →</Link>}</div>}
      <div className="qa-issue-list">{list.data?.items.map(issue => <article key={issue.id} className="qa-issue-card">
        <span className={`qa-status-badge qa-status-${issue.status.toLowerCase()}`}>{QA_STATUSES[issue.status]}</span>
        <div><button ref={element => { if (element) issueButtons.current.set(issue.id, element); else issueButtons.current.delete(issue.id); }} className="qa-issue-title" onClick={() => { lastOpened.current = issue.id; listScroll.current = shell.current?.scrollTop ?? 0; setError(''); setNotice(''); const next = new URLSearchParams(params); next.set('issue', issue.id); setParams(next); }}>{issue.description}</button>
          <p>{qaScreenLabel(issue.screen)}</p><small>{issue.reporter} · {qaDate(issue.createdAt)} · 마지막 확인 {issue.updatedBy}</small></div>
        <Link className="qa-text-link" state={openScreenState(issue.id)} to={issue.path}>화면 열기 <ArrowUpRight size={14} aria-hidden="true" /></Link>
      </article>)}</div>
      {list.data && (page > 0 || list.data.hasNext) && <div className="qa-pagination"><button disabled={page === 0} onClick={() => changePage(page - 1)}>이전</button><span>{page + 1}쪽</span><button disabled={!list.data.hasNext} onClick={() => changePage(page + 1)}>다음</button></div>}
    </>}
    <footer className="qa-workspace-footer"><QaBuildInfo /></footer>
  </section></main>;
}
