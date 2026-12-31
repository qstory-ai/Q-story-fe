import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigate } from 'react-router-dom';

import { Icon, Modal, storybookTheme, webColors, type IconName } from '@/shared/ui';
import { hrefWithFrom } from '@/entities/analytics';
import {
  deleteNotification,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  subscribeNotificationRefresh,
  type Notification,
} from '@/entities/notification';

/**
 * BE의 notification.kind별 시각 표현 - 아이콘과 액센트 톤. BE가 알림을 발행할 때 정하는
 * kind 문자열(예: 'tutor-report')과 여기 키가 정확히 매칭돼야 한다. 새 kind가 추가되면
 * 이 표에 항목을 넣고, 없으면 default가 사용된다.
 *
 * tone은 배지 배경(투명도 낮은)과 아이콘 색을 함께 결정하는 시맨틱 라벨이라, 색 자체가 아니라
 * '이 알림이 어떤 성격인지'를 코드에 남긴다 - gold=콘텐츠 도착, positive=관계 성사, brand=신규 참여,
 * warning=손봐야 할 일(초대 만료).
 */
type Presentation = { icon: IconName; tone: 'info' | 'positive' | 'brand' | 'warning' };

const KIND_PRESENTATION: Record<string, Presentation> = {
  // 튜터 세션 완주 → 부모: 리포트 도착
  'tutor-report': { icon: 'report', tone: 'info' },
  // 선생님이 수업(Lesson)을 완료 처리 → 부모: 리포트 도착 (tutor-report와 발신 경로만 다르고
  // 의미는 같아서 같은 아이콘/톤을 쓴다)
  'lesson-report': { icon: 'report', tone: 'info' },
  // 수업 시작 30분 전 → 부모: 곧 시작 알림
  'lesson-reminder': { icon: 'clock', tone: 'info' },
  // 그림책 모험대 - 그 가정의 모험이 열린 날(월·수·금)과 주간 리포트가 열린 날(일 오전 9시)
  'adventure-open': { icon: 'book', tone: 'brand' },
  'adventure-report': { icon: 'report', tone: 'info' },
  // 관리자가 입금을 확인했거나 이용권을 바로 열어 줌 → 부모: 이용권 개통(be winter-paid)
  'winter-paid': { icon: 'sparkles', tone: 'positive' },
  // 부모가 튜터 초대 수락 → 튜터: 새 연결 성사
  'tutor-invite-accepted': { icon: 'users', tone: 'positive' },
  // 튜터가 기관 초대 수락 → 원장: 새 소속 선생님
  'org-tutor-invite-accepted': { icon: 'graduationCap', tone: 'positive' },
  // 부모가 반 가입 → 원장: 새 반원. 명단 학생에 이어졌으면 같은 kind로 "보호자 연결을 확인해 주세요"가 온다(be#43,
  // 아래 presentationFor가 warning 톤으로 바꾼다).
  'class-parent-joined': { icon: 'users', tone: 'brand' },
  // 같은 일 → 담임 선생님(be#43 전에는 원장에게만 갔다)
  'tutor-class-parent-joined': { icon: 'users', tone: 'brand' },
  // 담임·원장이 잘못된 보호자 연결을 해제 → 부모: 그 아이 기록을 더 볼 수 없음
  'class-parent-unlinked': { icon: 'users', tone: 'warning' },
  // 반 수업 기록 도착 → 원장: 반 리포트(반 상세로 이동)
  'class-report': { icon: 'report', tone: 'info' },
  // 선생님이 담임 초대 수락 → 원장: 반에 담임이 생김
  'homeroom-invite-accepted': { icon: 'users', tone: 'positive' },
  // 원장이 담임으로 정함 → 선생님: 새로 맡은 반
  'homeroom-assigned': { icon: 'users', tone: 'brand' },
  // 담임이 다른 선생님으로 바뀜 → 이전 담임·원장
  'homeroom-changed': { icon: 'users', tone: 'brand' },
  // 담임·기관 초대가 만료됐거나 곧 만료 → 원장: 새 코드가 필요할 수 있음
  'invite-expired': { icon: 'clock', tone: 'warning' },
  'invite-expiring': { icon: 'clock', tone: 'warning' },
  // 선생님이 검색으로 기관에 소속 신청 → 원장: 선생님 관리에서 수락·거절(be 083)
  'org-join-requested': { icon: 'graduationCap', tone: 'brand' },
  // 원장이 소속 신청을 수락/거절 → 선생님
  'org-join-accepted': { icon: 'graduationCap', tone: 'positive' },
  'org-join-rejected': { icon: 'graduationCap', tone: 'warning' },
  // 운영팀이 관리자 화면에서 보낸 안내·소식(be 173 admin-notice) → 고객 전체 또는 마케팅 동의 고객
  'admin-notice': { icon: 'sparkles', tone: 'brand' },
};

