import { useState, type ReactNode } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { useLocation, useNavigate } from 'react-router-dom';

import { AppNavShell, Icon, enterFadeUp, webColors as C } from '@/shared/ui';
import { dashboardNavItems, roleLabel, type UserSummary } from '@/entities/auth';
import { useChildren } from '@/entities/child';

import { myPageMenu } from '../model/menu';
import { MT, MyCard, MyChip, useCompact } from './mypage-kit';

/** 이보다 넓으면 왼쪽 목록을 본문 옆에 둔다(리포트 탭과 같은 기준). */
const SIDEBAR_BREAKPOINT = 1080;
const SIDEBAR_WIDTH = 300;
const SIDEBAR_GAP = 34;
const CONTENT_PADDING = 24;

type Layout =
  /** 하위 화면 - 왼쪽에 프로필과 마이페이지 목록(지금 화면 강조), 오른쪽에 머리 카드와 본문. */
  | { kind: 'menu'; active?: string }
  /** 허브 - 왼쪽에 프로필과 화면이 넘겨준 요약, 오른쪽에 메뉴 묶음. */
  | { kind: 'hub'; aside?: ReactNode }
  /** 결제처럼 한 가지 일만 하는 화면 - 가운데 한 줄. */
  | { kind: 'single' };

/**
 * 마이페이지·결제 화면 틀. 개편된 리포트 탭(PAR-10A)과 같은 구성이다 - AppNavShell(warm) 안에 왼쪽 목록과 흰 카드 본문.
 * 1080 아래에서는 목록을 접고 본문만 한 줄로 보인다(뒤로가기는 AppNavShell이 맡는다).
 */
