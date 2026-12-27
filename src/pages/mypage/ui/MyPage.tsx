import { useCallback, useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { useNavigate } from 'react-router-dom';

import { ErrorState, Icon, LoadingState, webColors as C } from '@/shared/ui';
import { homePathFor, isFreeAccess, listClassMemberships, useAuth, type UserSummary } from '@/entities/auth';
import { ChildAvatar, formatChildAge, useChildren, type Child } from '@/entities/child';
import { FREE_ACCESS_NOTICE, subscriptionStatusLabel } from '@/shared/config';
import { MT, MyButton, MyCard, MyCardHeading, MyPageFrame, MyToast, myPageMenuItem, useCompact } from '@/widgets/mypage-layout';

import { childSwitchedMessage, childTileColumns, classCardMessage } from '../model/hub';

/** 시안의 아이 칸 바탕(background/nav-bar #f8f8fa). webColors에 같은 값이 없어 여기 둔다. */
const TILE_BACKGROUND = '#f8f8fa';
const TILE_GAP = 16;

/**
 * IA [4] 마이페이지 홈(MY-01, 12-27 시안).
 * 왼쪽은 마이페이지 목록(홈 강조)과 로그아웃·회원 탈퇴, 오른쪽은 위에서부터 보호자 인사 띠, 우리 아이, 수업 연결·이용권 카드다.
 * 아이 칸을 누르면 지금 보는 아이가 바뀌고 알림이 잠깐 뜬다. 선생님·원장은 인사 띠와 이용권 카드만 보인다.
 */
export function MyPage() {
  const navigate = useNavigate();
  const { state } = useAuth();

  useEffect(() => {
    if (state.status === 'loading') return;
    if (state.status !== 'authenticated') {
      navigate('/', { replace: true });
    }
  }, [state.status, navigate]);

  if (state.status !== 'authenticated') return null;

  const { user, token } = state;
  const parent = user.role === 'PARENT';

  return (
    <MyPageFrame
      user={user}
      layout={{ kind: 'hub' }}
      title="마이페이지"
      header={<GuardianBand user={user} onEdit={() => navigate('/mypage/account')} />}
      onBack={() => navigate(homePathFor(user))}
    >
      {parent ? <ChildrenCard onManage={() => navigate('/mypage/children')} onAdd={() => navigate('/mypage/children?add=1')} /> : null}
      <ClassAndSubscriptionRow
        user={user}
        token={token}
        showClasses={parent}
        onJoin={() => navigate('/join')}
        onSubscription={() => navigate(myPageMenuItem(user, 'subscription')?.path ?? '/mypage/subscription')}
      />
    </MyPageFrame>
  );
}

/** 보호자 인사 띠 - 72 보라 원에 이름 첫 글자(선생님 사진이 있으면 사진), 인사와 이메일, 오른쪽 "내 정보 수정". */
function GuardianBand({ user, onEdit }: { user: UserSummary; onEdit: () => void }) {
  const compact = useCompact();
  const initial = user.displayName.trim().charAt(0) || '?';
  return (
    <View style={[styles.band, compact && styles.bandCompact]}>
      <View style={styles.bandInfo}>
        <View style={styles.bandAvatar}>
          {user.profileImageUrl ? (
            <Image source={{ uri: user.profileImageUrl }} style={styles.bandAvatarImage} accessibilityLabel={`${user.displayName} 프로필 이미지`} />
          ) : (
            <Text style={styles.bandInitial}>{initial}</Text>
          )}
        </View>
        <View style={styles.bandText}>
          <Text style={styles.bandTitle} accessibilityRole="header">{`${user.displayName}님, 안녕하세요`}</Text>
          {/* 이메일이 없는 계정(예전 가입)은 아이디를 보인다. */}
          <Text style={styles.bandMeta} numberOfLines={1}>{user.email ?? user.loginId}</Text>
        </View>
      </View>
      <MyButton label="내 정보 수정" variant="secondary" size="md" onPress={onEdit} />
    </View>
  );
}

/** 우리 아이 카드 - 아이 칸(지금 보는 아이는 하늘색과 칩)과 아이 추가 칸. */
function ChildrenCard({ onManage, onAdd }: { onManage: () => void; onAdd: () => void }) {
  const { children, selectedChild, selectChild, load, reload } = useChildren();
  const [width, setWidth] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const hideToast = useCallback(() => setToast(null), []);
  const columns = childTileColumns(width);
  const tileWidth = width > 0 ? (width - TILE_GAP * (columns - 1)) / columns : undefined;

  function choose(child: Child) {
    if (child.id === selectedChild?.id) return;
    selectChild(child.id);
    setToast(childSwitchedMessage(child.name));
  }

  return (
    <MyCard>
      <MyCardHeading
        title="우리 아이"
        right={
          <Pressable
            accessibilityRole="link"
            onPress={onManage}
            style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [styles.manageLink, hovered && styles.manageLinkHover]}
          >
            <Text style={styles.manageLabel}>아이 관리</Text>
            <Icon name="chevronRight" size={18} color={C.neutral600} />
          </Pressable>
        }
      />
      {load.status === 'loading' ? (
        <LoadingState label="아이 프로필을 불러오는 중이에요…" compact />
      ) : load.status === 'error' ? (
        <ErrorState message={load.message} onRetry={() => { void reload(); }} />
      ) : (
        <View style={styles.tiles} onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}>
          {children.map((child) => {
            const selected = child.id === selectedChild?.id;
            return (
              <Pressable
                key={child.id}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={selected ? `${child.name}, 지금 보는 아이` : `${child.name}로 바꾸기`}
                onPress={() => choose(child)}
                style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [
                  styles.tile,
                  tileWidth ? { width: tileWidth } : styles.tileFlex,
                  selected ? styles.tileSelected : hovered && styles.tileHover,
                ]}
              >
                {selected ? (
                  <View style={styles.tileChipWrap} pointerEvents="none">
                    <View style={styles.tileChip}>
                      <Text style={styles.tileChipText}>지금 보는 아이</Text>
                    </View>
                  </View>
                ) : null}
                <ChildAvatar avatarKey={child.avatarKey} size="lg" />
                <View style={styles.tileText}>
                  <Text style={styles.tileName} numberOfLines={1}>{child.name}</Text>
                  <Text style={styles.tileMeta} numberOfLines={1}>{formatChildAge(child)}</Text>
                </View>
              </Pressable>
            );
          })}
          <Pressable
            accessibilityRole="link"
            accessibilityLabel="아이 추가"
            onPress={onAdd}
            style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [
              styles.tile,
              styles.addTile,
              tileWidth ? { width: tileWidth } : styles.tileFlex,
              hovered && styles.addTileHover,
            ]}
          >
            <View style={styles.addCircle}>
              <Icon name="plus" size={18} color={C.purple600} strokeWidth={2.4} />
            </View>
            <Text style={styles.addLabel}>아이 추가</Text>
          </Pressable>
        </View>
      )}
      <MyToast message={toast} onHide={hideToast} />
    </MyCard>
  );
}

