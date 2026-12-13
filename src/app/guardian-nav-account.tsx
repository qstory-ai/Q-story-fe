import { useMemo, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';

import { useAuth } from '@/entities/auth';
import { ChildAvatar, useChildren } from '@/entities/child';
import { AppNavAccountProvider, type AppNavAccount } from '@/shared/ui';

/**
 * 보호자로 로그인했을 때만 상단바 계정 칸 값을 채운다. 값이 있으면 AppNavShell(warm)이 넓은 화면에서
 * 사이드바 대신 흰 상단바를 그린다(보호자 홈·서재·리포트·마이페이지가 같은 머리를 쓴다).
 * 계정 칸 이름은 시안처럼 "선택한 아이 이름 + 보호자". 아이가 없으면 보호자 표시 이름을 쓴다.
 * 누르면 마이페이지로 간다(시안의 아래 화살표 메뉴는 아직 정의가 없다).
 */
export function GuardianNavAccount({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const { state } = useAuth();
  const { selectedChild } = useChildren();

  const isParent = state.status === 'authenticated' && state.user.role === 'PARENT';
  const displayName = state.status === 'authenticated' ? state.user.displayName : '';
  const childName = selectedChild?.name ?? null;
  const avatarKey = selectedChild?.avatarKey ?? null;

  const account = useMemo<AppNavAccount | null>(() => {
    if (!isParent) return null;
    return {
      label: childName ? `${childName} 보호자` : displayName || '보호자',
      avatar: childName ? <ChildAvatar avatarKey={avatarKey} size="xs" /> : undefined,
      onPress: () => navigate('/mypage'),
    };
  }, [isParent, childName, avatarKey, displayName, navigate]);

  return <AppNavAccountProvider value={account}>{children}</AppNavAccountProvider>;
}
