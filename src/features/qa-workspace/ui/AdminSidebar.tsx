import { ArrowLeft, BookOpen, ClipboardList, CreditCard, FileSearch, Mail, Users } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { QaAccountFooter } from './QaSidebar';

/** 관리자 화면(/admin) 사이드바. 화면 QA와 나눠서 운영 일(가입 승인, 회원 메일, 이용권, 사전신청, 모험대 리포트, 기록 열람)만 모은다. */
export function AdminSidebar() {
  const linkClass = ({ isActive }: { isActive: boolean }) => `qa-nav-item${isActive ? ' qa-nav-active' : ''}`;
  return <aside className="qa-sidebar">
    <NavLink className="qa-brand" to="/admin"><span className="qa-brand-mark">Q</span><span className="qa-brand-name">Q STORY<small>ADMIN</small></span></NavLink>
    <nav className="qa-main-nav" aria-label="관리자 메뉴">
      <p className="qa-nav-label">관리</p>
      <NavLink className={linkClass} to="/admin/accounts"><Users size={18} aria-hidden="true" />가입 승인 관리</NavLink>
      <NavLink className={linkClass} to="/admin/mail"><Mail size={18} aria-hidden="true" />회원 메일</NavLink>
      <NavLink className={linkClass} to="/admin/subscriptions"><CreditCard size={18} aria-hidden="true" />이용권 관리</NavLink>
      <NavLink className={linkClass} to="/admin/winter-prereg"><ClipboardList size={18} aria-hidden="true" />사전신청</NavLink>
      <NavLink className={linkClass} to="/admin/adventure-reports"><BookOpen size={18} aria-hidden="true" />모험대 리포트</NavLink>
      <NavLink className={linkClass} to="/admin/records"><FileSearch size={18} aria-hidden="true" />기록 열람</NavLink>
      <p className="qa-nav-label qa-nav-label-gap">이동</p>
      <NavLink className={linkClass} to="/qa" end><ArrowLeft size={18} aria-hidden="true" />화면 QA로</NavLink>
    </nav>
    <QaAccountFooter />
  </aside>;
}
