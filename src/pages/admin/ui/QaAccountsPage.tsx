import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthApiError, listQaAccounts, reviewQaAccount, useAuth, type QaAccount, type QaStatus } from '@/entities/auth';
import { AdminSidebar, useQaAccess } from '@/features/qa-workspace';

const statusLabels: Record<QaStatus, string> = { PENDING: '승인 대기', APPROVED: '이용 가능', REJECTED: '반려', SUSPENDED: '이용 중지' };
const date = (value: string | null) => value ? new Date(value).toLocaleString('ko-KR') : '—';

function AccountList({ token }: { token: string }) {
  const [page, setPage] = useState(0);
  const [result, setResult] = useState<{ items: QaAccount[]; hasNext: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    listQaAccounts(token, page, controller.signal).then(value => {
      if (active) { setResult(value); setError(''); }
    }).catch(cause => {
      if (active) { setResult(null); setError(cause instanceof AuthApiError && cause.message ? cause.message : '가입 신청을 불러오지 못했어요.'); }
    });
    return () => { active = false; controller.abort(); };
  }, [token, page, attempt]);

  const reload = () => { setResult(null); setAttempt(value => value + 1); };
  const review = async (account: QaAccount, status: Exclude<QaStatus, 'PENDING'>) => {
    if (busy) return;
    if (status === 'SUSPENDED' && !window.confirm(`${account.displayName} (${account.loginId})님의 QA 이용을 중지할까요?`)) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await reviewQaAccount(token, account, status);
      setNotice(`${account.displayName} (${account.loginId}): ${statusLabels[status]}로 변경했어요.`);
      reload();
    } catch (cause) {
      setError(cause instanceof AuthApiError && cause.message ? cause.message : '변경하지 못했어요. 목록을 새로고침해 주세요.');
      // A stale list must not offer another decision against the same old state.
      setResult(null);
    } finally { setBusy(false); }
  };

  return <>
    <div className="qa-section-heading"><p>가입자가 맞는지 이름과 아이디를 확인한 뒤 승인해 주세요.</p><button disabled={busy} onClick={reload}>목록 새로고침</button></div>
    {error && <p role="alert">{error}</p>}
    <p role="status">{notice}</p>
    {!result && !error && <p role="status">가입 신청을 불러오고 있어요…</p>}
    {result && <>
      {!result.items.length ? <p>아직 가입 신청이 없어요.</p> : <div className="qa-table-wrap"><table className="qa-accounts-table">
        <caption className="qa-sr-only">QA 가입 신청과 이용 권한</caption>
        <thead><tr><th scope="col">계정</th><th scope="col">신청일</th><th scope="col">상태</th><th scope="col">관리</th></tr></thead>
        <tbody>{result.items.map(account => <tr key={account.id}>
          <td><strong>{account.displayName}</strong><span>{account.loginId}</span><span>{account.email}</span></td>
          <td>{date(account.requestedAt)}{account.reviewedAt && <small>최근 처리: {date(account.reviewedAt)}</small>}</td>
          <td><span className={`qa-access-badge qa-access-${account.status.toLowerCase()}`}>{statusLabels[account.status]}</span></td>
          <td>{account.canManageAccounts ? '승인 관리자' : <div className="qa-account-actions">
            {account.status !== 'APPROVED' && <button className="qa-primary" disabled={busy} onClick={() => void review(account, 'APPROVED')}>{account.status === 'PENDING' ? '승인' : '다시 승인'}</button>}
            {account.status === 'PENDING' && <button disabled={busy} onClick={() => void review(account, 'REJECTED')}>반려</button>}
            {account.status === 'APPROVED' && <button disabled={busy} onClick={() => void review(account, 'SUSPENDED')}>이용 중지</button>}
          </div>}</td>
        </tr>)}</tbody>
      </table></div>}
      <nav className="qa-pagination" aria-label="가입 신청 페이지">
        <button disabled={busy || page === 0} onClick={() => { setResult(null); setPage(value => value - 1); }}>이전</button><span>{page + 1} 페이지</span>
        <button disabled={busy || !result.hasNext} onClick={() => { setResult(null); setPage(value => value + 1); }}>다음</button>
      </nav>
    </>}
  </>;
}

export function QaAccountsPage() {
  const { state } = useAuth();
  const { canManageAccounts } = useQaAccess();
  return <main className="qa-shell qa-dashboard"><AdminSidebar /><section className="qa-content">
    <span className="qa-environment">개발서버</span><h1>가입 승인 관리</h1>
    {canManageAccounts && state.status === 'authenticated' ? <AccountList key={state.token} token={state.token} />
      : <><p>승인 관리자만 이용할 수 있어요.</p><Link to="/qa">화면 QA로 돌아가기</Link></>}
  </section></main>;
}
