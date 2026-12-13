import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { useNavigate, useLocation } from 'react-router-dom';

import { AppNavShell, ErrorState, Icon, LoadingState, type IconName } from '@/shared/ui';
import { dashboardNavItems, homePathFor, libraryPathFor, listClassMemberships, useAuth } from '@/entities/auth';
import { useChildren } from '@/entities/child';
import { ChildSelector } from '@/features/child-selector';
import { storyPlayPath } from '@/features/story-library';
import { fetchStoryReportCopy, listStories, type StoryReportCopy } from '@/entities/story';
import { listStoryActivities, type StoryActivityRecord } from '@/entities/story-activity';
import { messageForError } from '@/shared/api';
import { formatMonthDay, reportPalette as RP, reportType as RT, webOnly } from '@/widgets/session-report';
import { buildComprehensiveReport, buildRecentApproachTrend, type ComprehensiveReport, type RecentApproachTrend, type ReportCopyByStoryId } from '@/entities/report';
import {
  completedOnly,
  listRecentStoryCompletions,
  listStoryCompletions,
  type StoryCompletionDetail,
  type StoryCompletionSummary,
} from '@/entities/story-completion';
import { listParentTutorReports, type TutorReportSummary } from '@/entities/tutor';
import { countWord, groupByStory, readingSummary } from '../model/report-home';
import { newestFirst, showComprehensiveTab } from '../model/report-order';
import { HomeCard, OutlineButton, ReportLargeContext, useReportLarge } from './report-home-parts';
import {
  ByStoryView,
  CalendarView,
  ClassView,
  ComprehensiveSection,
  EmptyBlock,
  groupTutorReports,
  type StoryLookup,
} from './report-home-views';

/** 종합 리포트에 넘길 최근 회차 수 - listRecentStoryCompletions()가 outcomes를 함께 실어 오는 유일한 경로. */
const COMPREHENSIVE_LIMIT = 20;
/** 트렌드 카드가 내려다보는 최근 회차 수 - 1~2회로는 "반복"이라 부르기 애매해 최소 2회 겹쳐야 표시한다. */
const RECENT_TREND_LIMIT = 5;
/** 이보다 넓으면 사이드바를 본문 왼쪽에 둔다. */
const SIDEBAR_BREAKPOINT = 1080;
const SIDEBAR_WIDTH = 300;
const SIDEBAR_GAP = 34;
/** 본문 폭이 이만큼 넓으면(1920 화면) 시안 크기를 쓴다 - 옆 메뉴 360, 사이 40, 글자 17~32. */
const LARGE_MIN_WIDTH = 1400;
const SIDEBAR_WIDTH_LARGE = 360;
const SIDEBAR_GAP_LARGE = 40;
/** 옆 메뉴가 화면 위에서 떨어지는 거리. 스크롤해도 이 자리에 붙어 있다. */
const SIDEBAR_STICKY_TOP = 24;
const DAY = 24 * 60 * 60 * 1000;

/**
 * 종합/트렌드 카드의 "생각 전략"은 이야기마다 전략 표(reportCopy.strategyByFamily)가 달라서, 최근
 * 기록에 나온 이야기들의 reportCopy를 모아 둔다. 하나가 실패해도 그 이야기만 라우트 기준 전략으로
 * 추정되게 두고(report-labels 참고) 화면 전체는 막지 않는다.
 */
async function loadReportCopies(storyIds: readonly string[]): Promise<ReportCopyByStoryId> {
  const unique = [...new Set(storyIds)];
  const copies = await Promise.all(
    unique.map((storyId) => fetchStoryReportCopy(storyId).catch(() => null as StoryReportCopy | null)),
  );
  return Object.fromEntries(unique.map((storyId, index) => [storyId, copies[index]]));
}

/** 우리 아이 리포트(집에서 읽은 기록) 안의 보기 - 독서 기록(달력 + 지난 리포트) / 작품별 / 종합. */
type Tab = 'records' | 'by-story' | 'comprehensive';
/** 리포트 탭의 큰 구분 - 우리 아이 개별 리포트와 반·수업 리포트를 섞지 않는다. */
type Section = 'child' | 'class';

