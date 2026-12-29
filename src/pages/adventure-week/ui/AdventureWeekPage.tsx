import { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

import { AppNavShell, Icon, LoadingState, webColors as C } from '@/shared/ui';
import { dashboardNavItems, useAuth, useRoleGuard } from '@/entities/auth';
import { useChildren } from '@/entities/child';
import { listStories, type StoryCatalogEntry } from '@/entities/story';
import {
  adventureStepPath,
  adventureWeek,
  adventureWeekName,
  fetchAdventureProgress,
  fetchMyWinterOrder,
  type AdventureDay,
  type AdventureProgress,
  type WinterSchedule,
} from '@/entities/winter-order';
import { DASHBOARD_CONTENT_MAX, DASHBOARD_CONTENT_PADDING, DashCard, DashCover, dashText, useDashboardWidth } from '@/widgets/parent-dashboard-kit';

import { adventureReportPath, dayActionLabel, DAY_DESCRIPTION, reportOpenLine, weekRangeLabel } from '../model/adventure-week';

const ART = '/guardian/winter/adventure';
const BODY_S = { fontSize: 17, lineHeight: 26, fontWeight: '400' as const };
const DAY_ART: Record<AdventureDay['step'], string> = {
  READ: `${ART}/day-read.webp`,
  TALK: `${ART}/day-talk.webp`,
  CREATE: `${ART}/day-create.webp`,
};

type Load =
  | { status: 'loading' }
  | { status: 'ready'; schedule: WinterSchedule; progress: AdventureProgress }
  | { status: 'none' };

/**
 * 서재 모험 주차 화면(시안 LIB-13). 왼쪽은 그 주 그림책, 오른쪽은 요일 모험 세 줄과 리포트 · 모험록 카드다.
 * 요일 줄은 홈과 같은 adventureWeek() 상태를 쓴다. 마친 날은 다시 보기, 오늘은 보라 테두리와 바로 가기, 안 열린 날은 여는 날짜를 쓴다.
 * 이용권이 없거나 그 주가 일정에 없으면 서재로 돌려보낸다.
 */
export function AdventureWeekPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const params = useParams();
  const weekNumber = Number(params.week);
  const { state } = useAuth();
  useRoleGuard(navigate, ['PARENT']);
  const { selectedChild } = useChildren();
  const { width, onLayout } = useDashboardWidth();
  const compact = width > 0 && width < 640;
  const stacked = width > 0 && width < 960;

  const token = state.status === 'authenticated' ? state.token : null;
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [stories, setStories] = useState<StoryCatalogEntry[] | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    fetchMyWinterOrder(token)
      .then(async (mine) => {
        if (!mine.passOpen || !mine.schedule?.weeks?.length) {
          if (!cancelled) setLoad({ status: 'none' });
          return;
        }
        const progress = await fetchAdventureProgress(token);
        if (!cancelled) setLoad(progress.passOpen ? { status: 'ready', schedule: mine.schedule, progress } : { status: 'none' });
      })
      .catch(() => {
        if (!cancelled) setLoad({ status: 'none' });
      });
    listStories()
      .then((list) => {
        if (!cancelled) setStories(list);
      })
      .catch(() => {
        // 표지가 없어도 화면은 쓸 수 있다.
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const week = useMemo(() => {
    if (load.status !== 'ready' || !selectedChild || !Number.isInteger(weekNumber)) return null;
    const done = load.progress.children.find((row) => row.childId === selectedChild.id)?.done ?? [];
    return adventureWeek(load.schedule, done, weekNumber);
  }, [load, selectedChild, weekNumber]);

  useEffect(() => {
    if (load.status === 'none') navigate('/library', { replace: true });
  }, [load.status, navigate]);

  if (state.status !== 'authenticated') return null;

  const story = week?.storyId ? stories?.find((item) => item.storyId === week.storyId) ?? null : null;
  const childId = selectedChild?.id ?? null;
  const goStep = (day: AdventureDay) => navigate(adventureStepPath(week!.week, day.step, childId));

  return (
    <AppNavShell tone="warm" items={dashboardNavItems(state.user, navigate, pathname)}>
      <View style={[styles.content, compact && styles.contentCompact]} onLayout={onLayout}>
        {!week ? (
          load.status === 'ready' && selectedChild ? (
            <Text style={styles.footer}>이 주차 모험을 찾지 못했어요.</Text>
          ) : (
            <LoadingState />
          )
        ) : (
          <View style={[styles.row, stacked && styles.rowStacked]}>
            <DashCard style={[styles.bookCard, stacked && styles.bookCardStacked, compact && styles.cardCompact]}>
              <DashCover uri={story?.coverImageUrl} width="100%" height={compact ? 300 : 398} radius={16} label={story ? `${story.title} 표지 그림` : undefined} />
              <View style={styles.bookText}>
                <Text style={styles.bookTitle}>{story?.title ?? `${week.week}주차 그림책`}</Text>
                <Text style={styles.bookDate}>{weekRangeLabel(week.days.find((day) => day.step === 'READ')?.opensOn ?? week.reportOpensOn)}</Text>
              </View>
              <Pressable accessibilityRole="button" onPress={() => navigate(adventureStepPath(week.week, 'READ', childId))} style={({ pressed }) => [styles.secondaryWide, pressed && styles.pressed]}>
                <Text style={styles.secondaryText}>그림책 다시 읽기</Text>
              </Pressable>
            </DashCard>

            <View style={styles.main}>
              <Pressable accessibilityRole="link" onPress={() => navigate('/library')} style={styles.back}>
                <Image source={{ uri: `${ART}/icon-left.svg` }} style={styles.backIcon} />
                <Text style={styles.backText}>책장</Text>
              </Pressable>
              <View style={styles.heading}>
                <Text style={styles.eyebrow}>{`그림책 모험대 1기 · ${week.week}주차 ${adventureWeekName(week.week)}`}</Text>
                <Text accessibilityRole="header" style={[styles.title, compact && styles.titleCompact]}>
                  동글이와 함께하는 세 번의 모험
                </Text>
              </View>

              <DashCard style={[styles.list, compact && styles.listCompact]}>
                {week.days.map((day) => (
                  <DayRow key={day.step} day={day} compact={compact} onPress={() => goStep(day)} />
                ))}
              </DashCard>

              <View style={[styles.cards, compact && styles.cardsStacked]}>
                <InfoCard
                  compact={compact}
                  title={`${week.week}주차 보호자 리포트`}
                  body={reportOpenLine(week.reportOpensOn, new Date())}
                  action="리포트로 가기"
                  onPress={() => navigate(adventureReportPath(week.week, childId))}
                />
                <InfoCard compact={compact} title="그림책 모험록" body="금요일 작품을 만들면 두 쪽으로 담겨요." action="내 작품으로 가기" onPress={() => navigate('/library?view=works')} />
              </View>

              <Text style={styles.footer}>열린 모험은 이용 기간 안에 언제든 다시 하거나 이어서 할 수 있어요.</Text>
            </View>
          </View>
        )}
      </View>
    </AppNavShell>
  );
}

function DayRow({ day, compact, onPress }: { day: AdventureDay; compact: boolean; onPress: () => void }) {
  const locked = day.state === 'locked';
  const today = day.state === 'today';
  const done = day.state === 'done';
  return (
    <View style={[styles.day, today && styles.dayToday, locked && styles.dayLocked, compact && styles.dayCompact]}>
      <View style={[styles.dayArt, locked && styles.dayArtLocked, compact && styles.dayArtCompact]}>
        <Image source={{ uri: DAY_ART[day.step] }} style={[styles.fill, locked && styles.dayArtDim]} resizeMode="cover" accessibilityElementsHidden importantForAccessibility="no" />
        {locked ? <Image source={{ uri: `${ART}/icon-lock-mid.svg` }} style={styles.lock} /> : null}
      </View>
      <View style={styles.dayText}>
        <View style={styles.dayHead}>
          <Text style={[styles.weekday, today && styles.weekdayToday]}>{day.weekday}</Text>
          {done ? (
            <View style={styles.doneChip}>
              <Text style={styles.doneChipText}>완료</Text>
            </View>
          ) : null}
        </View>
        <Text style={[styles.dayTitle, locked && styles.dayTitleLocked]}>{day.title}</Text>
        <Text style={styles.dayDesc}>{DAY_DESCRIPTION[day.step]}</Text>
      </View>
      <View style={styles.dayAction}>
        {locked ? (
          <Text style={styles.lockedText}>{dayActionLabel(day)}</Text>
        ) : today ? (
          <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.primary, pressed && styles.pressed]}>
            <Text style={styles.primaryText}>{dayActionLabel(day)}</Text>
            <Icon name="next" size={20} color={C.neutral50} strokeWidth={2.4} />
          </Pressable>
        ) : (
          <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}>
            <Text style={styles.secondaryText}>{dayActionLabel(day)}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

function InfoCard({ title, body, action, compact, onPress }: { title: string; body: string; action: string; compact: boolean; onPress: () => void }) {
  return (
    <DashCard style={[styles.info, compact && styles.infoCompact]}>
      <View style={styles.infoText}>
        <Text style={styles.infoTitle}>{title}</Text>
        <Text style={styles.infoBody}>{body}</Text>
      </View>
      <Pressable accessibilityRole="link" onPress={onPress} style={({ pressed }) => [styles.textButton, pressed && styles.pressed]}>
        <Text style={styles.textButtonText}>{action}</Text>
      </Pressable>
    </DashCard>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    width: '100%',
    maxWidth: DASHBOARD_CONTENT_MAX,
    alignSelf: 'center',
    paddingHorizontal: DASHBOARD_CONTENT_PADDING,
    paddingTop: 48,
    paddingBottom: 64,
  },
  contentCompact: { paddingTop: 24 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 40 },
  rowStacked: { flexDirection: 'column-reverse', alignItems: 'stretch', gap: 24 },
  cardCompact: { paddingHorizontal: 20, paddingVertical: 20, borderRadius: 24 },

  // 왼쪽 그림책 카드 - 너비 360, 안쪽 20/20/28, 사이 20.
  bookCard: { width: 360, flexShrink: 0, paddingTop: 20, paddingHorizontal: 20, paddingBottom: 28, gap: 20, borderRadius: 32 },
  bookCardStacked: { width: '100%' },
  bookText: { gap: 4 },
  bookTitle: { fontSize: 22, lineHeight: 32, fontWeight: '700', color: C.neutral900 },
  bookDate: { ...BODY_S, color: C.neutral600 },
  secondaryWide: {
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
    borderWidth: 2,
    borderColor: C.purple200,
    backgroundColor: C.white,
  },

  main: { flex: 1, minWidth: 0, gap: 24 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  backIcon: { width: 20, height: 20 },
  backText: { ...dashText.bodyS, color: C.neutral700 },
  heading: { gap: 8, paddingBottom: 8 },
  eyebrow: { ...dashText.bodyS, color: C.purple600 },
  title: { fontSize: 32, lineHeight: 42, fontWeight: '800', color: C.neutral900 },
  titleCompact: { fontSize: 26, lineHeight: 34 },

  // 요일 목록 - 흰 카드 안쪽 24, 줄 사이 12.
  list: { paddingHorizontal: 24, paddingVertical: 24, gap: 12, borderRadius: 32 },
  listCompact: { paddingHorizontal: 12, paddingVertical: 12, borderRadius: 24 },
  day: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 24,
    paddingLeft: 16,
    paddingRight: 28,
    paddingVertical: 16,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: C.neutral200,
    backgroundColor: C.white,
  },
  dayToday: { borderWidth: 3, borderColor: C.purple500 },
  dayLocked: { borderColor: C.neutral50, backgroundColor: C.neutral50 },
  dayCompact: { flexDirection: 'column', alignItems: 'stretch', gap: 14, paddingHorizontal: 16, paddingVertical: 16 },
  dayArt: { width: 240, height: 136, borderRadius: 16, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  dayArtCompact: { width: '100%', height: 160 },
  dayArtLocked: { backgroundColor: C.neutral100 },
  dayArtDim: { opacity: 0.55 },
  fill: { ...StyleSheet.absoluteFill },
  lock: { width: 32, height: 38 },
  dayText: { flex: 1, minWidth: 0, gap: 4 },
  dayHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  weekday: { ...dashText.bodyS, color: C.neutral600 },
  weekdayToday: { color: C.purple600 },
  doneChip: { height: 28, paddingHorizontal: 14, borderRadius: 999, backgroundColor: C.green50, justifyContent: 'center' },
  doneChipText: { fontSize: 14, lineHeight: 21.4, fontWeight: '700', color: C.green600 },
  dayTitle: { fontSize: 24, lineHeight: 34, fontWeight: '700', color: C.neutral900 },
  dayTitleLocked: { color: C.neutral700 },
  dayDesc: { ...BODY_S, color: C.neutral600 },
  dayAction: { flexShrink: 0, alignItems: 'flex-start' },
  lockedText: { ...dashText.bodyS, color: C.neutral600 },
  primary: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 56, paddingHorizontal: 28, borderRadius: 999, backgroundColor: C.purple500 },
  primaryText: { ...dashText.bodyS, color: C.neutral50 },
  secondary: {
    height: 56,
    paddingHorizontal: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
    borderWidth: 2,
    borderColor: C.purple200,
    backgroundColor: C.white,
  },
  secondaryText: { ...dashText.bodyS, color: C.purple600 },
  pressed: { opacity: 0.85 },

  // 아래 카드 둘 - 나란히, 사이 24.
  cards: { flexDirection: 'row', gap: 24 },
  cardsStacked: { flexDirection: 'column' },
  info: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 28, paddingLeft: 32, paddingRight: 24, borderRadius: 32 },
  infoCompact: { flex: 0, flexDirection: 'column', alignItems: 'flex-start', paddingVertical: 24, paddingLeft: 24, paddingRight: 24, borderRadius: 24 },
  infoText: { flex: 1, minWidth: 0, gap: 4 },
  infoTitle: { fontSize: 20, lineHeight: 30, fontWeight: '700', color: C.neutral900 },
  infoBody: { ...BODY_S, color: C.neutral600 },
  textButton: { paddingHorizontal: 16, paddingVertical: 8, marginLeft: -16 },
  textButtonText: { ...dashText.bodyS, color: C.neutral600 },
  footer: { ...BODY_S, color: C.neutral600 },
});
