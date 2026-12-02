import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { AuthApiError, fetchQaAccess, login, requestQaAccess, signupQa, useAuth, type QaAccess } from '@/entities/auth';
import { envFlag, isDevBuild } from '@/shared/config';
import { qaHostAllowed } from '@/shared/qa';
import { QaAccessContext } from '../model/access-context';
import './qa-workspace.css';

function AccessGate({ token, children }: { token: string; children: ReactNode }) {
  const { state, logout } = useAuth();
  const [access, setAccess] = useState<QaAccess | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    let inFlight = false;
    const check = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const result = await fetchQaAccess(token, controller.signal);
        if (active) { setAccess(result); setError(''); }
      } catch (cause) {
        if (active) {
          setAccess(null);
          setError(cause instanceof AuthApiError && cause.status === 401
            ? '로그인이 만료되었거나 권한이 변경되었어요. 다시 로그인해 주세요.'
            : 'QA 권한을 확인하지 못했어요. 잠시 뒤 다시 확인해 주세요.');
        }
      } finally { inFlight = false; }
    };
    const onVisible = () => { if (document.visibilityState === 'visible') void check(); };
    void check();
    const interval = setInterval(onVisible, 30_000);
    window.addEventListener('focus', onVisible);
    document.addEventListener('visibilitychange', onVisible);
    return () => { active = false; controller.abort(); clearInterval(interval); window.removeEventListener('focus', onVisible); document.removeEventListener('visibilitychange', onVisible); };
  }, [token, attempt]);

  const request = async () => {
    if (busy) return;
    setBusy(true); setError('');
    try { await requestQaAccess(token); setAttempt(value => value + 1); }
    catch (cause) { setError(cause instanceof AuthApiError && cause.message ? cause.message : '신청하지 못했어요. 다시 시도해 주세요.'); }
    finally { setBusy(false); }
  };

  if (access?.canUseQa) return <QaAccessContext.Provider value={access}>{children}</QaAccessContext.Provider>;
  const status = access?.status;
  return <main className="qa-shell qa-center"><div className="qa-login">
    <span className="qa-brand">Q STORY <span>QA</span></span>
    <h1>{status === 'PENDING' ? '승인을 기다리고 있어요' : status === 'REJECTED' ? '가입 신청이 반려되었어요'
      : status === 'SUSPENDED' ? 'QA 이용이 중지되었어요' : status === 'NOT_REQUESTED' ? 'QA 권한을 신청하세요' : 'QA 권한 확인'}</h1>
    <p>{state.status === 'authenticated' && `${state.user.displayName} (${state.user.loginId})`}</p>
    <p>{status === 'PENDING' ? '관리자가 승인하면 이 화면에서 바로 QA를 시작할 수 있어요.'
      : status === 'REJECTED' || status === 'SUSPENDED' ? '이용이 필요하면 관리자에게 문의해 주세요.'
        : status === 'NOT_REQUESTED' ? '지금 로그인한 계정으로 신청할 수 있어요. 관리자의 승인 후 이용할 수 있습니다.' : !error ? '서버에서 권한을 확인하고 있어요…' : ''}</p>
    {error && <p role="alert">{error}</p>}
    <div className="qa-account-actions">
      {status === 'NOT_REQUESTED' ? <button className="qa-primary" disabled={busy} onClick={() => void request()}>QA 권한 신청</button>
        : <button onClick={() => setAttempt(value => value + 1)}>승인 상태 새로고침</button>}
      <button onClick={logout}>로그아웃</button>
    </div>
  </div></main>;
}

function LoginForm() {
  const { setSession } = useAuth();
  const [signup, setSignup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const password = String(data.get('password'));
    if (signup && password !== data.get('passwordConfirm')) { setError('비밀번호가 서로 달라요. 다시 확인해 주세요.'); return; }
    if (signup && new TextEncoder().encode(password).length > 72) { setError('비밀번호가 너무 길어요. 72바이트 이내로 입력해 주세요.'); return; }
    setBusy(true); setError('');
    try {
      const credentials = { loginId: String(data.get('loginId')).trim(), password };
      const result = signup
        ? await signupQa({ ...credentials, email: String(data.get('email')).trim(), displayName: String(data.get('displayName')).trim() })
        : await login({ ...credentials, rememberMe: false });
      setSession(result.token, result.user);
    } catch (cause) {
      setError(cause instanceof AuthApiError && cause.message ? cause.message : '처리하지 못했어요. 입력 내용과 서버 연결을 확인해 주세요.');
    } finally { setBusy(false); }
  };
  return <main className="qa-shell qa-center"><div className="qa-login">
    <span className="qa-brand">Q STORY <span>QA</span></span>
    <h1>{signup ? 'QA 가입 신청' : 'QA 워크스페이스'}</h1>
    <p>{signup ? '각자의 아이디와 비밀번호로 가입하세요. 관리자가 승인하면 QA를 이용할 수 있어요.' : '원하는 활동, 원하는 순간부터 확인하세요. 개인 계정으로 로그인해 주세요.'}</p>
    <form key={String(signup)} onSubmit={event => void submit(event)}>
      {signup && <>
        <label>이름<input name="displayName" autoComplete="name" required maxLength={60} /></label>
        <label>이메일<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
      </>}
      <label>아이디<input name="loginId" autoComplete="username" required minLength={signup ? 4 : undefined} maxLength={30} pattern={signup ? '[a-zA-Z0-9._\\-]{4,30}' : undefined} aria-describedby={signup ? 'qa-login-id-help' : undefined} /></label>
      {signup && <small id="qa-login-id-help">영문·숫자·점·밑줄·하이픈으로 4~30자</small>}
      <label>비밀번호<input name="password" type="password" autoComplete={signup ? 'new-password' : 'current-password'} required minLength={signup ? 8 : undefined} maxLength={100} placeholder={signup ? '8자 이상' : undefined} /></label>
      {signup && <label>비밀번호 확인<input name="passwordConfirm" type="password" autoComplete="new-password" required minLength={8} maxLength={100} /></label>}
      {error && <p role="alert">{error}</p>}
      <button className="qa-primary" disabled={busy}>{busy ? '처리하는 중…' : signup ? '가입 신청하기' : '로그인'}</button>
      <button type="button" disabled={busy} onClick={() => { setSignup(value => !value); setError(''); }}>{signup ? '로그인으로 돌아가기' : '처음 오셨나요? 가입 신청'}</button>
    </form>
  </div></main>;
}

export function AdminGate({ children }: { children: ReactNode }) {
  const { state, verified } = useAuth();
  const enabled = (isDevBuild() || envFlag('VITE_QSTORY_QA_ENABLED')) && qaHostAllowed(window.location.hostname);
  if (!enabled) return <main className="qa-shell qa-center"><h1>QA가 열려 있지 않은 환경이에요</h1><p>개발 관리자 주소에서 접속해 주세요.</p></main>;
  if (state.status === 'loading' || (state.status === 'authenticated' && !verified)) {
    return <main className="qa-shell qa-center" role="status">계정을 확인하고 있어요…</main>;
  }
  return state.status === 'authenticated'
    ? <AccessGate key={`${state.user.id}:${state.token}`} token={state.token}>{children}</AccessGate> : <LoginForm />;
}