/** 수업 연결·이용권 두 카드. 넓으면 나란히, 좁으면 위아래로 둔다. */
function ClassAndSubscriptionRow({
  user,
  token,
  showClasses,
  onJoin,
  onSubscription,
}: {
  user: UserSummary;
  token: string;
  showClasses: boolean;
  onJoin: () => void;
  onSubscription: () => void;
}) {
  const compact = useCompact();
  const [classCount, setClassCount] = useState<number | null>(null);

  useEffect(() => {
    if (!showClasses) return undefined;
    let alive = true;
    // 아이 여러 명이 같은 반에 있을 수 있어 반 id로 센다. 실패하면 null로 두고 일반 안내를 보인다.
    listClassMemberships(token)
      .then((items) => {
        if (alive) setClassCount(new Set(items.map((item) => item.classId)).size);
      })
      .catch(() => {
        if (alive) setClassCount(null);
      });
    return () => {
      alive = false;
    };
  }, [showClasses, token]);

  const free = isFreeAccess(user);
  const subscriptionMeta = free ? FREE_ACCESS_NOTICE : myPageMenuItem(user, 'subscription')?.meta;

  return (
    <View style={[styles.pair, compact && styles.pairStack]}>
      {showClasses ? (
        <MyCard style={styles.pairCard}>
          <View style={styles.pairText}>
            <MyCardHeading title="수업 연결" />
            <Text style={styles.pairBody}>{classCardMessage(classCount)}</Text>
          </View>
          <MyButton label="반 코드 입력하기" size="md" arrow onPress={onJoin} />
        </MyCard>
      ) : null}
      <MyCard style={styles.pairCard}>
        <View style={styles.pairText}>
          <View style={styles.subscriptionTitle}>
            <Text style={styles.sectionTitle} accessibilityRole="header">이용권</Text>
            {free ? (
              <View style={styles.freeChip}>
                <Text style={styles.freeChipText}>무료 이용 중</Text>
              </View>
            ) : user.role === 'PARENT' ? (
              <View style={styles.statusChip}>
                <Text style={styles.statusChipText}>{subscriptionStatusLabel(user.subscriptionStatus)}</Text>
              </View>
            ) : null}
          </View>
          {subscriptionMeta ? <Text style={styles.pairBody}>{subscriptionMeta}</Text> : null}
        </View>
        <MyButton label="이용권 보기" variant="secondary" size="md" onPress={onSubscription} />
      </MyCard>
    </View>
  );
}