const DEFAULT_PRESENTATION: Presentation = { icon: 'bell', tone: 'info' };

/**
 * 명단 학생 보호자 연결 확인(be#43 notifyRosterLinkToVerify)은 새 반원 알림과 kind가 같다 - 서버는 제목을
 * "… 보호자 연결을 확인해 주세요"로 보낸다. 손봐야 할 일일 수 있으니 warning 톤으로 띄운다.
 */
const PARENT_JOINED_KINDS = new Set(['class-parent-joined', 'tutor-class-parent-joined']);

function presentationFor(kind: string, title = ''): Presentation {
  const base = KIND_PRESENTATION[kind] ?? DEFAULT_PRESENTATION;
  if (PARENT_JOINED_KINDS.has(kind) && title.includes('확인해 주세요')) return { ...base, tone: 'warning' };
  return base;
}

function toneColors(tone: Presentation['tone']): { background: string; icon: string } {
  switch (tone) {
    case 'positive':
      return {
        background: storybookTheme.semantic.positive.background,
        icon: storybookTheme.semantic.positive.text,
      };
    case 'warning':
      return {
        background: storybookTheme.status.warning.background,
        icon: storybookTheme.status.warning.text,
      };
    case 'brand':
      return {
        background: storybookTheme.semantic.brand.secondary,
        icon: storybookTheme.color.primary,
      };
    case 'info':
    default:
      // 'brand'(보라)와 구분되는 하늘색(info).
      return {
        background: storybookTheme.status.info.background,
        icon: storybookTheme.status.info.text,
      };
  }
}

type Props = {
  token: string;
  /** large = 보호자 홈 시안(56 원·24 아이콘). 기본 40. */
  size?: 'default' | 'large';
};

/**
 * 홈 상단바의 알림 벨. 클릭하면 최신 30개를 조회해 모달 드로어로 표시한다.
 *
 * 정책:
 *  - 마운트 즉시 목록을 fetch해 unread 뱃지를 미리 계산한다(뱃지가 열기 전에도 보여야 정보가치가 있다).
 *  - 열기(open) 순간에 다시 fetch해 최신화(첫 로드 이후 새 알림이 왔을 수 있음).
 *  - 항목 클릭 → mark-read 호출 + href가 있으면 이동(모달 닫음). href가 없으면 읽음만 표시.
 *  - "모두 읽음"은 부가 액션으로 모달의 링크 액션에 둔다 - 대량 unread 상황에서 한 번에 처리.
 *
 * 인증되지 않은 사용자에게는 호출되지 않는다(호출부가 token 존재 여부를 판단).
 */
