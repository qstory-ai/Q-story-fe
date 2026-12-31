import { useCallback, useEffect, useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { useNavigate } from 'react-router-dom';

import { ErrorState, Icon, LoadingState, webColors as C } from '@/shared/ui';
import { hasKoreanBatchim } from '@/shared/lib';
import { homePathFor, isFreeAccess, listClassMemberships, useAuth, type UserSummary } from '@/entities/auth';
import { ChildAvatar, formatChildAge, useChildren, type Child } from '@/entities/child';
import { FREE_ACCESS_NOTICE, subscriptionStatusLabel } from '@/shared/config';
import { MT, MyButton, MyCard, MyCardHeading, MyPageFrame, MyToast, myPageMenuItem, useCompact } from '@/widgets/mypage-layout';
import { listStories } from '@/entities/story';
import {
  ADVENTURE_WEEK_NAMES,
  adventureBookPath,
  currentAdventureWeek,
  winterDeadlineLabel,
  monthDay,
  useMyWinterStanding,
  winterPassSummary,
  winterProductName,
  type MyWinterPass,
  type WinterOrder,
} from '@/entities/winter-order';

import { childSwitchedMessage, childTileColumns, classCardMessage } from '../model/hub';

/** 시안의 아이 칸 바탕(background/nav-bar #f8f8fa). webColors에 같은 값이 없어 여기 둔다. */
const TILE_BACKGROUND = '#f8f8fa';
const TILE_GAP = 16;
/** 시안 orange/50 · 300 · 600. webColors에 없어 여기 둔다(입금 확인 중 MY-18C). */
const ORANGE_50 = '#fff5ef';
const ORANGE_300 = '#ffa66b';
const ORANGE_600 = '#e06414';
const SCHEDULE_PATH = '/mypage/subscription?view=schedule';
// 입금 안내(PAY-03)는 /winter 구매 단계의 주문 카드에 있다. 그냥 /winter는 소개 화면이다.
const DEPOSIT_PATH = '/winter?step=buy';
const REPORTS_PATH = '/reports';

/** 홈 카드가 그리는 겨울 이용권 상태. 이용 중(MY-18 · 18B), 입금 확인 중(18C), 이용 끝(18D). */
type WinterHome =
  | { kind: 'active'; pass: MyWinterPass }
  | { kind: 'ended'; pass: MyWinterPass }
  | { kind: 'checking'; order: WinterOrder };

type ChipTone = 'sky' | 'purple' | 'orange' | 'neutral';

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

  return <MyPageBody user={state.user} token={state.token} />;
}

function MyPageBody({ user, token }: { user: UserSummary; token: string }) {
  const navigate = useNavigate();
  const parent = user.role === 'PARENT';
  // 모험대 주문(MY-18 · 18B · 18C · 18D). 없으면 예전 마이페이지 그대로다.
  const { standing } = useMyWinterStanding(token, parent);
  const winter: WinterHome | null = standing?.pass
    ? { kind: standing.pass.summary.state === 'ended' ? 'ended' : 'active', pass: standing.pass }
    : standing?.checking
      ? { kind: 'checking', order: standing.checking }
      : null;
  const band = winter ? bandChip(winter) : null;

  return (
    <MyPageFrame
      user={user}
      layout={{ kind: 'hub' }}
      title="마이페이지"
      header={<GuardianBand user={user} chip={band} onEdit={() => navigate('/mypage/account')} />}
      onBack={() => navigate(homePathFor(user))}
    >
      {parent ? <ChildrenCard onManage={() => navigate('/mypage/children')} onAdd={() => navigate('/mypage/children?add=1')} /> : null}
      {winter?.kind === 'active' ? <AdventureCard pass={winter.pass} onGo={() => navigate('/parent')} /> : null}
      {winter?.kind === 'ended' ? (
        <EndedAdventureCard
          pass={winter.pass}
          onReports={() => navigate(REPORTS_PATH)}
          onBook={() => navigate(adventureBookPath())}
        />
      ) : null}
      {winter?.kind === 'checking' ? <CheckingCard order={winter.order} onDeposit={() => navigate(DEPOSIT_PATH)} /> : null}
      <ClassAndSubscriptionRow
        user={user}
        token={token}
        winter={winter}
        onSchedule={winter?.kind === 'active' ? () => navigate(SCHEDULE_PATH) : undefined}
        showClasses={parent}
        onJoin={() => navigate('/join')}
        onSubscription={() => navigate(myPageMenuItem(user, 'subscription')?.path ?? '/mypage/subscription')}
      />
    </MyPageFrame>
  );
}