export function MyPageFrame({
  user,
  layout,
  title,
  subtitle,
  eyebrow,
  headerRight,
  onBack,
  children,
}: {
  user: UserSummary;
  layout: Layout;
  title: string;
  subtitle?: string;
  eyebrow?: ReactNode;
  headerRight?: ReactNode;
  onBack?: () => void;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [width, setWidth] = useState(0);
  const compact = useCompact();
  const sideBySide = layout.kind !== 'single' && width >= SIDEBAR_BREAKPOINT;
  const mainWidth = sideBySide ? width - SIDEBAR_WIDTH - SIDEBAR_GAP : width;
  const stackHeader = mainWidth < 720;

  const header = (
    <MyCard style={styles.header}>
      <View style={[styles.headerRow, stackHeader && styles.headerStack]}>
        <View style={styles.headerText}>
          {eyebrow}
          <Text style={styles.title} accessibilityRole="header">{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
        {headerRight ? <View style={styles.headerRight}>{headerRight}</View> : null}
      </View>
    </MyCard>
  );

  // 허브는 좁은 화면에서도 프로필을 맨 위에 보인다. 하위 화면은 좁으면 목록을 접는다.
  const showSidebar = layout.kind === 'hub' || (layout.kind === 'menu' && sideBySide);
  const sidebar = showSidebar ? (
    <View style={[styles.sidebar, sideBySide && styles.sidebarWide, sideBySide && styles.sticky]}>
      <ProfileCard user={user} />
      {layout.kind === 'menu' ? (
        <MyCard style={styles.navCard}>
          <View style={styles.nav}>
            {myPageMenu(user).flatMap((group) => group.items).map((item) => {
              const active = item.key === layout.active;
              return (
                <Pressable
                  key={item.key}
                  accessibilityRole="link"
                  aria-current={active ? 'page' : undefined}
                  onPress={() => navigate(item.path)}
                  style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                    styles.navItem,
                    (active || hovered) && styles.navItemActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <Icon name={item.icon} size={17} color={active ? C.purple500 : C.neutral700} />
                  <Text style={[styles.navLabel, active && styles.navActiveText]} numberOfLines={1}>{item.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </MyCard>
      ) : layout.aside}
    </View>
  ) : null;

  return (
    <AppNavShell tone="warm" items={dashboardNavItems(user, navigate, pathname)} onBack={onBack}>
      <View
        style={[styles.content, layout.kind === 'single' && styles.contentSingle, compact && styles.contentCompact]}
        onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width - CONTENT_PADDING * 2)}
      >
        <View style={[styles.layout, sideBySide && styles.layoutWide]}>
          {sidebar}
          <View style={[styles.main, enterFadeUp]}>
            {header}
            {children}
          </View>
        </View>
      </View>
    </AppNavShell>
  );
}

function ProfileCard({ user }: { user: UserSummary }) {
  const { children } = useChildren();
  const initial = user.displayName.trim().charAt(0) || '?';
  const childrenSummary = user.role === 'PARENT'
    ? children.length === 0 ? '등록된 아이가 없어요' : `등록된 아이 ${children.length}명`
    : null;
  return (
    <MyCard style={styles.profile}>
      {/* profileImageUrl(현재는 TUTOR만 업로드 가능)이 있으면 사진, 없으면 이니셜. */}
      <View style={styles.avatar}>
        {user.profileImageUrl ? (
          <Image source={{ uri: user.profileImageUrl }} style={styles.avatarImage} accessibilityLabel={`${user.displayName} 프로필 이미지`} />
        ) : (
          <Text style={styles.avatarText}>{initial}</Text>
        )}
      </View>
      <View style={styles.profileText}>
        <Text style={styles.name} numberOfLines={1}>{user.displayName}</Text>
        <View style={styles.profileMetaRow}>
          <MyChip label={roleLabel(user.role)} />
          {childrenSummary ? <Text style={styles.profileMeta} numberOfLines={1}>{childrenSummary}</Text> : null}
        </View>
      </View>
    </MyCard>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    width: '100%',
    maxWidth: 1640,
    alignSelf: 'center',
    paddingHorizontal: CONTENT_PADDING,
    paddingTop: 24,
    paddingBottom: 48,
  },
  contentSingle: { maxWidth: 960 },
  contentCompact: { paddingHorizontal: 16, paddingTop: 16 },
  layout: { gap: 20 },
  layoutWide: { flexDirection: 'row', alignItems: 'flex-start', gap: SIDEBAR_GAP },
  sidebar: { gap: 18 },
  sidebarWide: { width: SIDEBAR_WIDTH },
  // 웹에서만 왼쪽 목록을 따라 내려오게 한다(RN에는 sticky가 없다).
  sticky: (Platform.OS === 'web' ? { position: 'sticky', top: 24 } : {}) as object,
  main: { flex: 1, minWidth: 0, gap: 20 },
  header: { paddingVertical: 32 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 24 },
  headerStack: { flexDirection: 'column', alignItems: 'flex-start', gap: 16 },
  headerText: { flex: 1, minWidth: 0, gap: 8, alignItems: 'flex-start' },
  headerRight: { flexShrink: 0 },
  title: { ...MT.h4, color: C.neutral900 },
  subtitle: { ...MT.caption, fontSize: 15, lineHeight: 22, color: C.neutral700 },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 20 },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 999,
    backgroundColor: C.purple500,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: { width: '100%', height: '100%' },
  avatarText: { ...MT.title, color: C.white },
  profileText: { flex: 1, minWidth: 0, gap: 6 },
  name: { ...MT.bodyMBold, color: C.neutral900 },
  profileMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  profileMeta: { ...MT.caption, fontSize: 13, color: C.neutral500 },
  navCard: { padding: 12, gap: 0 },
  nav: { gap: 4 },
  navItem: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, borderRadius: 14, paddingHorizontal: 14 },
  navItemActive: { backgroundColor: C.purple50 },
  navLabel: { ...MT.bodyS, fontSize: 15, color: C.neutral900, flex: 1, minWidth: 0 },
  navActiveText: { color: C.purple500, fontWeight: '700' },
  pressed: { opacity: 0.85 },
});
