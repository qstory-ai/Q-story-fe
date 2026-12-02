import { useState, type FormEvent, type ReactNode } from 'react';
import { login, useAuth } from '@/entities/auth';
import { envFlag, isDevBuild } from '@/shared/config';
import { qaHostAllowed } from '@/shared/qa';
import './qa-workspace.css';

export function AdminGate({ children }: { children: ReactNode }) {
  const { state, verified, setSession, logout } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const enabled = (isDevBuild() || envFlag('VITE_QSTORY_QA_ENABLED')) && qaHostAllowed(window.location.hostname);

  const signIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    setBusy(true); setError('');
    try {
      const result = await login({ loginId: String(data.get('loginId')).trim(), password: String(data.get('password')), rememberMe: false });
      if (result.user.role !== 'STAFF') { setError('운영자 계정으로 로그인해 주세요.'); return; }
      setSession(result.token, result.user);
    } catch { setError('로그인하지 못했어요. 아이디와 비밀번호, 서버 연결을 확인해 주세요.'); }
    finally { setBusy(false); }
  };

  if (!enabled) return <main className="qa-shell qa-center"><h1>QA가 열려 있지 않은 환경이에요</h1><p>개발 관리자 주소에서 접속해 주세요.</p></main>;
  if (state.status === 'loading' || (state.status === 'authenticated' && !verified)) {
    return <main className="qa-shell qa-center" role="status">운영자 권한을 확인하고 있어요…</main>;
  }
  if (state.status === 'authenticated' && state.user.role === 'STAFF') return children;
  return <main className="qa-shell qa-center">
    <div className="qa-login"><span className="qa-brand">Q STORY <span>ADMIN</span></span>
      <h1>QA 워크스페이스</h1><p>원하는 활동, 원하는 순간부터 확인하세요.<br />개발서버의 운영자 계정으로 로그인해 주세요.</p>
      {state.status === 'authenticated' ? <><p>현재 계정에는 운영자 권한이 없어요.</p><button onClick={logout}>다른 계정으로 로그인</button></>
        : <form onSubmit={event => void signIn(event)}>
          <label>아이디<input name="loginId" autoComplete="username" required autoFocus /></label>
          <label>비밀번호<input name="password" type="password" autoComplete="current-password" required /></label>
          {error && <p role="alert">{error}</p>}
          <button className="qa-primary" disabled={busy}>{busy ? '확인하는 중…' : '로그인'}</button>
        </form>}
    </div>
  </main>;
}
