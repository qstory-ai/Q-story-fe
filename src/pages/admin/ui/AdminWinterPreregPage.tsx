import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AdminWinterPreregApiError, isMailTarget, kstText, listWinterPreregs, orderStatusLabels, preregCsv, productLabels,
  type AdminPreregList,
} from '@/entities/admin-winter-prereg';
import { useAuth } from '@/entities/auth';
import { AdminSidebar, useQaAccess } from '@/features/qa-workspace';
import { QA_SERVERS, qaServerForHost } from '@/shared/qa';

/**
 * 관리자 사전신청 목록(겨울방학 그림책 모험대 1기). 승인 관리자만 본다.
 * 서버가 목록을 한 번에 보내고, 이메일 검색과 '메일 대상만' 거르기는 화면에서 한다. CSV는 지금 보이는 줄 그대로 받는다.
 * 위 숫자는 늘 취소하지 않은 신청 기준이다. 메일 대상은 1월 4일 안내 메일을 받기로 했고 아직 살아 있는 주문이 없는 신청이다.
 */
const entryLabels: Record<string, string> = { email: '메일', home_banner: '홈 배너', report: '리포트 배너', landing: '웹사이트' };
const message = (cause: unknown) => cause instanceof AdminWinterPreregApiError && cause.message ? cause.message : '사전신청 목록을 불러오지 못했어요.';

function download(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

function PreregWorkspace({ token, serverKey }: { token: string; serverKey: string }) {
  const [includeCanceled, setIncludeCanceled] = useState(false);
  const [mailOnly, setMailOnly] = useState(false);
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<AdminPreregList | null>(null);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    listWinterPreregs(token, includeCanceled, controller.signal).then(value => { setResult(value); setError(''); })
      .catch(cause => { if (!controller.signal.aborted) { setResult(null); setError(message(cause)); } });
    return () => controller.abort();
  }, [token, includeCanceled, version]);

  const rows = useMemo(() => {
    if (!result) return [];
    const q = query.trim().toLowerCase();
    return result.items.filter(item => (!mailOnly || isMailTarget(item)) && (!q || item.email.includes(q)));
  }, [result, query, mailOnly]);

  const reload = () => { setResult(null); setVersion(value => value + 1); };
  const s = result?.summary;
  const today = new Date().toISOString().slice(0, 10);

  return <>
    {s && <ul className="qa-prereg-summary" aria-label="사전신청 숫자">
      <li><strong>{s.active}</strong>신청 중</li>
      <li><strong>{s.members}</strong>회원</li>
      <li><strong>{s.guests}</strong>비회원</li>
      <li><strong>{s.mailOptIn}</strong>안내 메일 받기</li>
      <li><strong>{s.ordered}</strong>주문함</li>
      <li><strong>{s.mailTargets}</strong>1월 4일 메일 대상</li>
      <li><strong>{s.canceled}</strong>취소</li>
    </ul>}
    <form className="qa-subs-search qa-prereg-tools" role="search" onSubmit={event => event.preventDefault()}>
      <label className="qa-sr-only" htmlFor="qa-prereg-query">이메일 검색</label>
      <input id="qa-prereg-query" maxLength={100} value={query} placeholder="이메일" onChange={event => setQuery(event.target.value)} />
      <label><input type="checkbox" checked={includeCanceled} onChange={event => { setResult(null); setIncludeCanceled(event.target.checked); }} /> 취소 포함</label>
      <label><input type="checkbox" checked={mailOnly} onChange={event => setMailOnly(event.target.checked)} /> 메일 대상만</label>
      <button type="button" onClick={reload}>새로고침</button>
      <button type="button" disabled={!rows.length} onClick={() => download(preregCsv(rows), `winter-prereg-${serverKey}-${today}.csv`)}>CSV 받기</button>
    </form>
    {error && <p role="alert">{error}</p>}
    {!result && !error && <p role="status">사전신청 목록을 불러오고 있어요…</p>}
    {result && (!rows.length ? <p>{query || mailOnly ? '조건에 맞는 신청이 없어요.' : '아직 신청이 없어요.'}</p> : <>
      <p className="qa-mail-help">{rows.length}건 보는 중</p>
      <div className="qa-table-wrap"><table className="qa-accounts-table">
        <caption className="qa-sr-only">사전신청 목록</caption>
        <thead><tr><th scope="col">신청</th><th scope="col">이메일</th><th scope="col">1월 4일 안내 메일</th><th scope="col">유입</th><th scope="col">주문</th></tr></thead>
        <tbody>{rows.map(item => <tr key={item.id}>
          <td>{kstText(item.createdAt)}
            {item.canceledAt ? <small>취소 {kstText(item.canceledAt)}</small> : <small>신청 중</small>}</td>
          <td><strong>{item.email}</strong><span>{item.member ? '회원' : '비회원'}{item.product && item.product !== 'UNDECIDED' ? ` · ${productLabels[item.product] ?? item.product}` : ''}</span>
            {!item.confirmationSent && <small>확인 메일 못 보냄</small>}</td>
          <td>{item.purchaseMailOptIn ? '받기' : '안 받기'}{isMailTarget(item) && <small>메일 대상</small>}</td>
          <td>{item.entryFrom ? entryLabels[item.entryFrom] ?? item.entryFrom : '—'}{item.utmSource && <small>utm {item.utmSource}</small>}</td>
          <td>{item.orderStatus ? <>{orderStatusLabels[item.orderStatus]}<small>{item.orderNo}</small></> : '—'}</td>
        </tr>)}</tbody>
      </table></div>
    </>)}
  </>;
}

export function AdminWinterPreregPage() {
  const { state } = useAuth();
  const { canManageAccounts } = useQaAccess();
  const serverKey = qaServerForHost(window.location.hostname);
  const server = QA_SERVERS[serverKey];
  return <main className="qa-shell qa-dashboard"><AdminSidebar /><section className="qa-content">
    <span className="qa-environment">{server.label}</span><h1>사전신청</h1>
    <p className="qa-mail-help">겨울방학 그림책 모험대 1기 사전신청 목록이에요. 이메일이 그대로 보이니 CSV는 필요한 곳에만 써 주세요.</p>
    {canManageAccounts && state.status === 'authenticated' ? <PreregWorkspace key={state.token} token={state.token} serverKey={serverKey} />
      : <><p>승인 관리자만 이용할 수 있어요.</p><Link to="/qa">화면 QA로 돌아가기</Link></>}
  </section></main>;
}