/** 인사 띠 칩. 기본형 이용 중은 하늘, 프리미엄은 보라, 입금 확인 중은 주황, 끝나면 회색이다. */
function bandChip(winter: WinterHome): { label: string; tone: ChipTone } {
  if (winter.kind === 'checking') return { label: `${winterProductName(winter.order.product)} 입금 확인 중`, tone: 'orange' };
  const product = winterProductName(winter.pass.order.product);
  if (winter.kind === 'ended') return { label: `${product} 이용 종료`, tone: 'neutral' };
  return winter.pass.order.product === 'PREMIUM' ? { label: `${product} 이용 중`, tone: 'purple' } : { label: `${product} 이용 중`, tone: 'sky' };
}

/** 보호자 인사 띠 - 72 보라 원에 이름 첫 글자(선생님 사진이 있으면 사진), 인사와 이메일, 오른쪽 "내 정보 수정". */
function GuardianBand({ user, chip, onEdit }: { user: UserSummary; chip: { label: string; tone: ChipTone } | null; onEdit: () => void }) {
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
          <View style={styles.bandTitleRow}>
            <Text style={styles.bandTitle} accessibilityRole="header">{`${user.displayName}님, 안녕하세요`}</Text>
            {chip ? <ToneChip label={chip.label} tone={chip.tone} /> : null}
          </View>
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

/** 《눈사람은 여름에 뭘 할까?》예요 - 제목 끝의 물음표 같은 부호는 빼고 받침을 본다. */
function storyTitleCopula(title: string): string {
  return hasKoreanBatchim(title.replace(/[\s?!.…]+$/, '')) ? '이에요' : '예요';
}

/** 모험대 카드(MY-18) - 하늘 그라데이션 위에 기수와 기간, 이번 주 그림책, 네 주 칸. 이번 주 칸만 흰 바탕에 보라 테두리다. */
function AdventureCard({ pass, onGo }: { pass: MyWinterPass; onGo: () => void }) {
  const compact = useCompact();
  const week = pass.schedule ? currentAdventureWeek(pass.schedule) : 1;
  const storyId = pass.schedule?.weeks?.find((row) => row.week === week)?.storyId ?? null;
  const [title, setTitle] = useState<string | null>(null);

  useEffect(() => {
    if (!storyId) return undefined;
    let alive = true;
    listStories()
      .then((list) => {
        if (alive) setTitle(list.find((story) => story.storyId === storyId)?.title ?? null);
      })
      .catch(() => {
        // 제목이 없으면 주차 이름으로 말한다.
      });
    return () => {
      alive = false;
    };
  }, [storyId]);

  return (
    <View style={[styles.adventure, compact && styles.adventureCompact]}>
      <View style={[styles.adventureHead, compact && styles.adventureHeadCompact]}>
        <View style={styles.adventureText}>
          <View style={styles.adventureTitleRow}>
            <Text style={styles.sectionTitle} accessibilityRole="header">그림책 모험대 1기</Text>
            <View style={styles.whiteChip}>
              <Text style={styles.whiteChipText}>{pass.summary.rangeLabel}</Text>
            </View>
          </View>
          <Text style={styles.adventureLine}>
            {title ? `이번 주 그림책은 《${title}》${storyTitleCopula(title)}.` : `이번 주는 ${week}주차 ${ADVENTURE_WEEK_NAMES[week - 1] ?? ''} 모험이에요.`}
          </Text>
        </View>
        <MyButton label="모험하러 가기" size="md" arrow onPress={onGo} />
      </View>
      <View style={[styles.weeks, compact && styles.weeksCompact]}>
        {ADVENTURE_WEEK_NAMES.map((name, index) => {
          const current = index + 1 === week;
          return (
            <View key={name} style={[styles.weekTile, compact && styles.weekTileCompact, current && styles.weekTileCurrent]}>
              <Text style={[styles.weekLabel, current && styles.weekLabelCurrent]}>{`${index + 1}주차`}</Text>
              <Text style={[styles.weekName, current && styles.weekNameCurrent]} numberOfLines={1}>{name}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** 입금 확인 중 카드(MY-18C) - 주황 바탕에 주문번호와 입금 마감, '입금 안내 보기'. 네 주 칸은 없다. */
function CheckingCard({ order, onDeposit }: { order: WinterOrder; onDeposit: () => void }) {
  const compact = useCompact();
  return (
    <View style={[styles.adventure, styles.checking, compact && styles.adventureCompact]}>
      <View style={[styles.adventureHead, compact && styles.adventureHeadCompact]}>
        <View style={styles.adventureText}>
          <View style={styles.adventureTitleRow}>
            <Text style={styles.sectionTitle} accessibilityRole="header">입금을 확인하고 있어요</Text>
            <View style={styles.whiteChip}>
              <Text style={styles.whiteChipText}>{`주문 ${order.orderNo}`}</Text>
            </View>
          </View>
          <Text style={styles.adventureLine}>
            {`이미 이체하셨다면 다시 보내지 마세요. ${winterDeadlineLabel(order.depositDeadlineAt)}까지 입금하면 확인이 늦어져도 가격은 그대로예요.`}
          </Text>
        </View>
        <MyButton label="입금 안내 보기" size="md" arrow onPress={onDeposit} />
      </View>
    </View>
  );
}

/** 이용이 끝난 모험대 카드(MY-18D) - 하늘 바탕, 리포트·모험록 버튼, 네 주 칸은 모두 회색이다. */
function EndedAdventureCard({ pass, onReports, onBook }: { pass: MyWinterPass; onReports: () => void; onBook: () => void }) {
  const compact = useCompact();
  return (
    <View style={[styles.adventure, compact && styles.adventureCompact]}>
      <View style={[styles.adventureHead, compact && styles.adventureHeadCompact]}>
        <View style={styles.adventureText}>
          <View style={styles.adventureTitleRow}>
            <Text style={styles.sectionTitle} accessibilityRole="header">4주 모험을 모두 마쳤어요</Text>
            <View style={styles.whiteChip}>
              <Text style={styles.whiteChipText}>{pass.summary.rangeLabel}</Text>
            </View>
          </View>
          <Text style={styles.adventureLine}>아이가 만든 작품과 모험록, 리포트는 다시 볼 수 있어요.</Text>
        </View>
        <View style={styles.endedActions}>
          <MyButton label="리포트 보기" variant="secondary" size="md" onPress={onReports} />
          <MyButton label="모험록 보기" size="md" arrow onPress={onBook} />
        </View>
      </View>
      <View style={[styles.weeks, compact && styles.weeksCompact]}>
        {ADVENTURE_WEEK_NAMES.map((name, index) => (
          <View key={name} style={[styles.weekTile, compact && styles.weekTileCompact]}>
            <Text style={styles.weekLabel}>{`${index + 1}주차`}</Text>
            <Text style={styles.weekName} numberOfLines={1}>{name}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function ToneChip({ label, tone }: { label: string; tone: ChipTone }) {
  return (
    <View style={[styles.toneChip, CHIP_TONES[tone].box]}>
      <Text style={[styles.toneChipText, CHIP_TONES[tone].text]}>{label}</Text>
    </View>
  );
}

/** 수업 연결·이용권 두 카드. 넓으면 나란히, 좁으면 위아래로 둔다. */
function ClassAndSubscriptionRow({
  user,
  token,
  winter,
  onSchedule,
  showClasses,
  onJoin,
  onSubscription,
}: {
  user: UserSummary;
  token: string;
  /** 모험대 주문. 있으면 이용권 카드가 상품과 남은 날을 보인다(MY-18 · 18B · 18C · 18D). */
  winter: WinterHome | null;
  onSchedule?: () => void;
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
          {/* 모험대 시안(MY-18 · 18B · 18C · 18D)은 보조 버튼이고 화살표가 없다. */}
          {winter ? (
            <MyButton label="반 코드 입력하기" variant="secondary" size="md" onPress={onJoin} />
          ) : (
            <MyButton label="반 코드 입력하기" size="md" arrow onPress={onJoin} />
          )}
        </MyCard>
      ) : null}
      {winter ? (
        <WinterPassCard winter={winter} onSubscription={onSubscription} onSchedule={onSchedule} />
      ) : (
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
      )}
    </View>
  );
}

/**
 * 이용권 카드(MY-18 · 18B · 18C · 18D). 프리미엄 이용 중은 보라 2px 테두리와 보라 막대다.
 * 입금 확인 중은 아직 날짜가 없어 막대가 비고, 끝나면 회색 막대가 끝까지 찬다.
 */
function WinterPassCard({ winter, onSubscription, onSchedule }: { winter: WinterHome; onSubscription: () => void; onSchedule?: () => void }) {
  const order = winter.kind === 'checking' ? winter.order : winter.pass.order;
  // 입금 확인 중에는 이용 기간 요약이 없어 주문 날짜로 상품 이름(4주 기본형)만 만든다.
  const summary = winter.kind === 'checking' ? winterPassSummary(order, order.accessStartsOn) : winter.pass.summary;
  const premium = winter.kind === 'active' && order.product === 'PREMIUM';
  const chip: { label: string; tone: ChipTone | 'green' } =
    winter.kind === 'checking'
      ? { label: '입금 확인 중', tone: 'orange' }
      : winter.kind === 'ended'
        ? { label: '이용 종료', tone: 'neutral' }
        : { label: summary.state === 'upcoming' ? '이용 전' : '이용 중', tone: 'green' };
  const left =
    winter.kind === 'checking' ? `이용권이 열린 날부터 ${summary.totalDays}일` : winter.kind === 'ended' ? `${monthDay(order.accessEndsOn)}에 끝났어요` : summary.untilLabel;
  const right = winter.kind === 'checking' ? '시작 전' : winter.kind === 'ended' ? `${summary.totalDays}일 완료` : `${summary.daysLeft}일 남음`;
  const progress = winter.kind === 'checking' ? 0 : winter.kind === 'ended' ? 1 : summary.progress;
  const fill = winter.kind === 'ended' ? C.neutral500 : premium ? C.purple500 : C.skyblue600;

  return (
    <MyCard style={[styles.pairCard, premium && styles.premiumCard]}>
      <View style={styles.pairText}>
        <View style={styles.subscriptionHead}>
          <Text style={styles.sectionTitle} accessibilityRole="header">이용권</Text>
          {chip.tone === 'green' ? (
            <View style={styles.greenChip}>
              <Text style={styles.greenChipText}>{chip.label}</Text>
            </View>
          ) : (
            <ToneChip label={chip.label} tone={chip.tone} />
          )}
        </View>
        <Text style={styles.passName}>{summary.productLabel}</Text>
        <View style={styles.passPeriod}>
          <View style={styles.passPeriodRow}>
            <Text style={styles.pairBody}>{left}</Text>
            <Text style={styles.passLeft}>{right}</Text>
          </View>
          <PassBar progress={progress} color={fill} />
        </View>
      </View>
      <View style={styles.passActions}>
        <MyButton label="이용권 보기" variant="secondary" size="md" onPress={onSubscription} />
        {onSchedule ? (
          <Pressable
            accessibilityRole="link"
            onPress={onSchedule}
            style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [styles.manageLink, hovered && styles.manageLinkHover]}
          >
            <Text style={styles.manageLabel}>모험 일정 보기</Text>
            <Icon name="chevronRight" size={18} color={C.neutral600} />
          </Pressable>
        ) : null}
      </View>
    </MyCard>
  );
}

/** 이용 기간 진행 막대 - 8 높이 회색 줄 위에 지난 날만큼 색을 채운다. */
function PassBar({ progress, color }: { progress: number; color: string }) {
  return (
    <View style={styles.bar} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}>
      <View style={[styles.barFill, { width: `${Math.round(progress * 1000) / 10}%`, backgroundColor: color }]} />
    </View>
  );
}

function webOnly(style: object): object {
  return Platform.OS === 'web' ? style : {};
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
  bandTitleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 12, rowGap: 6 },
  toneChip: { height: 28, paddingHorizontal: 14, borderRadius: 999, justifyContent: 'center' },
  toneChipText: { ...MT.caption, fontWeight: '700' },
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
  subscriptionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  greenChip: { height: 28, paddingHorizontal: 14, borderRadius: 999, backgroundColor: C.green50, justifyContent: 'center' },
  greenChipText: { ...MT.caption, fontWeight: '700', color: C.green600 },
  passName: { ...MT.h4, fontSize: 32, lineHeight: 42, fontWeight: '800', color: C.neutral900 },
  passPeriod: { gap: 8 },
  passPeriodRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  passLeft: { ...MT.bodySBold, color: C.neutral900 },
  passActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  bar: { height: 8, borderRadius: 999, backgroundColor: C.neutral200, overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 999 },
  premiumCard: { borderWidth: 2, borderColor: C.purple500 },
  checking: { backgroundColor: ORANGE_50, borderWidth: 1, borderColor: ORANGE_300, ...webOnly({ backgroundImage: 'none' }) },
  endedActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  adventure: {
    borderRadius: 32,
    paddingHorizontal: 40,
    paddingTop: 36,
    paddingBottom: 40,
    gap: 24,
    backgroundColor: C.skyblue200,
    overflow: 'hidden',
    ...webOnly({ backgroundImage: `linear-gradient(180deg, ${C.skyblue300}, ${C.skyblue200})` }),
  },
  adventureCompact: { paddingHorizontal: 24, paddingTop: 28, paddingBottom: 28, borderRadius: 24 },
  adventureHead: { flexDirection: 'row', alignItems: 'center', gap: 24 },
  adventureHeadCompact: { flexDirection: 'column', alignItems: 'flex-start', gap: 16 },
  adventureText: { flex: 1, minWidth: 0, gap: 6 },
  adventureTitleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 12, rowGap: 6 },
  whiteChip: { height: 28, paddingHorizontal: 14, borderRadius: 999, backgroundColor: C.white, justifyContent: 'center' },
  whiteChipText: { ...MT.caption, fontWeight: '700', color: C.neutral700 },
  adventureLine: { ...MT.bodyS, color: C.neutral800 },
  weeks: { flexDirection: 'row', gap: 12 },
  weeksCompact: { flexWrap: 'wrap' },
  weekTile: {
    flex: 1,
    minWidth: 0,
    gap: 2,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: C.neutral50,
    backgroundColor: C.neutral50,
  },
  weekTileCompact: { flexBasis: '45%', flexGrow: 1 },
  weekTileCurrent: { backgroundColor: C.white, borderColor: C.purple500 },
  weekLabel: { ...MT.bodySBold, color: C.neutral700 },
  weekLabelCurrent: { color: C.purple600 },
  weekName: { ...MT.bodyS, color: C.neutral700 },
  weekNameCurrent: { color: C.neutral900 },
  freeChip: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4, backgroundColor: C.yellow500 },
  freeChipText: { ...MT.caption, fontWeight: '700', color: C.neutral800 },
  statusChip: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4, backgroundColor: C.purple50 },
  statusChipText: { ...MT.caption, fontWeight: '700', color: C.purple600 },
});

const CHIP_TONES: Record<ChipTone, { box: object; text: object }> = {
  sky: { box: { backgroundColor: C.skyblue50 }, text: { color: C.skyblue600 } },
  purple: { box: { backgroundColor: C.purple500 }, text: { color: C.white } },
  orange: { box: { backgroundColor: ORANGE_50 }, text: { color: ORANGE_600 } },
  neutral: { box: { backgroundColor: C.neutral50 }, text: { color: C.neutral700 } },
};