type LoadState =
  | { status: 'loading' }
  | {
      status: 'ready';
      completions: StoryCompletionSummary[];
      titleByStoryId: Record<string, string>;
      coverByStoryId: Record<string, string>;
      recentDetailed: StoryCompletionDetail[];
      recentTrend: RecentApproachTrend | null;
      comprehensive: ComprehensiveReport;
      comprehensiveSessionCount: number;
      tutorReports: TutorReportSummary[];
      /** 반에 연결된 아이가 있는지 - 아직 반 리포트가 없어도 반·수업 리포트 구분을 보여 준다. */
      hasClassMembership: boolean;
    }
  | { status: 'error'; message: string };

/**
 * IA "[3] 리포트" 화면(시안 PAR-10A~E). 왼쪽 사이드바(아이 고르기 · 보기 목록 · 요약)와 오른쪽 본문으로 나눈다.
 *  - 독서 기록(기본, 10A): 독서 달력과 고른 날 카드, 지난 리포트 목록(최신순). 리포트 본문은 상세 화면에서 연다.
 *  - 작품별(10B): 이야기마다 회차별 리포트와 그 이야기의 독후 활동 결과물.
 *  - 종합(10C): buildComprehensiveReport()의 네 축을 시안 순서(한눈에 · 관심 · 생각 · 작품)로. 두 편 이상일 때만 채운다.
 *  - 반·수업 리포트(10D): 반별 · 선생님별 묶음. 가정에서 읽은 기록과 섞지 않는다.
 *  - 기록이 없으면(10E) 서재로 안내한다.
 *
 * <p>아이 선택은 보호자 홈과 같은 전역 선택(ChildrenProvider)을 쓴다 - 여기서 고른 아이가 홈에도
 * 이어진다. "전체 아이"(아이 지정 안 된 이전 기록 포함)만 이 화면 전용 보기다.
 */
