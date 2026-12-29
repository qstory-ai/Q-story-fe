import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/entities/auth';
import {
  fetchAdminAdventureReports, generateAdminAdventureReport, readAdventureRecord, readReportInsights, saveAdminAdventureReport,
  WinterOrderApiError, type AdminAdventureReportRow,
} from '@/entities/winter-order';
import { AdminSidebar, useQaAccess } from '@/features/qa-workspace';
import { QA_SERVERS, qaServerForHost } from '@/shared/qa';

/**
 * 그림책 모험대 주간 리포트 정리 글 관리. 승인 관리자만 본다.
 * 서버가 매시 아이 기록으로 정리 글(insights)을 만든다. 여기서는 아이 기록과 정리 글을 나란히 보고,
 * AI로 다시 정리하거나 JSON을 직접 고쳐 저장한다. 손으로 저장한 글은 source가 MANUAL이 되어 자동 정리가 덮어쓰지 않는다.
 * 비우기로 저장하면 보호자 리포트에서 정리 글 칸이 다시 숨는다.
 */
const WEEKS = [1, 2, 3, 4] as const;
const STEP_LABELS: Record<string, string> = { READ: '월 · 읽기', TALK: '수 · 대화', CREATE: '금 · 만들기' };
const message = (cause: unknown, fallback: string) => (cause instanceof WinterOrderApiError && cause.message ? cause.message : fallback);
const kst = (value: string | null) => (value ? new Date(value).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', dateStyle: 'short', timeStyle: 'short' }) : '—');
const pretty = (value: Record<string, unknown> | null) => (value && Object.keys(value).length ? JSON.stringify(value, null, 2) : '');

/** 아이가 남긴 말만 줄로 모은다. 정리 글이 아이 말을 제대로 옮겼는지 대 보는 용도다. */
function childLines(payload: Record<string, unknown> | null): string[] {
  const record = readAdventureRecord(payload);
  const lines = [
    record.cover && `표지: ${record.cover}`,
    record.summer && `내 여름: ${record.summer}`,
    record.questions[0] && `질문: ${record.questions[0]}`,
    typeof payload?.question === 'string' && payload.question.trim() && `질문: ${payload.question.trim()}`,
    ...record.ideas.map((idea) => `생각: ${idea}`),
    record.design.some(Boolean) && `설계 노트: ${record.design.map((value) => value || '(빈칸)').join(' / ')}`,
    record.title && `작품: ${record.title}`,
  ];
  const said = record.turns.filter((turn) => turn.from === 'child').map((turn) => `말: ${turn.text}`);
  return [...new Set([...lines.filter((line): line is string => !!line), ...said])];
}

function ReportRow({ token, week, row, onSaved }: { token: string; week: number; row: AdminAdventureReportRow; onSaved: (insights: Record<string, unknown>) => void }) {
  const [draft, setDraft] = useState(pretty(row.insights));
  const [busy, setBusy] = useState<'generate' | 'save' | null>(null);
  const [notice, setNotice] = useState('');

  const source = typeof row.insights?.source === 'string' ? row.insights.source : null;
  const preview = readReportInsights(row.insights);

  const generate = async () => {
    setBusy('generate');
    setNotice('');
    try {
      const insights = await generateAdminAdventureReport(token, row.childId, week);
      onSaved(insights);
      setDraft(pretty(insights));
      setNotice('AI로 다시 정리했어요.');
    } catch (cause) {
      setNotice(message(cause, '다시 정리하지 못했어요.'));
    } finally {
      setBusy(null);
    }
  };

  const save = async (text: string) => {
    let insights: Record<string, unknown> = {};
    if (text.trim()) {
      try {
        const parsed: unknown = JSON.parse(text);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('object');
        insights = parsed as Record<string, unknown>;
      } catch {
        setNotice('JSON 모양이 맞지 않아요. { 로 시작하는 객체여야 해요.');
        return;
      }
    }
    setBusy('save');
    setNotice('');
    try {
      const saved = await saveAdminAdventureReport(token, row.childId, week, insights);
      onSaved(saved);
      setDraft(pretty(saved));
      setNotice(Object.keys(insights).length ? '저장했어요. 자동 정리가 이 글을 덮어쓰지 않아요.' : '비웠어요. 보호자 화면에서 정리 글이 숨어요.');
    } catch (cause) {
      setNotice(message(cause, '저장하지 못했어요.'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <details className="qa-adventure-report">
      <summary>
        <strong>{row.name}</strong>
        <span>{row.steps.map((step) => STEP_LABELS[step.step] ?? step.step).join(', ') || '기록 없음'}</span>
        <small>{row.insights && Object.keys(row.insights).length ? `정리 글 ${source ?? ''} · ${kst(row.insightsUpdatedAt)}` : '정리 글 없음'}</small>
      </summary>
      <div className="qa-adventure-report-body">
        <section aria-label="아이 기록">
          <h3>아이 기록</h3>
          {row.steps.map((step) => (
            <div key={step.step}>
              <h4>{STEP_LABELS[step.step] ?? step.step} <small>{kst(step.completedAt)}</small></h4>
              <ul>{childLines(step.payload).map((line) => <li key={line}>{line}</li>)}</ul>
              {typeof step.payload?.imageUrl === 'string' && <img src={step.payload.imageUrl} alt="작품 그림" width={240} />}
            </div>
          ))}
        </section>
        <section aria-label="정리 글">
          <h3>정리 글</h3>
          {preview.highlight && <p><strong>하이라이트</strong> “{preview.highlight.quote}” {preview.highlight.body}</p>}
          {preview.observations.map((item) => <p key={item.title}><strong>{item.title}</strong> {item.body}</p>)}
          {preview.talk && <p><strong>대화 열기</strong> {preview.talk.opener}</p>}
          <label className="qa-sr-only" htmlFor={`insights-${row.childId}`}>정리 글 JSON</label>
          <textarea id={`insights-${row.childId}`} rows={14} spellCheck={false} value={draft} onChange={(event) => setDraft(event.target.value)} />
          <div className="qa-adventure-report-actions">
            <button type="button" disabled={!!busy || !row.steps.length} onClick={generate}>{busy === 'generate' ? '정리하는 중…' : 'AI로 다시 정리'}</button>
            <button type="button" disabled={!!busy} onClick={() => save(draft)}>{busy === 'save' ? '저장하는 중…' : '고친 글 저장'}</button>
            <button type="button" disabled={!!busy || !draft.trim()} onClick={() => save('')}>비우기</button>
          </div>
          {notice && <p role="status">{notice}</p>}
        </section>
      </div>
    </details>
  );
}

function ReportsWorkspace({ token }: { token: string }) {
  const [week, setWeek] = useState<number>(1);
  const [rows, setRows] = useState<AdminAdventureReportRow[] | null>(null);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetchAdminAdventureReports(token, week, { signal: controller.signal })
      .then((value) => { setRows(value); setError(''); })
      .catch((cause) => { if (!controller.signal.aborted) setError(message(cause, '리포트 목록을 불러오지 못했어요.')); });
    return () => controller.abort();
  }, [token, week, version]);

  const replace = (childId: string, insights: Record<string, unknown>) =>
    setRows((current) => current?.map((row) => (row.childId === childId ? { ...row, insights, insightsUpdatedAt: new Date().toISOString() } : row)) ?? null);

  return <>
    <form className="qa-subs-search" onSubmit={(event) => event.preventDefault()}>
      <label htmlFor="qa-adventure-week">주차</label>
      <select id="qa-adventure-week" value={week} onChange={(event) => { setRows(null); setWeek(Number(event.target.value)); }}>
        {WEEKS.map((value) => <option key={value} value={value}>{value}주차</option>)}
      </select>
      <button type="button" onClick={() => { setRows(null); setVersion((value) => value + 1); }}>새로고침</button>
    </form>
    {error && <p role="alert">{error}</p>}
    {!rows && !error && <p role="status">리포트 목록을 불러오고 있어요…</p>}
    {rows && (!rows.length ? <p>이 주차에 기록을 남긴 아이가 없어요.</p> : <>
      <p className="qa-mail-help">{rows.length}명 · 정리 글 있는 아이 {rows.filter((row) => row.insights && Object.keys(row.insights).length).length}명</p>
      {rows.map((row) => <ReportRow key={row.childId} token={token} week={week} row={row} onSaved={(insights) => replace(row.childId, insights)} />)}
    </>)}
  </>;
}

export function AdminAdventureReportsPage() {
  const { state } = useAuth();
  const { canManageAccounts } = useQaAccess();
  const server = QA_SERVERS[qaServerForHost(window.location.hostname)];
  return <main className="qa-shell qa-dashboard"><AdminSidebar /><section className="qa-content">
    <span className="qa-environment">{server.label}</span><h1>모험대 리포트</h1>
    <p className="qa-mail-help">아이 기록과 주간 리포트 정리 글을 같이 봐요. 손으로 고쳐 저장한 글은 매시 자동 정리가 덮어쓰지 않아요. 아이 이름과 말이 그대로 보이니 화면 공유할 때 조심해 주세요.</p>
    {canManageAccounts && state.status === 'authenticated' ? <ReportsWorkspace key={state.token} token={state.token} />
      : <><p>승인 관리자만 이용할 수 있어요.</p><Link to="/qa">화면 QA로 돌아가기</Link></>}
  </section></main>;
}
