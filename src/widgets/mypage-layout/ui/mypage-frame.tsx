import { useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { useLocation, useNavigate } from 'react-router-dom';

import { AppNavShell, Icon, Modal, ModalBody, enterFadeUp, webColors as C } from '@/shared/ui';
import { dashboardNavItems, useAuth, type UserSummary } from '@/entities/auth';

import { myPageNavItems } from '../model/menu';
import { MT, MyCard, MyCardSectionProvider, useCompact } from './mypage-kit';

/** 이보다 넓으면 왼쪽 목록을 본문 옆에 둔다(리포트 탭과 같은 기준). */
const SIDEBAR_BREAKPOINT = 1080;
/** 12-27 시안 - 왼쪽 목록 360, 본문과 40 간격. */
const SIDEBAR_WIDTH = 360;
const SIDEBAR_GAP = 40;
const CONTENT_PADDING = 24;

type Layout =
  /** 하위 화면 - 왼쪽에 마이페이지 목록(지금 화면 강조)과 로그아웃·회원 탈퇴, 오른쪽에 머리와 본문. */
  | { kind: 'menu'; active?: string }
  /** 허브(마이페이지 홈) - 왼쪽 목록에서 마이페이지 홈이 강조된다. 좁은 화면에서는 목록을 본문 아래에 둔다. */
  | { kind: 'hub' }
  /** 결제처럼 한 가지 일만 하는 화면 - 가운데 한 줄. 머리는 예전처럼 흰 카드다. */
  | { kind: 'single' };

/**
 * 마이페이지·결제 화면 틀. AppNavShell(warm) 안에 왼쪽 목록과 본문을 둔다.
 * 12-27 시안부터 마이페이지는 왼쪽 프로필 카드를 빼고, 목록 아래에 로그아웃·회원 탈퇴 글자 버튼을 둔다.
 * 머리는 카드 없이 큰 제목과 설명만 쓰고, 본문 카드는 1px 회색 테두리 카드(MyCardSectionProvider)다.
 * 1080 아래에서는 하위 화면의 목록을 접고 본문만 한 줄로 보인다(뒤로가기는 AppNavShell이 맡는다).
 */
export function MyPageFrame({
  user,
  layout,
  title,
  subtitle,
  eyebrow,
  headerRight,
  header: customHeader,
  onBack,
  children,
}: {
  user: UserSummary;
  layout: Layout;
  title: string;
  subtitle?: string;
  eyebrow?: ReactNode;
  headerRight?: ReactNode;
  /** 기본 머리(제목·설명) 대신 보일 내용. 마이페이지 홈은 보호자 인사 띠를 넣는다. title은 그래도 넘긴다. */
  header?: ReactNode;
  onBack?: () => void;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [width, setWidth] = useState(0);
  const compact = useCompact();
  const single = layout.kind === 'single';
  const sideBySide = !single && width >= SIDEBAR_BREAKPOINT;
  const mainWidth = sideBySide ? width - SIDEBAR_WIDTH - SIDEBAR_GAP : width;
  const stackHeader = mainWidth < 720;

  const headerBody = (
    <View style={[styles.headerRow, stackHeader && styles.headerStack]}>
      <View style={[styles.headerText, !single && styles.headerTextPlain]}>
        {eyebrow}
        <Text style={single ? styles.title : styles.titlePlain} accessibilityRole="header">{title}</Text>
        {subtitle ? <Text style={single ? styles.subtitle : styles.subtitlePlain}>{subtitle}</Text> : null}
      </View>
      {headerRight ? <View style={styles.headerRight}>{headerRight}</View> : null}
    </View>
  );
  const header = customHeader ?? (single ? <MyCard style={styles.header}>{headerBody}</MyCard> : <View style={styles.headerPlain}>{headerBody}</View>);

  // 하위 화면은 좁으면 목록을 접는다. 허브는 좁아도 목록을 본문 아래에 둬서 설정·고객지원·로그아웃으로 갈 수 있게 한다.
  const active = layout.kind === 'hub' ? 'home' : layout.kind === 'menu' ? layout.active : undefined;
  const showSidebar = layout.kind === 'hub' || (layout.kind === 'menu' && sideBySide);
  const sidebar = showSidebar ? (
    <View style={[styles.sidebar, sideBySide && styles.sidebarWide, sideBySide && styles.sticky]}>
      <MyPageNav user={user} active={active} onNavigate={navigate} />
      <AccountActions onWithdraw={() => navigate('/mypage/delete-account')} />
    </View>
  ) : null;
  const sidebarFirst = sideBySide;

  const main = (
    <View style={[styles.main, !single && styles.mainSection, enterFadeUp]}>
      {header}
      {children}
    </View>
  );

  return (
    <AppNavShell tone="warm" items={dashboardNavItems(user, navigate, pathname)} onBack={onBack}>
      <View
        style={[styles.content, single && styles.contentSingle, compact && styles.contentCompact]}
        onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width - CONTENT_PADDING * 2)}
      >
        <MyCardSectionProvider value={!single}>
          <View style={[styles.layout, sideBySide && styles.layoutWide]}>
            {sidebarFirst ? sidebar : null}
            {main}
            {sidebarFirst ? null : sidebar}
          </View>
        </MyCardSectionProvider>
      </View>
    </AppNavShell>
  );
}