export function ReportHistoryPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { state } = useAuth();
  const { load: childrenLoad, children, selectedChild } = useChildren();
  const [load, setLoad] = useState<LoadState>({ status: 'loading' });
  const [tab, setTab] = useState<Tab>('records');
  // 고르기 전에는(null) 집에서 읽은 기록이 없고 수업·체험 리포트만 있으면 그쪽을 먼저 연다 - 빈 탭부터 보이지 않게.
  const [sectionChoice, setSection] = useState<Section | null>(null);
  // "전체 아이" 보기 - 끄면 전역 선택 아이 기준. 아이가 없으면(selectedChild null) 자연히 전체.
  const [showAllChildren, setShowAllChildren] = useState(false);
  const childFilterId = showAllChildren ? null : selectedChild?.id ?? null;
  const [reloadKey, setReloadKey] = useState(0);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const refresh = () => setReloadKey(value => value + 1);
    window.addEventListener('qstory:trial-claimed', refresh);
    return () => window.removeEventListener('qstory:trial-claimed', refresh);
  }, []);

  const canView = state.status === 'authenticated' && state.user.role === 'PARENT';

  useEffect(() => {
    if (state.status === 'loading') return;
    if (!canView) {
      navigate('/', { replace: true });
    }
  }, [state.status, canView, navigate]);

  const token = state.status === 'authenticated' ? state.token : null;

  // 아이 목록이 오기 전엔 선택 아이를 몰라 "전체"로 한 번 불렀다가 다시 부르게 된다 - 기다린다.
  const childrenLoading = childrenLoad.status === 'loading';

  useEffect(() => {
    if (!token || childrenLoading) return;
    let cancelled = false;
    const filters = childFilterId ? { childId: childFilterId } : undefined;
    Promise.all([
      listStoryCompletions(token, filters),
      listStories(),
      // 종합/트렌드 카드는 부가 기능이므로, 이 두 호출이 실패해도(예: 구버전 백엔드) 목록 자체는
      // 계속 동작해야 한다 - 실패를 빈 배열로 흡수해 각각 조용히 null/empty가 되게 한다.
      listRecentStoryCompletions(token, COMPREHENSIVE_LIMIT, filters).then(completedOnly).catch(
        () => [] as StoryCompletionDetail[],
      ),
      // 선생님 수업 리포트는 개별 연결의 부가 데이터다. 구버전 서버에 아직 없거나 일시적으로
      // 실패해도 가정 리포트 전체가 막히지 않도록 빈 목록으로 다룬다.
      listParentTutorReports(token).catch(() => [] as TutorReportSummary[]),
      listClassMemberships(token).then((items) => items.length > 0).catch(() => false),
    ])
      .then(async ([completions, stories, recentDetailed, tutorReports, hasClassMembership]) => {
        const reportCopyByStoryId = await loadReportCopies(recentDetailed.map((detail) => detail.storyId));
        if (cancelled) return;
        setLoad({
          status: 'ready',
          completions,
          titleByStoryId: Object.fromEntries(stories.map((story) => [story.storyId, story.title])),
          coverByStoryId: Object.fromEntries(stories.filter((story) => story.coverImageUrl).map((story) => [story.storyId, story.coverImageUrl as string])),
          recentDetailed,
          recentTrend:
            recentDetailed.length >= 2
              ? buildRecentApproachTrend(recentDetailed.slice(0, RECENT_TREND_LIMIT), reportCopyByStoryId)
              : null,
          comprehensive: buildComprehensiveReport(recentDetailed, reportCopyByStoryId),
          comprehensiveSessionCount: recentDetailed.length,
          tutorReports,
          hasClassMembership,
        });
      })
      .catch((failure: unknown) => {
        if (cancelled) return;
        setLoad({
          status: 'error',
          message: messageForError(failure, '리포트 기록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'),
        });
      });
    return () => {
      cancelled = true;
    };
  }, [token, childrenLoading, childFilterId, reloadKey]);

  // 독후 활동 결과물(작품별 · 종합 04 · 상태 칩). 부가 정보라 실패하면 빈 목록으로 두고 기록 목록은 그대로 보여 준다.
  const activityChildIds = useMemo(
    () => (childFilterId ? [childFilterId] : children.map((child) => child.id)),
    [childFilterId, children],
  );
  const activityKey = `${token ?? ''}:${activityChildIds.join(',')}:${reloadKey}`;
  // 아이를 바꾸면 이전 아이 결과물이 잠깐 섞이지 않게, 불러온 기준(key)이 같을 때만 쓴다.
  const [activityLoad, setActivityLoad] = useState<{ key: string; items: StoryActivityRecord[] }>({ key: '', items: [] });
  useEffect(() => {
    if (!token || activityChildIds.length === 0) return undefined;
    let cancelled = false;
    Promise.all(activityChildIds.map((childId) => listStoryActivities(token, childId).catch(() => [] as StoryActivityRecord[])))
      .then((groups) => {
        if (!cancelled) setActivityLoad({ key: activityKey, items: groups.flat() });
      });
    return () => {
      cancelled = true;
    };
  }, [token, activityChildIds, activityKey]);
  const activities = activityLoad.key === activityKey ? activityLoad.items : [];

  if (!canView) return null;
  // 반에 연결된 아이가 있거나 수업 리포트가 하나라도 있으면 "반·수업 리포트"를 따로 보여 준다.
  const showClassSection = load.status === 'ready' && (load.hasClassMembership || load.tutorReports.length > 0);
  const section: Section =
    sectionChoice ??
    (showClassSection && load.status === 'ready' && load.completions.length === 0 && load.tutorReports.length > 0 ? 'class' : 'child');
  const hasComprehensive = load.status === 'ready' && showComprehensiveTab(load.comprehensiveSessionCount);
  const sideBySide = width >= SIDEBAR_BREAKPOINT;
  const large = sideBySide && width >= LARGE_MIN_WIDTH;
  const mainWidth = sideBySide ? width - (large ? SIDEBAR_WIDTH_LARGE + SIDEBAR_GAP_LARGE : SIDEBAR_WIDTH + SIDEBAR_GAP) : width;
  const wideMain = mainWidth >= 860;
  const childName = showAllChildren ? null : selectedChild?.name ?? null;
  const goLibrary = () => navigate(state.status === 'authenticated' ? libraryPathFor(state.user) : '/');
  const openReport = (id: string) => navigate(`/reports/${id}`);

  const ready = load.status === 'ready' ? load : null;
  const stories: StoryLookup = {
    title: (storyId) => ready?.titleByStoryId[storyId] ?? storyId,
    cover: (storyId) => ready?.coverByStoryId[storyId] ?? null,
  };
  const records = ready ? ready.completions : [];
  const summary = readingSummary(records, activities);
  const storyCount = groupByStory(records).length;
  const recentRecords = newestFirst(records).slice(0, COMPREHENSIVE_LIMIT);
  const recentStart = recentRecords.length > 0 ? Date.parse(recentRecords[recentRecords.length - 1].completedAt) - DAY : 0;
  const recentActivities = activities.filter((activity) => Date.parse(activity.createdAt) >= recentStart);
  const classGroups = ready ? groupTutorReports(ready.tutorReports) : [];
  const comprehensiveHeader = section === 'child' && tab === 'comprehensive' && hasComprehensive;

  const sidebar = (
    <View style={[styles.sidebar, sideBySide && styles.sidebarWide, large && styles.sidebarLarge, webOnly(sideBySide ? stickySidebar : {})]}>
      {children.length > 0 ? (
        <HomeCard style={[styles.sideCard, large && styles.sideCardLarge]}>
          <ChildSelector
            size={large ? 'web' : 'md'}
            greeting="누구의 리포트를 볼까요?"
            allOption={{ label: '전체 아이', selected: showAllChildren, onPress: () => setShowAllChildren(true) }}
            onSelect={() => setShowAllChildren(false)}
          />
          {section === 'child' && childFilterId ? (
            <Text style={styles.filterNote}>
              선택된 아이로 진행한 기록만 표시 중이에요. 아이 프로필이 지정되지 않은 이전 기록은 &lsquo;전체 아이&rsquo;에서 볼 수 있어요.
            </Text>
          ) : null}
        </HomeCard>
      ) : null}

      {ready ? (
        <HomeCard style={[styles.navCard, large && styles.navCardLarge]}>
          <View accessibilityRole="tablist" style={styles.nav}>
            {section === 'child' ? (
              <>
                <NavItem icon="calendarDays" label="독서 기록" count={`${summary.readCount}회`} active={tab === 'records'} onPress={() => setTab('records')} />
                <NavItem icon="book" label="작품별" count={`${storyCount}편`} active={tab === 'by-story'} onPress={() => setTab('by-story')} />
                <NavItem
                  icon="sparkles"
                  label="종합 리포트"
                  count={ready.comprehensiveSessionCount > 0 ? `최근 ${ready.comprehensiveSessionCount}회` : '0회'}
                  active={tab === 'comprehensive'}
                  onPress={() => setTab('comprehensive')}
                />
              </>
            ) : classGroups.length > 0 ? (
              classGroups.map((group, index) => (
                <NavItem
                  key={group.key}
                  icon="users"
                  label={group.title}
                  count={`${group.reports.length}개 수업`}
                  active={false}
                  onPress={() => {
                    if (typeof document !== 'undefined') document.getElementById(`class-group-${index}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                />
              ))
            ) : (
              <Text style={styles.filterNote}>아직 연결된 반 수업 기록이 없어요.</Text>
            )}
          </View>
        </HomeCard>
      ) : null}

      {ready && section === 'child' && summary.readCount > 0 ? (
        <View style={[styles.summary, large && styles.summaryLarge]}>
          <Text style={[styles.summaryTitle, large && styles.summaryTitleLarge]}>{childName ? `${childName}의 독서 기록` : '우리 아이 독서 기록'}</Text>
          <Text style={[styles.summaryBody, large && styles.summaryBodyLarge]}>
            {`${formatMonthDay(summary.firstAt)}부터 ${countWord(summary.readCount)}의 이야기를 함께 읽었어요.`}
          </Text>
          <View style={styles.summaryStats}>
            <SummaryStat value={`${summary.readCount}회`} label="독서" color={RP.purple500} />
            <SummaryStat value={`${summary.completedCount}회`} label="본편 완료" color={RP.sky600} />
            <SummaryStat value={`${summary.resultCount}개`} label="결과물" color={RP.green600} />
          </View>
        </View>
      ) : null}

      {ready && section === 'class' ? (
        <View style={[styles.summary, large && styles.summaryLarge]}>
          <Text style={[styles.summaryTitle, large && styles.summaryTitleLarge]}>다른 반도 연결할 수 있어요</Text>
          <Text style={[styles.summaryBody, large && styles.summaryBodyLarge]}>선생님께 받은 반 코드를 입력하면 그 반의 수업 리포트가 여기에 모여요.</Text>
          <OutlineButton label="반 코드로 연결하기" icon="plus" onPress={() => navigate('/mypage/classes')} />
        </View>
      ) : null}
    </View>
  );

  const header = (
    <HomeCard style={[styles.header, large && styles.headerLarge]}>
      <View style={[styles.headerRow, large && styles.headerRowLarge, !wideMain && styles.headerStack]}>
        <View style={styles.headerText}>
          {comprehensiveHeader && summary.firstAt ? (
            <View style={[styles.headerChip, large && styles.headerChipLarge]}>
              <Text style={[styles.headerChipText, large && styles.headerChipTextLarge]}>
                {`최근 ${recentRecords.length}회 · ${formatMonthDay(recentRecords[recentRecords.length - 1]?.completedAt)} - ${formatMonthDay(recentRecords[0]?.completedAt)}`}
              </Text>
            </View>
          ) : null}
          <Text style={[styles.title, large && styles.titleLarge]} accessibilityRole="header">{comprehensiveHeader ? '종합 리포트' : '리포트'}</Text>
          <Text style={[styles.subtitle, large && styles.subtitleLarge]}>
            {section === 'class'
              ? '선생님과 함께 읽은 수업 기록이에요. 연결된 반별로 모아 보여 드려요.'
              : comprehensiveHeader
                ? `최근 ${recentRecords.length}회의 독서 기록을 모아, 여러 번 나타난 관심과 새롭게 보인 생각을 정리했어요.`
                : tab === 'by-story'
                  ? '집에서 우리 아이와 읽은 기록이에요. 작품별로 회차 리포트와 결과물을 모아 볼 수 있어요.'
                  : '집에서 우리 아이와 읽은 기록이에요. 날짜나 목록에서 리포트를 눌러 열어 보세요.'}
          </Text>
        </View>
        {showClassSection ? (
          <View style={[styles.segment, large && styles.segmentLarge]} accessibilityRole="tablist">
            <SegmentButton icon="home" label="우리 아이 리포트" active={section === 'child'} onPress={() => setSection('child')} />
            <SegmentButton icon="users" label="반·수업 리포트" active={section === 'class'} onPress={() => setSection('class')} />
          </View>
        ) : null}
      </View>
    </HomeCard>
  );

  let body: ReactNode = null;
  if (load.status === 'loading') body = <LoadingState label="리포트를 불러오는 중이에요…" />;
  else if (load.status === 'error') body = <ErrorState message={load.message} onRetry={() => setReloadKey((n) => n + 1)} />;
  else if (section === 'class') body = <ClassView groups={classGroups} stories={stories} wide={wideMain} onOpen={openReport} />;
  else if (records.length === 0) {
    body = (
      <HomeCard>
        <EmptyBlock
          title={childName ? `아직 ${childName}의 독서 기록이 없어요` : '아직 독서 기록이 없어요'}
          body="첫 이야기를 읽으면 날짜별 리포트와 활동 결과물이 여기에 차곡차곡 쌓여요."
          cta={{ label: '서재에서 첫 동화 고르기', onPress: goLibrary }}
        />
      </HomeCard>
    );
  } else if (tab === 'by-story') {
    body = (
      <ByStoryView
        records={records}
        activities={activities}
        stories={stories}
        wide={wideMain}
        onOpen={openReport}
        onReread={(storyId) => navigate(storyPlayPath(storyId, { childId: childFilterId, from: 'report' }))}
      />
    );
  } else if (tab === 'comprehensive') {
    body = hasComprehensive ? (
      <ComprehensiveSection
        report={load.comprehensive}
        recentTrend={load.recentTrend}
        records={recentRecords}
        activities={recentActivities}
        stories={stories}
        wide={wideMain}
        onOpen={openReport}
        onShowWorks={() => setTab('by-story')}
      />
    ) : (
      <HomeCard>
        <EmptyBlock
          title="종합 리포트가 아직 없어요"
          body="종합 리포트에 담을 이야기가 아직 없어요. 이야기를 두세 편 마치면 요약이 채워져요."
          cta={{ label: '이야기 읽으러 가기', onPress: goLibrary }}
        />
      </HomeCard>
    );
  } else {
    body = (
      <CalendarView
        records={records}
        details={load.recentDetailed}
        activities={activities}
        stories={stories}
        wide={wideMain}
        onOpen={openReport}
      />
    );
  }

  return (
    <AppNavShell tone="warm" items={dashboardNavItems(state.user, navigate, pathname)} onBack={() => navigate(homePathFor(state.user))}>
      <ReportLargeContext.Provider value={large}>
      <View style={[styles.content, large && styles.contentLarge]} onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width - CONTENT_PADDING * 2)}>
        <View style={[styles.layout, sideBySide && styles.layoutWide, large && styles.layoutLarge]}>
          {sidebar}
          <View style={[styles.main, large && styles.mainLarge]}>
            {header}
            {body}
          </View>
        </View>
      </View>
      </ReportLargeContext.Provider>
    </AppNavShell>
  );
}

function NavItem({ icon, label, count, active, onPress }: { icon: IconName; label: string; count: string; active: boolean; onPress: () => void }) {
  const large = useReportLarge();
  return (
    <Pressable
      accessibilityRole="tab"
      aria-selected={active}
      onPress={onPress}
      style={({ pressed }) => [styles.navItem, large && styles.navItemLarge, active && styles.navItemActive, pressed && styles.pressed]}
    >
      <Icon name={icon} size={large ? 22 : 17} color={active ? (large ? RP.purple600 : RP.purple500) : RP.neutral700} />
      <Text style={[styles.navLabel, large && styles.navLabelLarge, active && (large ? styles.navLabelActiveLarge : styles.navActiveText)]} numberOfLines={1}>{label}</Text>
      <Text style={[styles.navCount, large && styles.navCountLarge, active && styles.navActiveText]}>{count}</Text>
    </Pressable>
  );
}

function SegmentButton({ icon, label, active, onPress }: { icon: IconName; label: string; active: boolean; onPress: () => void }) {
  const large = useReportLarge();
  return (
    <Pressable
      accessibilityRole="tab"
      aria-selected={active}
      onPress={onPress}
      style={({ pressed }) => [styles.segmentItem, large && styles.segmentItemLarge, active && styles.segmentActive, pressed && styles.pressed]}
    >
      <Icon name={icon} size={large ? 20 : 16} color={active ? RP.white : RP.neutral700} />
      <Text style={[styles.segmentLabel, large && styles.segmentLabelLarge, active && styles.segmentLabelActive]}>{label}</Text>
    </Pressable>
  );
}

function SummaryStat({ value, label, color }: { value: string; label: string; color: string }) {
  const large = useReportLarge();
  return (
    <View style={[styles.summaryStat, large && styles.summaryStatLarge]}>
      <Text style={[styles.summaryValue, large && styles.summaryValueLarge, { color }]}>{value}</Text>
      <Text style={[styles.summaryLabel, large && styles.summaryLabelLarge]}>{label}</Text>
    </View>
  );
}

const CONTENT_PADDING = 24;

/**
 * 넓은 화면 옆 메뉴는 화면에 붙어 있다(position sticky). 본문을 내려도 아이 선택·메뉴·요약이 그 자리에 남는다.
 * 창이 아주 낮아 메뉴가 화면보다 길 때만 메뉴 안에서 내려 볼 수 있게 높이를 화면에 맞춘다.
 */
const stickySidebar = {
  position: 'sticky',
  top: SIDEBAR_STICKY_TOP,
  maxHeight: `calc(100vh - ${SIDEBAR_STICKY_TOP * 2}px)`,
  overflowY: 'auto',
} as const;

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
  layout: { gap: 20 },
  layoutWide: { flexDirection: 'row', alignItems: 'flex-start', gap: SIDEBAR_GAP },
  sidebar: { gap: 18 },
  sidebarWide: { width: SIDEBAR_WIDTH },

  // 넓은 화면(시안 PAR-10A 1920 프레임) 값.
  contentLarge: { paddingTop: 48 },
  layoutLarge: { gap: SIDEBAR_GAP_LARGE },
  sidebarLarge: { width: SIDEBAR_WIDTH_LARGE, gap: 20 },
  // HomeCard 넓은 값(위 40 좌우 44)이 방향별 padding이라, 덮을 때도 방향별로 쓴다.
  sideCardLarge: { paddingTop: 24, paddingHorizontal: 24, paddingBottom: 24, gap: 20 },
  navCardLarge: { paddingTop: 16, paddingHorizontal: 16, paddingBottom: 16, gap: 4 },
  mainLarge: { gap: 24 },
  navItemLarge: { gap: 14, padding: 16, borderRadius: 16 },
  navLabelLarge: { ...RT.bodyS, color: RP.neutral700 },
  navLabelActiveLarge: { color: RP.purple600 },
  navCountLarge: { fontSize: 15, lineHeight: 24, fontWeight: '700' },
  summaryLarge: { borderRadius: 32, paddingTop: 28, paddingHorizontal: 24, paddingBottom: 24, gap: 16 },
  summaryTitleLarge: { ...RT.bodyM },
  summaryBodyLarge: { ...RT.bodySRegular },
  summaryStatLarge: { borderRadius: 20, paddingHorizontal: 8, gap: 2 },
  summaryValueLarge: { fontSize: 24, lineHeight: 34, fontWeight: '700' },
  summaryLabelLarge: { fontSize: 15, lineHeight: 24, fontWeight: '700' },
  headerLarge: { paddingTop: 44, paddingHorizontal: 44, paddingBottom: 40 },
  headerRowLarge: { alignItems: 'flex-end' },
  titleLarge: { ...RT.h3, fontWeight: '700' },
  subtitleLarge: { ...RT.bodySRegular },
  segmentLarge: { padding: 6 },
  segmentItemLarge: { minHeight: 50, paddingVertical: 12, paddingLeft: 20, paddingRight: 24 },
  segmentLabelLarge: { fontSize: 17, lineHeight: 26, fontWeight: '700' },
  sideCard: { padding: 20, gap: 10 },
  navCard: { padding: 12, gap: 0 },
  nav: { gap: 4 },
  navItem: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, borderRadius: 14, paddingHorizontal: 14 },
  navItemActive: { backgroundColor: RP.purple50 },
  navLabel: { ...RT.bodySRegular, fontSize: 15, color: RP.neutral800, flex: 1, minWidth: 0 },
  navCount: { ...RT.caption, fontSize: 13, fontWeight: '400', color: RP.neutral500 },
  navActiveText: { color: RP.purple500 },
  filterNote: { ...RT.caption, fontSize: 13, lineHeight: 19, fontWeight: '400', color: RP.neutral500 },
  summary: { backgroundColor: RP.purple50, borderRadius: 28, padding: 20, gap: 12 },
  summaryTitle: { ...RT.bodyS, fontWeight: '400', color: RP.neutral900 },
  summaryBody: { ...RT.caption, fontSize: 14, lineHeight: 22, fontWeight: '400', color: RP.neutral700 },
  summaryStats: { flexDirection: 'row', gap: 8 },
  summaryStat: { flex: 1, backgroundColor: RP.white, borderRadius: 16, paddingVertical: 14, alignItems: 'center', gap: 4 },
  summaryValue: { ...RT.bodyM, fontWeight: '400' },
  summaryLabel: { ...RT.caption, fontSize: 12, fontWeight: '400', color: RP.neutral500 },
  main: { flex: 1, minWidth: 0, gap: 20 },
  header: { paddingVertical: 32 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 24 },
  headerStack: { flexDirection: 'column', alignItems: 'flex-start' },
  headerText: { flex: 1, minWidth: 0, gap: 8, alignItems: 'flex-start' },
  headerChip: { backgroundColor: RP.purple500, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  headerChipText: { ...RT.caption, fontSize: 13, fontWeight: '400', color: RP.white },
  headerChipLarge: { paddingHorizontal: 16, paddingVertical: 4 },
  headerChipTextLarge: { fontSize: 17, lineHeight: 26 },
  title: { ...RT.h4, fontWeight: '400', color: RP.neutral900 },
  subtitle: { ...RT.caption, fontSize: 15, lineHeight: 22, fontWeight: '400', color: RP.neutral700 },
  segment: { flexDirection: 'row', backgroundColor: RP.neutral100, borderRadius: 999, padding: 5, gap: 4 },
  segmentItem: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, borderRadius: 999, paddingHorizontal: 18 },
  segmentActive: { backgroundColor: RP.purple500 },
  segmentLabel: { ...RT.caption, fontSize: 15, fontWeight: '400', color: RP.neutral700 },
  segmentLabelActive: { color: RP.white, fontWeight: '700' },
  pressed: { opacity: 0.85 },
});
