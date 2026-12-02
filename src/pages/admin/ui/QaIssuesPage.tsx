import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { QaSidebar, QaBuildInfo, qaDate, qaRelease, qaRequest, useQaResource, type QaIssue } from '@/features/qa-workspace';
import { QA_STATUSES, qaScreenLabel, type QaCheckStatus } from '@/shared/qa';

export function QaIssuesPage() {
  const [params, setParams] = useSearchParams();
  const page = Math.max(0, Number(params.get('page')) || 0);
  const filter = params.get('status') ?? '';
  const id = params.get('issue');
  const list = useQaResource<{ items: QaIssue[]; hasNext: boolean }>(`issues?page=${page}${filter ? '&status=' + encodeURIComponent(filter) : ''}`);
  const detail = useQaResource<QaIssue>(id ? `issues/${encodeURIComponent(id)}` : null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const update = async (issue: QaIssue, status: QaCheckStatus) => {
    setBusy(true); setError('');
    try {
      await qaRequest(list.token, `issues/${issue.id}`, { status, expectedVersion: issue.version, release: qaRelease() }, 'PATCH');
      list.refresh(); detail.refresh();
    } catch (failure) { setError(failure instanceof Error ? failure.message : '상태를 변경하지 못했어요.'); list.refresh(); detail.refresh(); }
    finally { setBusy(false); }
  };
  return <main className="qa-shell qa-dashboard"><QaSidebar /><section className="qa-content">
    <header className="qa-heading"><span className="qa-environment">팀 QA</span><h1>버그 제보</h1><p>같은 화면을 다시 열고, 고쳐진 내용을 함께 확인하세요.</p><QaBuildInfo /></header>
    <div className="qa-section-heading"><label>상태 필터<select value={filter} onChange={event => setParams(event.target.value ? { status: event.target.value } : {})}>
      <option value="">전체 상태</option>{Object.entries(QA_STATUSES).filter(([status]) => status !== 'UNREVIEWED').map(([status, label]) => <option key={status} value={status}>{label}</option>)}
    </select></label><button onClick={() => { list.refresh(); detail.refresh(); }}>새로고침</button></div>
    {(error || list.error || detail.error) && <p role="alert">{error || list.error || detail.error}</p>}
    {id && !detail.data && !detail.error && <p role="status">제보를 불러오고 있어요…</p>}
    {detail.data && <article className="qa-issue-detail">
      <div className="qa-section-heading"><h2>제보 내용</h2><button onClick={() => { const next = new URLSearchParams(params); next.delete('issue'); setParams(next); }}>상세 닫기</button></div>
      <p>{qaScreenLabel(detail.data.screen)}</p>
      <p className="qa-preserve">{detail.data.description}</p>
      <small>제보 {detail.data.reporter} · {qaDate(detail.data.createdAt)} · 화면 버전 {detail.data.release || '알 수 없음'} · 진행 상태 {detail.data.screen.runtimeStage}</small>
      <div className="qa-account-actions"><Link className="qa-primary" to={detail.data.path}>제보 화면 다시 열기</Link>
        <label>버그 상태<select disabled={busy} value={detail.data.status} onChange={event => void update(detail.data!, event.target.value as QaCheckStatus)}>
          {Object.entries(QA_STATUSES).filter(([status]) => status !== 'UNREVIEWED').map(([status, label]) => <option key={status} value={status}>{label}</option>)}
        </select></label></div>
      <p>마지막 확인: {detail.data.updatedBy} · {qaDate(detail.data.updatedAt)}</p>
      <small>다시 열면 같은 단계의 예시 상태로 시작합니다. 제보 당시 실제 대화는 아래 첨부에서 확인하세요.</small>
      <h3>첨부 대화</h3>{!detail.data.transcript.length && <p>첨부한 대화가 없어요.</p>}
      <ol className="qa-transcript">{detail.data.transcript.map((message, index) => <li key={index} className="qa-message"><strong>{message.role === 'CHILD' ? '테스트 입력' : message.role === 'ERROR' ? '오류' : 'AI'}{message.sample ? ' · 예시' : ''}</strong><small>{qaDate(message.at)}</small><span>{message.text}</span></li>)}</ol>
    </article>}
    {!list.data && !list.error && <p role="status">제보 목록을 불러오고 있어요…</p>}
    {list.data && !list.data.items.length && <p>이 상태의 제보가 없어요.</p>}
    <div className="qa-issue-list">{list.data?.items.map(issue => <article key={issue.id} className="qa-issue-card">
      <span className={`qa-status-badge qa-status-${issue.status.toLowerCase()}`}>{QA_STATUSES[issue.status]}</span>
      <button className="qa-issue-title" onClick={() => { const next = new URLSearchParams(params); next.set('issue', issue.id); setParams(next); }}>{issue.description}</button>
      <p>{qaScreenLabel(issue.screen)}</p><small>{issue.reporter} · {qaDate(issue.createdAt)} · 마지막 확인 {issue.updatedBy}</small>
      <Link className="qa-text-link" to={issue.path}>화면 다시 열기 →</Link>
    </article>)}</div>
    <div className="qa-pagination"><button disabled={page === 0} onClick={() => setParams({ status: filter, page: String(page - 1) })}>이전</button><span>{page + 1}쪽</span><button disabled={!list.data?.hasNext} onClick={() => setParams({ status: filter, page: String(page + 1) })}>다음</button></div>
  </section></main>;
}
