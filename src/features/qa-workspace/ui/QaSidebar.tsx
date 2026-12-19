import { AppWindow, BookOpen, Gift, Bug, ChevronDown, Contact, KeyRound, LayoutGrid, LogOut, MonitorPlay, Settings, ShieldCheck } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '@/entities/auth';
import { QA_ACCOUNT_STORY_ID, QA_PAGES_STORY_ID, QA_TRIAL_DEFAULT_STORY_ID, qaPath } from '@/shared/qa';
import { useQaAccess } from '../model/access-context';

export function QaSidebar() {
  const { state } = useAuth();
  const { canManageAccounts } = useQaAccess();
  const linkClass = ({ isActive }: { isActive: boolean }) => `qa-nav-item${isActive ? ' qa-nav-active' : ''}`;
  return <aside className="qa-sidebar">
    <NavLink className="qa-brand" to="/qa"><span className="qa-brand-mark">Q</span><span className="qa-brand-name">Q STORY<small>QA WORKSPACE</small></span></NavLink>
    <nav className="qa-main-nav" aria-label="관리자 메뉴">
      <p className="qa-nav-label">워크스페이스</p>
      <NavLink className={linkClass} to="/qa" end><LayoutGrid size={18} aria-hidden="true" />화면 QA</NavLink>
      <NavLink className={linkClass} to={qaPath(QA_ACCOUNT_STORY_ID, 'account', 'login')} state={{ qaReturnTo: '/qa' }}><KeyRound size={18} aria-hidden="true" />로그인·회원가입</NavLink>
      <NavLink className={linkClass} to={qaPath(QA_PAGES_STORY_ID, 'pages', 'home')} state={{ qaReturnTo: '/qa' }}><AppWindow size={18} aria-hidden="true" />앱 화면 둘러보기</NavLink>
      <NavLink className={linkClass} to={qaPath(QA_TRIAL_DEFAULT_STORY_ID, 'trial', 'log02')} state={{ qaReturnTo: '/qa' }}><Gift size={18} aria-hidden="true" />유저 플로우 (피그마)</NavLink>
      <NavLink className={linkClass} to="/qa/issues"><Bug size={18} aria-hidden="true" />버그 제보 목록</NavLink>
      {canManageAccounts && <NavLink className={linkClass} to="/admin"><ShieldCheck size={18} aria-hidden="true" />관리자 화면</NavLink>}
    </nav>
    {state.status === 'authenticated' && state.user.role === 'STAFF' && <details className="qa-staff-nav">
      <summary>운영 도구 <ChevronDown size={14} aria-hidden="true" /></summary>
      <NavLink className={linkClass} to="/staff"><BookOpen size={17} aria-hidden="true" />이야기 편집</NavLink>
      <NavLink className={linkClass} to="/internal/replay"><MonitorPlay size={17} aria-hidden="true" />화면 녹화 다시 보기</NavLink>
      <NavLink className={linkClass} to="/internal/guardian-contacts"><Contact size={17} aria-hidden="true" />체험 보호자 연락처</NavLink>
      <NavLink className={linkClass} to="/internal/ui-kit"><LayoutGrid size={17} aria-hidden="true" />UI 컴포넌트</NavLink>
    </details>}
    <QaAccountFooter />
  </aside>;
}

/** 사이드바 아래 로그인한 계정 이름, 내 계정 링크, 로그아웃. QA와 관리자 사이드바가 같이 쓴다. */
export function QaAccountFooter() {
  const { state, logout } = useAuth();
  return <div className="qa-account"><span className="qa-user-name"><span className="qa-avatar" aria-hidden="true">{state.status === 'authenticated' ? state.user.displayName?.slice(0, 1) : 'Q'}</span>{state.status === 'authenticated' ? state.user.displayName : ''}</span>
    <div className="qa-account-links"><NavLink to="/mypage/account"><Settings size={14} aria-hidden="true" />내 계정·비밀번호</NavLink><button className="qa-icon-button" title="로그아웃" aria-label="로그아웃" onClick={logout}><LogOut size={16} aria-hidden="true" /></button></div></div>;
}
