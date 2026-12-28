import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AdminSubscriptionApiError, changeSubscription, listSubscriptionLogs, listSubscriptions,
  type AdminPage, type SubscriptionAction, type SubscriptionItem, type SubscriptionLog, type SubscriptionStatus, type SubscriptionTarget,
} from '@/entities/admin-subscription';
import { useAuth } from '@/entities/auth';
import { AdminSidebar, useQaAccess } from '@/features/qa-workspace';
import { QA_SERVERS, qaServerForHost } from '@/shared/qa';
import { AdminWinterPassPanel } from './AdminWinterPassPanel';

/**
 * 관리자 이용권 관리. 개인(보호자·선생님)과 기관 이용권을 찾아서 새로 주기, 연장, 끝내기를 한다.
 * 세 번째 탭은 그림책 모험대 이용권(AdminWinterPassPanel)이다. 모험대는 구독과 따로 주문으로 열린다.
 * 서버가 매 요청마다 이용권을 다시 읽으므로 바꾼 내용은 그 회원의 다음 요청부터 바로 적용된다.
 * 바꿀 때 목록에서 본 만료 시각을 같이 보내고, 그 사이 다른 관리자나 결제가 바꿨으면 서버가 막는다(그때는 목록을 다시 읽는다).
 */
const DAY_MS = 24 * 60 * 60 * 1000;
const DAY_PRESETS = [7, 30, 90, 365];
const kindLabels: Record<SubscriptionTarget, string> = { PERSONAL: '개인 이용권', ORGANIZATION: '기관 이용권' };
type Tab = SubscriptionTarget | 'WINTER';
const tabLabels: Record<Tab, string> = { ...kindLabels, WINTER: '모험대 이용권' };
const statusLabels: Record<SubscriptionStatus, string> = { NONE: '없음', TRIALING: '체험 중', ACTIVE: '이용 중', EXPIRED: '끝남' };
const actionLabels: Record<SubscriptionAction, string> = { GRANT: '새로 주기', EXTEND: '연장', TERMINATE: '끝내기' };
const date = (value: string | null) => value ? new Date(value).toLocaleString('ko-KR') : '—';
const seatsText = (value: number | null) => value === null ? '제한 없음' : `${value}명`;
const message = (cause: unknown, fallback: string) => cause instanceof AdminSubscriptionApiError && cause.message ? cause.message : fallback;

type Draft = { item: SubscriptionItem; action: SubscriptionAction };

/** 바꾼 뒤 만료 시각 미리보기. 서버 계산(새로 주기는 지금부터, 연장은 지금 만료일부터)과 같다. */
function nextExpiry(draft: Draft, days: number) {
  if (draft.action === 'TERMINATE') return new Date();
  const base = draft.action === 'EXTEND' && draft.item.expiresAt ? new Date(draft.item.expiresAt).getTime() : Date.now();
  return new Date(base + days * DAY_MS);
}