const styles = StyleSheet.create({
  band: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 24, paddingVertical: 8 },
  bandCompact: { flexDirection: 'column', alignItems: 'flex-start', gap: 16 },
  bandInfo: { flexDirection: 'row', alignItems: 'center', gap: 24, flexShrink: 1, minWidth: 0 },
  bandAvatar: {
    width: 72,
    height: 72,
    borderRadius: 999,
    backgroundColor: C.purple500,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  bandAvatarImage: { width: '100%', height: '100%' },
  bandInitial: { ...MT.title, fontSize: 26, lineHeight: 34, fontWeight: '700', color: C.white },
  bandText: { gap: 6, flexShrink: 1, minWidth: 0 },
  bandTitle: { ...MT.h4, fontSize: 32, lineHeight: 42, fontWeight: '800', color: C.neutral900 },
  bandMeta: { ...MT.bodyS, color: C.neutral700 },
  manageLink: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 48, paddingHorizontal: 12, borderRadius: 999 },
  manageLinkHover: { backgroundColor: C.neutral100 },
  manageLabel: { ...MT.bodySBold, color: C.neutral600 },
  sectionTitle: { ...MT.title, fontSize: 26, lineHeight: 34, fontWeight: '700', color: C.neutral900 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: TILE_GAP },
  tile: {
    height: 220,
    borderRadius: 24,
    backgroundColor: TILE_BACKGROUND,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  tileFlex: { flexGrow: 1, flexBasis: 200 },
  tileSelected: { backgroundColor: C.skyblue100 },
  tileHover: { backgroundColor: C.neutral100 },
  tileChipWrap: { position: 'absolute', top: -14, left: 0, right: 0, alignItems: 'center' },
  tileChip: { height: 28, paddingHorizontal: 14, borderRadius: 999, backgroundColor: C.purple500, justifyContent: 'center' },
  tileChipText: { ...MT.caption, fontWeight: '700', color: C.white },
  tileText: { alignItems: 'center', gap: 2, maxWidth: '90%' },
  tileName: { ...MT.bodyMBold, color: C.neutral900 },
  tileMeta: { ...MT.bodyS, color: C.neutral600 },
  addTile: { backgroundColor: C.white, borderWidth: 2, borderStyle: 'dashed', borderColor: C.neutral300 },
  addTileHover: { backgroundColor: C.purple50 },
  addCircle: { width: 60, height: 60, borderRadius: 999, backgroundColor: C.purple50, alignItems: 'center', justifyContent: 'center' },
  addLabel: { ...MT.bodyS, color: C.neutral600 },
  pair: { flexDirection: 'row', gap: 24, alignItems: 'stretch' },
  pairStack: { flexDirection: 'column' },
  pairCard: { flex: 1, minWidth: 0, gap: 28, justifyContent: 'space-between' },
  pairText: { gap: 12 },
  pairBody: { ...MT.bodyS, color: C.neutral700 },
  subscriptionTitle: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  freeChip: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4, backgroundColor: C.yellow500 },
  freeChipText: { ...MT.caption, fontWeight: '700', color: C.neutral800 },
  statusChip: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4, backgroundColor: C.purple50 },
  statusChipText: { ...MT.caption, fontWeight: '700', color: C.purple600 },
});
