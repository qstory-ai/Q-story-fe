import type { UserSummary } from '../api/auth-api';
import type { AuthState } from './current-user';

/**
 * Where a signed-in user belongs after login, and where "내 홈으로" on the home page sends them.
 * Shared so the two never disagree about a role's landing screen.
 */
export function homePathFor(user: UserSummary): string {
  switch (user.role) {
    case 'DIRECTOR':
      return '/organization';
    case 'PARENT':
      return '/parent';
    case 'TUTOR':
      return '/tutor';
    case 'STAFF':
      return '/staff';
    case 'QA':
      return '/admin';
    default:
      return '/';
  }
}

/** "홈으로" 버튼의 목적지 - 로그인 상태면 역할 홈으로 바로 가서 "/" 경유 리다이렉트를 없앤다. */
export function homePathForAuth(state: AuthState): string {
  return state.status === 'authenticated' ? homePathFor(state.user) : '/';
}

export function libraryPathFor(user: UserSummary): string {
  if (user.role === 'PARENT') return '/library';
  if (user.role === 'TUTOR') return '/tutor/library';
  return homePathFor(user);
}

/**
 * 아이용 화면의 "서재로" 목적지. 활동 화면은 부모·선생님 모두에서 열리므로,
 * 하드코딩한 /library 대신 로그인한 역할의 서재로 돌려보낸다.
 */
export function libraryPathForAuth(state: AuthState): string {
  return state.status === 'authenticated' ? libraryPathFor(state.user) : '/library';
}

export function subscriptionPathFor(user: UserSummary): string {
  return user.role === 'DIRECTOR' ? '/organization/subscription' : '/mypage/subscription';
}

/** 역할별 리포트 목록 - 리포트 상세의 뒤로가기 대체 경로. 관리자는 기관 리포트(이용 현황 통합) 화면. */
export function reportsPathFor(user: UserSummary): string {
  if (user.role === 'TUTOR') return '/tutor/reports';
  if (user.role === 'DIRECTOR') return '/organization/reports';
  return '/reports';
}