function ChangeForm({ token, draft, onDone, onCancel }: { token: string; draft: Draft; onDone: (notice: string, stale: boolean) => void; onCancel: () => void }) {
  const { item, action } = draft;
  const organization = item.kind === 'ORGANIZATION';
  const terminate = action === 'TERMINATE';
  const [days, setDays] = useState('30');
  const [seats, setSeats] = useState(action === 'GRANT' || item.seats === null ? '' : String(item.seats));
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dayCount = Number(days);
  const daysValid = Number.isInteger(dayCount) && dayCount >= 1 && dayCount <= 366;
  const seatCount = seats.trim() ? Number(seats) : null;
  const seatsValid = seatCount === null || (Number.isInteger(seatCount) && seatCount >= 1 && seatCount <= 10000);
  const ready = reason.trim().length > 0 && reason.trim().length <= 200 && (terminate || (daysValid && seatsValid));
  const name = item.name || '(이름 없음)';

  const submit = async () => {
    if (!ready || busy) return;
    if (terminate && !window.confirm(`${name}의 이용권을 지금 끝낼까요? 바로 이용할 수 없게 돼요.`)) return;
    setBusy(true); setError('');
    try {
      const after = await changeSubscription(token, item, { action, days: terminate ? null : dayCount, seats: organization && !terminate ? seatCount : null, reason: reason.trim() });
      onDone(`${name}: ${actionLabels[action]} 완료. 지금 ${statusLabels[after.status]}, 만료 ${date(after.expiresAt)}`, false);
    } catch (cause) {
      const stale = cause instanceof AdminSubscriptionApiError && cause.status === 409;
      if (stale) onDone(message(cause, '다른 곳에서 먼저 바뀌었어요. 목록을 다시 불러왔어요.'), true);
      else setError(message(cause, '바꾸지 못했어요. 잠시 뒤 다시 해 주세요.'));
    } finally { setBusy(false); }
  };

  return <form className="qa-mail-form qa-subs-form" onSubmit={event => { event.preventDefault(); void submit(); }}>
    <h2>{name} {actionLabels[action]}</h2>
    <p className="qa-mail-help">{kindLabels[item.kind]} · 지금 {statusLabels[item.status]} · 만료 {date(item.expiresAt)}{organization && ` · 인원 ${seatsText(item.seats)}`}</p>
    {!terminate && <>
      <label className="qa-field-label" htmlFor="qa-subs-days">{action === 'GRANT' ? '오늘부터 며칠' : '지금 만료일에 며칠 더'} (1일부터 366일까지)</label>
      <div className="qa-subs-days">
        <input id="qa-subs-days" type="number" min={1} max={366} value={days} onChange={event => setDays(event.target.value)} />
        {DAY_PRESETS.map(value => <button type="button" key={value} aria-pressed={days === String(value)} onClick={() => setDays(String(value))}>{value}일</button>)}
      </div>
      {organization && <>
        <label className="qa-field-label" htmlFor="qa-subs-seats">인원 (비우면 {action === 'GRANT' ? '제한 없음' : '지금 인원 그대로'})</label>
        <input id="qa-subs-seats" type="number" min={1} max={10000} value={seats} onChange={event => setSeats(event.target.value)} />
      </>}
    </>}
    <label className="qa-field-label" htmlFor="qa-subs-reason">사유 (기록에 남아요, 200자까지)</label>
    <input id="qa-subs-reason" maxLength={200} value={reason} placeholder="예: 파일럿 기관 3개월 제공, 환불 처리" onChange={event => setReason(event.target.value)} />
    <p className="qa-mail-help">{terminate ? '저장하면 지금 시각으로 끝나요. 인원은 그대로 남아요.'
      : daysValid ? `저장하면 만료가 ${nextExpiry(draft, dayCount).toLocaleString('ko-KR')} 쯤이 돼요.` : '기간을 1일부터 366일 사이로 정해 주세요.'}</p>
    {!seatsValid && <p role="alert">인원은 1명부터 10000명까지 정할 수 있어요.</p>}
    {error && <p role="alert">{error}</p>}
    <div className="qa-mail-actions">
      <button type="button" disabled={busy} onClick={onCancel}>취소</button>
      <button type="submit" className="qa-primary" disabled={busy || !ready}>{actionLabels[action]}</button>
    </div>
  </form>;
}

function SubscriptionLogs({ token, version }: { token: string; version: number }) {
  const [page, setPage] = useState(0);
  const [result, setResult] = useState<AdminPage<SubscriptionLog> | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    listSubscriptionLogs(token, page, undefined, controller.signal).then(value => { setResult(value); setError(''); })
      .catch(cause => { if (!controller.signal.aborted) setError(message(cause, '변경 기록을 불러오지 못했어요.')); });
    return () => controller.abort();
  }, [token, page, version]);

  return <section aria-labelledby="qa-subs-logs">
    <div className="qa-section-heading"><h2 id="qa-subs-logs">변경 기록</h2></div>
    {error && <p role="alert">{error}</p>}
    {!result && !error && <p role="status">기록을 불러오고 있어요…</p>}
    {result && (!result.items.length ? <p>아직 바꾼 기록이 없어요.</p> : <div className="qa-table-wrap"><table className="qa-accounts-table">
      <caption className="qa-sr-only">이용권 변경 기록</caption>
      <thead><tr><th scope="col">언제</th><th scope="col">대상</th><th scope="col">한 일</th><th scope="col">바뀐 내용</th><th scope="col">사유</th></tr></thead>
      <tbody>{result.items.map(log => <tr key={log.id}>
        <td>{date(log.createdAt)}<small>{log.actorName ?? '—'}</small></td>
        <td><strong>{log.targetName ?? '(지워진 대상)'}</strong><span>{kindLabels[log.kind]}</span></td>
        <td>{actionLabels[log.action]}{log.days !== null && <small>{log.days}일</small>}</td>
        <td>{statusLabels[log.beforeStatus]} → {statusLabels[log.afterStatus]}<small>만료 {date(log.beforeExpiresAt)} → {date(log.afterExpiresAt)}</small>
          {log.kind === 'ORGANIZATION' && log.beforeSeats !== log.afterSeats && <small>인원 {seatsText(log.beforeSeats)} → {seatsText(log.afterSeats)}</small>}</td>
        <td>{log.reason}</td>
      </tr>)}</tbody>
    </table></div>)}
    {result && (page > 0 || result.hasNext) && <nav className="qa-pagination" aria-label="변경 기록 페이지">
      <button disabled={page === 0} onClick={() => { setResult(null); setPage(value => value - 1); }}>이전</button><span>{page + 1} 페이지</span>
      <button disabled={!result.hasNext} onClick={() => { setResult(null); setPage(value => value + 1); }}>다음</button>
    </nav>}
  </section>;
}

function SubscriptionWorkspace({ token }: { token: string }) {
  const [tab, setTab] = useState<Tab>('PERSONAL');
  return <>
    <div className="qa-mail-tabs" role="group" aria-label="이용권 종류">
      {(['PERSONAL', 'ORGANIZATION', 'WINTER'] as const).map(value => <button key={value} aria-pressed={tab === value} onClick={() => setTab(value)}>{tabLabels[value]}</button>)}
    </div>
    {tab === 'WINTER' ? <AdminWinterPassPanel token={token} /> : <SubscriptionList key={tab} token={token} kind={tab} />}
  </>;
}