/** 왼쪽 목록 카드(12-27 시안) - 22 아이콘, 17 Bold 글자, 지금 화면은 옅은 보라 바탕에 진보라 글자. */
function MyPageNav({ user, active, onNavigate }: { user: UserSummary; active?: string; onNavigate: (path: string) => void }) {
  return (
    <View style={styles.navCard}>
      {myPageNavItems(user).map((item) => {
        const current = item.key === active;
        return (
          <Pressable
            key={item.key}
            accessibilityRole="link"
            aria-current={current ? 'page' : undefined}
            onPress={() => onNavigate(item.path)}
            style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
              styles.navItem,
              (current || hovered) && styles.navItemActive,
              pressed && styles.pressed,
            ]}
          >
            <Icon name={item.icon} size={22} color={current ? C.purple600 : C.neutral700} />
            <Text style={[styles.navLabel, current && styles.navActiveText]} numberOfLines={1}>{item.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** 목록 아래 로그아웃·회원 탈퇴 글자 버튼. 로그아웃은 예전 허브와 같은 확인 창을 연다. */
function AccountActions({ onWithdraw }: { onWithdraw: () => void }) {
  const { logout } = useAuth();
  const [confirmingLogout, setConfirmingLogout] = useState(false);
  return (
    <View style={styles.accountActions}>
      <TextAction label="로그아웃" onPress={() => setConfirmingLogout(true)} />
      <TextAction label="회원 탈퇴" onPress={onWithdraw} role="link" />
      <Modal
        visible={confirmingLogout}
        title="로그아웃할까요?"
        positiveAction={{ label: '로그아웃', onPress: logout }}
        negativeAction={{ label: '취소', onPress: () => setConfirmingLogout(false) }}
        accessibilityLabel="로그아웃 확인"
      >
        <ModalBody>다시 로그인하면 계정 정보와 리포트는 그대로예요. 이 기기에서 읽던 위치는 지워져요.</ModalBody>
      </Modal>
    </View>
  );
}

function TextAction({ label, onPress, role = 'button' }: { label: string; onPress: () => void; role?: 'button' | 'link' }) {
  return (
    <Pressable
      accessibilityRole={role}
      onPress={onPress}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.textAction, (pressed || hovered) && styles.textActionHover]}
    >
      <Text style={styles.textActionLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    width: '100%',
    maxWidth: 1680,
    alignSelf: 'center',
    paddingHorizontal: CONTENT_PADDING,
    paddingTop: 24,
    paddingBottom: 48,
  },
  contentSingle: { maxWidth: 960 },
  contentCompact: { paddingHorizontal: 16, paddingTop: 16 },
  layout: { gap: 24 },
  layoutWide: { flexDirection: 'row', alignItems: 'flex-start', gap: SIDEBAR_GAP },
  sidebar: { gap: 20 },
  sidebarWide: { width: SIDEBAR_WIDTH },
  // 웹에서만 왼쪽 목록을 따라 내려오게 한다(RN에는 sticky가 없다).
  sticky: (Platform.OS === 'web' ? { position: 'sticky', top: 24 } : {}) as object,
  main: { flex: 1, minWidth: 0, gap: 20 },
  mainSection: { gap: 24 },
  header: { paddingVertical: 32 },
  headerPlain: { paddingVertical: 8 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 24 },
  headerStack: { flexDirection: 'column', alignItems: 'flex-start', gap: 16 },
  headerText: { flex: 1, minWidth: 0, gap: 8, alignItems: 'flex-start' },
  headerTextPlain: { gap: 8 },
  headerRight: { flexShrink: 0 },
  title: { ...MT.h4, color: C.neutral900 },
  subtitle: { ...MT.caption, fontSize: 15, lineHeight: 22, color: C.neutral700 },
  titlePlain: { ...MT.h4, fontSize: 32, lineHeight: 42, fontWeight: '800', color: C.neutral900 },
  subtitlePlain: { ...MT.bodyS, color: C.neutral700 },
  navCard: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.neutral300,
    borderRadius: 32,
    padding: 16,
    gap: 4,
  },
  navItem: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 16 },
  navItemActive: { backgroundColor: C.purple50 },
  navLabel: { ...MT.bodySBold, color: C.neutral700, flex: 1, minWidth: 0 },
  navActiveText: { color: C.purple600 },
  accountActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  textAction: { minHeight: 56, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 999 },
  textActionHover: { backgroundColor: C.neutral100 },
  textActionLabel: { ...MT.bodySBold, color: C.neutral600 },
  pressed: { opacity: 0.85 },
});
