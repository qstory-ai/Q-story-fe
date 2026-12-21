import { useMemo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigate } from 'react-router-dom';

import { useAuth } from '@/entities/auth';
import { ChildAvatar, useChildren } from '@/entities/child';
import { NotificationBell } from '@/features/notification-center';
import { teacherTitle } from '@/shared/lib';
import { AppNavAccountProvider, webColors, type AppNavAccount } from '@/shared/ui';

/**
 * 보호자, 기관 관리자, 선생님으로 로그인했을 때 상단바 계정 칸 값을 채운다. 값이 있으면 AppNavShell이 넓은 화면에서
 * 오른쪽 사이드바 대신 흰 상단바를 그린다. STAFF·QA는 값을 넣지 않아 사이드바 그대로다.
 * - 보호자: "선택한 아이 이름 + 보호자"와 알림 종. 아이가 없으면 보호자 표시 이름. 홈·서재·리포트·마이페이지가 같은 머리를 쓴다.
 *   HOME-00 시안은 인사말을 카드 없는 글자로 바꾸면서 종 자리를 없앴다. 관리자·선생님 시안처럼 상단바 계정 앞에 둔다.
 * - 관리자: "표시 이름 + 관리자"와 알림 종. 관리자 홈·반·선생님·리포트·이용권·마이페이지가 같은 머리를 쓴다.
 * - 선생님: "OOO 선생님"과 알림 종. 홈·반·수업·서재·리포트·마이페이지가 같은 머리를 쓴다.
 * 누르면 마이페이지로 간다(시안의 아래 화살표 메뉴는 아직 정의가 없다).
 */
export function RoleNavAccount({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const { state } = useAuth();
  const { selectedChild } = useChildren();

  const role = state.status === 'authenticated' ? state.user.role : null;
  const token = state.status === 'authenticated' ? state.token : null;
  const displayName = state.status === 'authenticated' ? state.user.displayName : '';
  const childName = selectedChild?.name ?? null;
  const avatarKey = selectedChild?.avatarKey ?? null;

  const account = useMemo<AppNavAccount | null>(() => {
    if (role === 'PARENT') {
      return {
        label: childName ? `${childName} 보호자` : displayName || '보호자',
        avatar: childName ? <ChildAvatar avatarKey={avatarKey} size="xs" /> : undefined,
        trailing: token ? <NotificationBell token={token} size="large" /> : undefined,
        onPress: () => navigate('/mypage'),
      };
    }
    if (role === 'DIRECTOR' && token) {
      return {
        label: `${displayName} 관리자`,
        avatar: <View style={styles.directorAvatar} />,
        trailing: <NotificationBell token={token} size="large" />,
        onPress: () => navigate('/mypage'),
      };
    }
    if (role === 'TUTOR' && token) {
      return {
        label: teacherTitle(displayName),
        avatar: <View style={styles.directorAvatar} />,
        trailing: <NotificationBell token={token} size="large" />,
        onPress: () => navigate('/mypage'),
      };
    }
    return null;
  }, [role, token, childName, avatarKey, displayName, navigate]);

  return <AppNavAccountProvider value={account}>{children}</AppNavAccountProvider>;
}

const styles = StyleSheet.create({
  directorAvatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: webColors.purple100 },
});