function SubscriptionList({ token, kind }: { token: string; kind: SubscriptionTarget }) {
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [result, setResult] = useState<AdminPage<SubscriptionItem> | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    listSubscriptions(token, kind, query, page, controller.signal).then(value => { setResult(value); setError(''); })
      .catch(cause => { if (!controller.signal.aborted) { setResult(null); setError(message(cause, '이용권 목록을 불러오지 못했어요.')); } });
    return () => controller.abort();
  }, [token, kind, query, page, version]);

  const reload = () => { setResult(null); setVersion(value => value + 1); };
  const done = (text: string, stale: boolean) => {
    setNotice(stale ? '' : text);
    setError(stale ? text : '');
    setDraft(null);
    reload();
  };

  return <>
    <form className="qa-subs-search" role="search" onSubmit={event => { event.preventDefault(); setPage(0); setResult(null); setQuery(input.trim()); }}>
      <label className="qa-sr-only" htmlFor="qa-subs-query">검색</label>
      <input id="qa-subs-query" maxLength={100} value={input} placeholder={kind === 'PERSONAL' ? '이름, 아이디, 이메일' : '기관 이름, 기관 관리자 이름'} onChange={event => setInput(event.target.value)} />
      <button type="submit">찾기</button>
      <button type="button" onClick={reload}>새로고침</button>
    </form>
    {error && <p role="alert">{error}</p>}
    <p role="status">{notice}</p>
    {draft && <ChangeForm key={`${draft.item.id}-${draft.action}`} token={token} draft={draft} onDone={done} onCancel={() => setDraft(null)} />}
    {!result && !error && <p role="status">이용권 목록을 불러오고 있어요…</p>}
    {result && <>
      {!result.items.length ? <p>{query ? '찾는 대상이 없어요.' : '아직 대상이 없어요.'}</p> : <div className="qa-table-wrap"><table className="qa-accounts-table">
        <caption className="qa-sr-only">{kindLabels[kind]} 목록</caption>
        <thead><tr><th scope="col">{kind === 'PERSONAL' ? '계정' : '기관'}</th><th scope="col">상태</th><th scope="col">만료</th>{kind === 'ORGANIZATION' && <th scope="col">인원</th>}<th scope="col">관리</th></tr></thead>
        <tbody>{result.items.map(item => <tr key={item.id}>
          <td><strong>{item.name || '(이름 없음)'}</strong>{item.detail && <span>{item.detail}</span>}{item.qaTestAccount && <small>QA 테스트 계정</small>}</td>
          <td><span className={`qa-access-badge qa-subs-${item.status.toLowerCase()}`}>{statusLabels[item.status]}</span></td>
          <td>{date(item.expiresAt)}{item.updatedAt && <small>최근 변경: {date(item.updatedAt)}</small>}</td>
          {kind === 'ORGANIZATION' && <td>{seatsText(item.seats)}</td>}
          <td><div className="qa-account-actions">
            {!item.active && <button className="qa-primary" onClick={() => setDraft({ item, action: 'GRANT' })}>새로 주기</button>}
            {item.active && <button onClick={() => setDraft({ item, action: 'EXTEND' })}>연장</button>}
            {item.active && <button onClick={() => setDraft({ item, action: 'TERMINATE' })}>끝내기</button>}
          </div></td>
        </tr>)}</tbody>
      </table></div>}
      <nav className="qa-pagination" aria-label="이용권 목록 페이지">
        <button disabled={page === 0} onClick={() => { setResult(null); setPage(value => value - 1); }}>이전</button><span>{page + 1} 페이지</span>
        <button disabled={!result.hasNext} onClick={() => { setResult(null); setPage(value => value + 1); }}>다음</button>
      </nav>
    </>}
    <SubscriptionLogs token={token} version={version} />
  </>;
}

export function AdminSubscriptionsPage() {
  const { state } = useAuth();
  const { canManageAccounts } = useQaAccess();
  const server = QA_SERVERS[qaServerForHost(window.location.hostname)];
  return <main className="qa-shell qa-dashboard"><AdminSidebar /><section className="qa-content">
    <span className="qa-environment">{server.label}</span><h1>이용권 관리</h1>
    {server === QA_SERVERS.prod
      ? <p className="qa-mail-warning">운영서버예요. 여기서 바꾸면 실제 회원 이용권이 바로 바뀌어요.</p>
      : <p className="qa-mail-help">개발서버예요. 개발서버 계정 이용권만 바뀌어요.</p>}
    {canManageAccounts && state.status === 'authenticated' ? <SubscriptionWorkspace key={state.token} token={state.token} />
      : <><p>승인 관리자만 이용할 수 있어요.</p><Link to="/qa">화면 QA로 돌아가기</Link></>}
  </section></main>;
}
