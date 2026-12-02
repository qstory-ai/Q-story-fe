import { NavLink } from 'react-router-dom';
import { useAuth } from '@/entities/auth';
import { useQaAccess } from '../model/access-context';

export function QaSidebar() {
  const { state, logout } = useAuth();
  const { canManageAccounts } = useQaAccess();
  const linkClass = ({ isActive }: { isActive: boolean }) => `qa-nav-item${isActive ? ' qa-nav-active' : ''}`;
  return <aside className="qa-sidebar">
    <NavLink className="qa-brand" to="/admin">Q STORY <span>ADMIN</span></NavLink>
    <p className="qa-nav-label">워크스페이스</p>
    <NavLink className={linkClass} to="/admin" end>화면 QA</NavLink>
    <NavLink className={linkClass} to="/admin/issues">버그 제보 목록</NavLink>
    {canManageAccounts && <NavLink className={linkClass} to="/admin/accounts">가입 승인 관리</NavLink>}
    {state.status === 'authenticated' && state.user.role === 'STAFF' && <>
      <NavLink className={linkClass} to="/staff">이야기 편집</NavLink>
      <NavLink className={linkClass} to="/internal/replay">화면 녹화 다시 보기</NavLink>
      <NavLink className={linkClass} to="/internal/guardian-contacts">체험 보호자 연락처</NavLink>
      <NavLink className={linkClass} to="/internal/ui-kit">UI 컴포넌트</NavLink>
    </>}
    <div className="qa-account"><span>{state.status === 'authenticated' ? state.user.displayName : ''}</span>
      <NavLink to="/mypage/account">내 계정·비밀번호</NavLink><button onClick={logout}>로그아웃</button></div>
  </aside>;
}