export function NotificationBell({ token, size = 'default' }: Props) {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);
  // 첫 fetch 전 드로어를 열면 "불러오는 중"을 보도록 true로 시작한다.
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // 사용자 액션으로만 불리는 재조회 함수 - 초기 fetch는 아래 effect가 별도로 담당한다.
  const refresh = useCallback(() => {
    setLoading(true);
    setError(null);
    listNotifications(token)
      .then((response) => {
        setNotifications(response.notifications);
        setUnreadCount(response.unreadCount);
      })
      .catch(() => setError('알림을 불러오지 못했어요.'))
      .finally(() => setLoading(false));
  }, [token]);

  // refresh를 재사용하지 않는 이유: effect 안에서 setLoading(true)를 동기 호출하지 않기 위해.
  useEffect(() => {
    let cancelled = false;
    listNotifications(token)
      .then((response) => {
        if (cancelled) return;
        setNotifications(response.notifications);
        setUnreadCount(response.unreadCount);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setError('알림을 불러오지 못했어요.');
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  // 앱이 켜져 있을 때 푸시가 오면 목록·뱃지를 새로 고친다(시스템 알림은 따로 띄우지 않는다).
  useEffect(() => subscribeNotificationRefresh(refresh), [refresh]);

  const openDrawer = useCallback(() => {
    setOpen(true);
    refresh();
  }, [refresh]);

  const handleItemPress = useCallback(
    async (n: Notification) => {
      // 낙관적 업데이트: 즉시 read 처리해 뱃지가 반응하게, 실패는 조용히(다음 refresh에서 원복됨).
      setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, readAt: x.readAt ?? new Date().toISOString() } : x)));
      if (n.readAt === null) setUnreadCount((c) => Math.max(0, c - 1));
      try {
        await markNotificationRead(token, n.id);
      } catch {
        // ignore - 다음 열림에서 refresh로 실 상태 확인
      }
      if (n.href) {
        setOpen(false);
        navigate(hrefWithFrom(n.href, 'notification'));
      }
    },
    [token, navigate],
  );

  const handleMarkAll = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() })));
    setUnreadCount(0);
    try {
      await markAllNotificationsRead(token);
    } catch {
      // 실패해도 UX상 낙관적 상태 유지 - 다음 열림에서 refresh가 실 상태 반영.
    }
  }, [token]);

  const handleDelete = useCallback(
    async (n: Notification) => {
      // 낙관적 제거 - 목록에서 즉시 빼고 unread였다면 뱃지 카운트도 감소.
      setNotifications((prev) => prev.filter((x) => x.id !== n.id));
      if (n.readAt === null) setUnreadCount((c) => Math.max(0, c - 1));
      try {
        await deleteNotification(token, n.id);
      } catch {
        // 실패 시엔 다음 refresh에서 원복 - 알림은 ephemeral이라 짧게 다시 나타나도 큰 문제 아님.
      }
    },
    [token],
  );

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={unreadCount > 0 ? `알림 (${unreadCount}개 읽지 않음)` : '알림'}
        onPress={openDrawer}
        style={({ pressed }) => [styles.bellButton, size === 'large' && styles.bellButtonLarge, pressed && styles.pressed]}
      >
        <Icon name="bell" size={size === 'large' ? 24 : 18} color={storybookTheme.color.onContent} />
        {unreadCount > 0 ? <View style={styles.badge} /> : null}
      </Pressable>

      <Modal
        visible={open}
        accessibilityLabel="알림"
        title="알림"
        eyebrow={unreadCount > 0 ? `${unreadCount}개 새 소식` : undefined}
        positiveAction={{ label: '닫기', onPress: () => setOpen(false) }}
        linkAction={unreadCount > 0 ? { label: '모두 읽음', onPress: handleMarkAll } : undefined}
      >
        {loading && notifications.length === 0 ? (
          <Text style={styles.status}>불러오는 중이에요…</Text>
        ) : error ? (
          <Text style={styles.status}>{error}</Text>
        ) : notifications.length === 0 ? (
          <Text style={styles.status}>아직 알림이 없어요.</Text>
        ) : (
          <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
            {notifications.map((n) => {
              const { icon, tone } = presentationFor(n.kind, n.title);
              const colors = toneColors(tone);
              return (
                <View
                  key={n.id}
                  style={[styles.row, n.readAt === null && styles.rowUnread]}
                >
                  <Pressable
                    accessibilityRole={n.href ? 'link' : 'button'}
                    onPress={() => handleItemPress(n)}
                    style={({ pressed }) => [styles.rowMain, pressed && styles.pressed]}
                  >
                    <View style={[styles.rowIconFrame, { backgroundColor: colors.background }]}>
                      <Icon name={icon} size={16} color={colors.icon} />
                    </View>
                    <View style={styles.rowBody}>
                      <Text style={styles.rowTitle}>{n.title}</Text>
                      {n.body ? <Text style={styles.rowSubtitle}>{n.body}</Text> : null}
                      <Text style={styles.rowMeta}>{formatRelative(n.createdAt)}</Text>
                    </View>
                    {n.readAt === null ? <View style={styles.rowUnreadDot} /> : null}
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${n.title} 알림 삭제`}
                    onPress={() => handleDelete(n)}
                    hitSlop={4}
                    style={({ pressed }) => [styles.rowDeleteButton, pressed && styles.pressed]}
                  >
                    <Icon name="close" size={14} color={storybookTheme.color.onCardMuted} />
                  </Pressable>
                </View>
              );
            })}
          </ScrollView>
        )}
      </Modal>
    </>
  );
}

const MONTH_DAY_FORMAT = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric' });

/** "3분 전 / 2시간 전 / 어제 / 3월 12일" 정도의 대략 상대 시간. 정확도는 벨 목록 UX에 충분. */
function formatRelative(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const diffMinutes = Math.max(0, Math.floor((Date.now() - then) / 60000));
  if (diffMinutes < 1) return '방금 전';
  if (diffMinutes < 60) return `${diffMinutes}분 전`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}시간 전`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return '어제';
  if (diffDays < 7) return `${diffDays}일 전`;
  return MONTH_DAY_FORMAT.format(new Date(iso));
}

const styles = StyleSheet.create({
  bellButton: {
    width: 40,
    height: 40,
    borderRadius: storybookTheme.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    backgroundColor: storybookTheme.color.contentPanel,
    borderColor: storybookTheme.color.contentPanelBorder,
  },
  // 보호자 홈 시안(btn/알림) - 56 흰 원, Neutral 200 테두리.
  bellButtonLarge: { width: 56, height: 56, backgroundColor: webColors.white, borderColor: webColors.neutral200 },
  pressed: { opacity: 0.85 },
  badge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: storybookTheme.radius.pill,
    backgroundColor: storybookTheme.color.error,
    borderWidth: 1,
    borderColor: storybookTheme.color.background,
  },
  status: {
    fontSize: storybookTheme.type.sm,
    color: storybookTheme.color.onCardMuted,
    textAlign: 'center',
    paddingVertical: storybookTheme.spacing.md,
  },
  list: { maxHeight: 360 },
  listContent: { gap: storybookTheme.spacing.sm },
  // 본문(rowMain)과 삭제 버튼(rowDeleteButton)을 나란히 두는 컨테이너 - 배경/padding 담당.
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: storybookTheme.spacing.xs,
    padding: storybookTheme.spacing.ms,
    borderRadius: storybookTheme.radius.input,
    backgroundColor: storybookTheme.color.pillBackground,
  },
  rowMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: storybookTheme.spacing.sm,
  },
  rowDeleteButton: {
    width: 24,
    height: 24,
    borderRadius: storybookTheme.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  rowUnread: {
    backgroundColor: storybookTheme.color.pillBorder,
  },
  // kind별 아이콘 프레임 - background/icon 색은 toneColors()가 인라인으로 결정한다.
  rowIconFrame: {
    width: 32,
    height: 32,
    borderRadius: storybookTheme.radius.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowUnreadDot: {
    width: 8,
    height: 8,
    borderRadius: storybookTheme.radius.pill,
    backgroundColor: storybookTheme.color.gold,
    marginTop: 4,
  },
  rowBody: { flex: 1, gap: 2 },
  rowTitle: {
    fontSize: storybookTheme.type.sm,
    fontWeight: storybookTheme.type.weight.bold,
    color: storybookTheme.color.onCardTitle,
  },
  rowSubtitle: {
    fontSize: storybookTheme.type.xs,
    lineHeight: storybookTheme.type.xs * storybookTheme.lineHeight.normal,
    color: storybookTheme.color.onCardBody,
  },
  rowMeta: {
    fontSize: storybookTheme.type.xxs,
    color: storybookTheme.color.onCardMuted,
    marginTop: 2,
  },
});
