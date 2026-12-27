import { isFreeAccess, subscriptionPathFor, type UserSummary } from '@/entities/auth';
import { BETA_OPEN_ACCESS_NOTICE, FREE_ACCESS_NOTICE, subscriptionStatusLabel } from '@/shared/config';
import { formatNumericDate } from '@/shared/lib';
import type { IconName } from '@/shared/ui';

export type MyPageMenuItem = {
  key: string;
  icon: IconName;
  label: string;
  meta?: string;
  path: string;
};

export type MyPageMenuGroup = { title: string; items: MyPageMenuItem[] };

/** 이용권 줄의 보조 문구 - 전체 무료 개방(isFreeAccess) 중에는 상태 대신 무료 안내를 보인다(#342). */
function subscriptionMeta(user: UserSummary): string {
  if (isFreeAccess(user)) return FREE_ACCESS_NOTICE;
  if (user.role === 'PARENT') {
    const expiry = user.subscriptionExpiresAt ? ` · ${formatNumericDate(user.subscriptionExpiresAt)} 만료` : '';
    return `${subscriptionStatusLabel(user.subscriptionStatus)}${expiry}`;
  }
  return user.grantsAccess ? BETA_OPEN_ACCESS_NOTICE : '이용권은 관리자에게 문의해 주세요.';
}

/** 왼쪽 목록 맨 위 줄(12-27 시안) - 허브(/mypage)로 돌아가는 길. 허브에서는 이 줄이 강조된다. */
export const MY_PAGE_HOME_ITEM: MyPageMenuItem = { key: 'home', icon: 'user', label: '마이페이지 홈', path: '/mypage' };

/**
 * 마이페이지 메뉴 묶음. 허브(/mypage)는 묶음째, 하위 화면의 왼쪽 목록은 줄만 펼쳐 쓴다.
 * 보호자는 아이·수업 묶음이 먼저, 선생님은 기관 참여가 먼저 온다. 경로와 문구는 예전 허브 그대로다.
 */
export function myPageMenu(user: UserSummary): MyPageMenuGroup[] {
  const account: MyPageMenuGroup = {
    title: '계정',
    items: [
      { key: 'account', icon: 'user', label: '내 정보·계정', meta: '이름·아이디 확인·비밀번호 변경', path: '/mypage/account' },
      {
        key: 'subscription',
        icon: 'ticket',
        label: '이용권',
        meta: subscriptionMeta(user),
        path: user.role === 'PARENT' ? '/mypage/subscription' : subscriptionPathFor(user),
      },
    ],
  };
  const help: MyPageMenuGroup = {
    title: '설정과 도움',
    items: [
      { key: 'settings', icon: 'bell', label: '설정', meta: '알림·개인정보와 데이터', path: '/mypage/settings' },
      { key: 'support', icon: 'chat', label: '고객지원', path: '/mypage/support' },
    ],
  };
  if (user.role === 'PARENT') {
    return [
      {
        title: '아이와 수업',
        items: [
          { key: 'children', icon: 'usersRound', label: '아이 관리', meta: '아이 프로필 추가·수정·삭제', path: '/mypage/children' },
          { key: 'classes', icon: 'graduationCap', label: '수업 연결', meta: '반 코드로 반에 연결해요', path: '/mypage/classes' },
        ],
      },
      account,
      help,
    ];
  }
  if (user.role === 'TUTOR') {
    return [
      {
        title: '소속',
        items: [
          { key: 'organization', icon: 'home', label: '기관 참여', meta: '유치원·어린이집 소속 신청 또는 초대 코드로 참여해요', path: '/tutor/join-organization' },
        ],
      },
      account,
      help,
    ];
  }
  return [account, help];
}

/** 왼쪽 목록에 펼쳐 보이는 줄 - 마이페이지 홈이 맨 위, 그 아래로 묶음 순서대로. */
export function myPageNavItems(user: UserSummary): MyPageMenuItem[] {
  return [MY_PAGE_HOME_ITEM, ...myPageMenu(user).flatMap((group) => group.items)];
}

/** 메뉴 줄 하나를 key로 찾는다(허브의 이용권 카드가 경로·보조 문구를 함께 쓴다). */
export function myPageMenuItem(user: UserSummary, key: string): MyPageMenuItem | undefined {
  return myPageNavItems(user).find((item) => item.key === key);
}
