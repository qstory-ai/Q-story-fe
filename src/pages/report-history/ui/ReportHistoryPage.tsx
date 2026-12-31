import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import { useNavigate, useLocation } from 'react-router-dom';

import { APP_NAV_WIDE_BREAKPOINT, AppNavShell, ErrorState, Icon, LoadingState, type IconName } from '@/shared/ui';
import { dashboardNavItems, homePathFor, libraryPathFor, listClassMemberships, useAuth } from '@/entities/auth';
import { useChildren } from '@/entities/child';
import { ChildSelector } from '@/features/child-selector';
import { forgetPinUnlock } from '@/features/parent-pin';
import { storyPlayPath } from '@/features/story-library';
import { fetchStoryReportCopy, listStories, type StoryReportCopy } from '@/entities/story';
import { listStoryActivities, type StoryActivityRecord } from '@/entities/story-activity';
import { messageForError } from '@/shared/api';
import { qaSandboxParam } from '@/shared/qa';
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
import { adventureBookPath, adventureReportPath, adventureStepPath, useMyWinterPass, winterPassRecord } from '@/entities/winter-order';
import { childNickname } from '@/shared/lib';
import { adventureStartedLine } from '../model/adventure-reports';
import { useAdventureReports } from '../model/use-adventure-reports';
import { countWord, readingSummary } from '../model/report-home';
import { newestFirst, showComprehensiveTab } from '../model/report-order';
import { AdventureRecordCard, AdventureReportList } from './adventure-report-list';
import { HomeCard, OutlineButton } from './report-home-parts';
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
const SIDEBAR_WIDTH = 360;
const SIDEBAR_GAP = 40;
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

/** 우리 아이 리포트 안의 보기 - 그림책 모험대(이용권이 있을 때 기본) / 독서 기록(달력 + 지난 리포트) / 작품별 / 종합. */
type Tab = 'adventure' | 'records' | 'by-story' | 'comprehensive';
const TABS: readonly Tab[] = ['adventure', 'records', 'by-story', 'comprehensive'];

const ADVENTURE_ART = '/guardian/winter/adventure';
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
  const { width: windowWidth } = useWindowDimensions();
  const { load: childrenLoad, children, selectedChild } = useChildren();
  const [load, setLoad] = useState<LoadState>({ status: 'loading' });
  // 유저 플로우 QA(?qaTab=adventure|by-story|comprehensive)는 그 탭부터 연다.
  // 고르기 전에는(null) 모험대 이용권이 있으면 그림책 모험대(RPT-19), 없으면 독서 기록부터.
  const [tabChoice, setTab] = useState<Tab | null>(() => {
    const qaTab = qaSandboxParam('qaTab');
    return TABS.find((item) => item === qaTab) ?? null;
  });
  const [adventureAttempt, setAdventureAttempt] = useState(0);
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
  const winterPass = useMyWinterPass(token);
  const adventureSchedule = winterPass?.schedule ?? null;
  const hasAdventure = Boolean(winterPass && adventureSchedule);
  const tab: Tab = tabChoice === 'adventure' && winterPass === null ? 'records' : tabChoice ?? (hasAdventure ? 'adventure' : 'records');
  // 모험대 탭은 아이 한 명의 기록만 보인다(RPT-19 시안에 "전체 아이"가 없다). 다른 탭에서 전체 아이를 골랐어도 선택 아이로 본다.
  const adventureChildId = tab === 'adventure' ? selectedChild?.id ?? null : null;
  const adventure = useAdventureReports(token, adventureChildId, adventureSchedule, adventureAttempt);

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
  const mainWidth = sideBySide ? width - SIDEBAR_WIDTH - SIDEBAR_GAP : width;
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
  const recentRecords = newestFirst(records).slice(0, COMPREHENSIVE_LIMIT);
  const recentStart = recentRecords.length > 0 ? Date.parse(recentRecords[recentRecords.length - 1].completedAt) - DAY : 0;
  const recentActivities = activities.filter((activity) => Date.parse(activity.createdAt) >= recentStart);
  const classGroups = ready ? groupTutorReports(ready.tutorReports) : [];
  const comprehensiveHeader = section === 'child' && tab === 'comprehensive' && hasComprehensive;
  const adventureNickname = childNickname(selectedChild?.name) || '우리 아이';
  const adventureView = section === 'child' && tab === 'adventure';

  const sidebar = (
    <View style={[styles.sidebar, sideBySide && styles.sidebarWide, webOnly(sideBySide ? { position: 'sticky', top: 24 } : {})]}>
      {children.length > 0 ? (
        <HomeCard style={styles.sideCard}>
          <ChildSelector
            greeting="누구의 리포트를 볼까요?"
            allOption={adventureView ? undefined : { label: '전체 아이', selected: showAllChildren, onPress: () => setShowAllChildren(true) }}
            onSelect={() => setShowAllChildren(false)}
            variant={adventureView ? 'dashboard' : 'default'}
          />
          {section === 'child' && childFilterId && !adventureView ? (
            <Text style={styles.filterNote}>
              선택된 아이로 진행한 기록만 표시 중이에요. 아이 프로필이 지정되지 않은 이전 기록은 &lsquo;전체 아이&rsquo;에서 볼 수 있어요.
            </Text>
          ) : null}
        </HomeCard>
      ) : null}

      {ready ? (
        <HomeCard style={styles.navCard}>
          <View accessibilityRole="tablist" style={styles.nav}>
            {section === 'child' ? (
              <>
                {hasAdventure ? (
                  <NavItem
                    icon="ticket"
                    activeImage={`${ADVENTURE_ART}/report-ticket.svg`}
                    label="그림책 모험대"
                    active={tab === 'adventure'}
                    onPress={() => setTab('adventure')}
                  />
                ) : null}
                <NavItem icon="calendarDays" label="독서 기록" active={tab === 'records'} onPress={() => setTab('records')} />
                <NavItem icon="grid" label="작품별" active={tab === 'by-story'} onPress={() => setTab('by-story')} />
                <NavItem
                  icon="sparkles"
                  label="종합 리포트"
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

      {section === 'child' && tab === 'adventure' && adventure.status === 'ready' && adventure.done.length > 0 ? (
        <AdventureRecordCard
          nickname={adventureNickname}
          startedLine={adventureStartedLine(adventure.done) ?? ''}
          record={winterPassRecord(adventure.done, adventureSchedule)}
        />
      ) : null}

      {ready && section === 'child' && tab !== 'adventure' && summary.readCount > 0 ? (
        <View style={styles.summary}>
          <Text style={styles.summaryTitle}>{childName ? `${childName}의 독서 기록` : '우리 아이 독서 기록'}</Text>
          <Text style={styles.summaryBody}>
            {`${formatMonthDay(summary.firstAt)}부터 ${countWord(summary.readCount)}의 이야기를 함께 읽었어요.`}
          </Text>
          <View style={styles.summaryStats}>
            <SummaryStat value={`${summary.readCount}회`} label="독서" color={RP.purple500} />
            <SummaryStat value={`${summary.completedCount}회`} label="다 읽음" color={RP.sky600} />
            <SummaryStat value={`${summary.resultCount}개`} label="결과물" color={RP.green600} />
          </View>
        </View>
      ) : null}

      {ready && section === 'class' ? (
        <View style={styles.summary}>
          <Text style={styles.summaryTitle}>다른 반도 연결할 수 있어요</Text>
          <Text style={styles.summaryBody}>선생님께 받은 반 코드를 입력하면 그 반의 수업 리포트가 여기에 모여요.</Text>
          <OutlineButton label="반 코드로 연결하기" icon="plus" onPress={() => navigate('/mypage/classes')} />
        </View>
      ) : null}
    </View>
  );

  const header = (
    <HomeCard style={styles.header}>
      <View style={[styles.headerRow, !wideMain && styles.headerStack]}>
        <View style={styles.headerText}>
          {comprehensiveHeader && summary.firstAt ? (
            <View style={styles.headerChip}>
              <Text style={styles.headerChipText}>
                {`최근 ${recentRecords.length}회 · ${formatMonthDay(recentRecords[recentRecords.length - 1]?.completedAt)} - ${formatMonthDay(recentRecords[0]?.completedAt)}`}
              </Text>
            </View>
          ) : null}
          <Text style={styles.title} accessibilityRole="header">{comprehensiveHeader ? '종합 리포트' : '리포트'}</Text>
          <Text style={styles.subtitle}>
            {section === 'class'
              ? '선생님과 함께 읽은 수업 기록이에요. 연결된 반별로 모아 보여 드려요.'
              : tab === 'adventure'
                ? winterPass?.summary.state === 'ended'
                  ? '새 활동은 끝났지만 리포트와 모험록은 다시 볼 수 있어요.'
                  : '그림책 모험대는 한 주의 세 번째 모험 다음 날 오전 9시에 리포트가 열려요.'
              : comprehensiveHeader
                ? `최근 ${recentRecords.length}회의 독서 기록을 모아, 여러 번 나타난 관심과 새롭게 보인 생각을 정리했어요.`
                : tab === 'by-story'
                  ? '집에서 우리 아이와 읽은 기록이에요. 작품별로 회차 리포트와 결과물을 모아 볼 수 있어요.'
                  : '집에서 우리 아이와 읽은 기록이에요. 날짜나 목록에서 리포트를 눌러 열어 보세요.'}
          </Text>
        </View>
        {showClassSection ? (
          <View style={styles.segment} accessibilityRole="tablist">
            <SegmentButton icon="home" label="우리 아이 리포트" active={section === 'child'} onPress={() => setSection('child')} />
            <SegmentButton icon="users" label="반·수업 리포트" active={section === 'class'} onPress={() => setSection('class')} />
          </View>
        ) : null}
      </View>
    </HomeCard>
  );

  let body: ReactNode = null;
  // 이용권을 확인하기 전에는 어느 탭을 먼저 열지 몰라 기다린다(독서 기록이 잠깐 보였다 바뀌지 않게).
  if (load.status === 'loading' || (tabChoice === null && winterPass === undefined)) body = <LoadingState label="리포트를 불러오는 중이에요…" />;
  else if (load.status === 'error') body = <ErrorState message={load.message} onRetry={() => setReloadKey((n) => n + 1)} />;
  else if (section === 'class') body = <ClassView groups={classGroups} stories={stories} wide={wideMain} onOpen={openReport} />;
  else if (tab === 'adventure') {
    const adventureChild = adventureChildId;
    body = !adventureChild ? (
      <HomeCard>
        <EmptyBlock
          title="모험 리포트는 아이마다 따로 열려요"
          body="왼쪽에서 아이를 고르면 그 아이의 그림책 모험대 리포트를 볼 수 있어요."
        />
      </HomeCard>
    ) : (
      <AdventureReportList
        load={adventure}
        nickname={adventureNickname}
        storyTitle={(storyId) => (storyId ? ready?.titleByStoryId[storyId] ?? null : null)}
        storyCover={(storyId) => (storyId ? ready?.coverByStoryId[storyId] ?? null : null)}
        wide={wideMain}
        actions={{
          openReport: (week) => navigate(adventureReportPath(week, adventureChild)),
          openStep: (week, step) => navigate(adventureStepPath(week, step, adventureChild)),
          // 모험록은 아이도 보는 서재 화면이라, 리포트로 돌아올 때 비밀번호를 다시 묻는다(시안 RPT-15·26 이동 메모).
          openBook: () => { forgetPinUnlock(); navigate(adventureBookPath(adventureChild)); },
          retry: () => setAdventureAttempt((n) => n + 1),
        }}
      />
    );
  }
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
        onActivity={(record) => navigate(afterReadingPath(record.storyId, record.childId ?? childFilterId))}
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
    <AppNavShell
      tone="warm"
      items={dashboardNavItems(state.user, navigate, pathname)}
      // 리포트 02~04 시안은 넓은 화면에 "뒤로" 줄이 없다. 상단 메뉴에 홈이 있어서 좁은 화면 상단바에만 둔다.
      onBack={windowWidth >= APP_NAV_WIDE_BREAKPOINT ? undefined : () => navigate(homePathFor(state.user))}
    >
      <View style={[styles.backdrop, adventureView && styles.backdropAdventure]}>
        <View
          style={[styles.content, adventureView && styles.contentAdventure]}
          onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width - CONTENT_PADDING * 2)}
        >
          <View style={[styles.layout, sideBySide && styles.layoutWide]}>
            {sidebar}
            <View style={styles.main}>
              {header}
              {body}
            </View>
          </View>
        </View>
      </View>
    </AppNavShell>
  );
}

/** 왼쪽 탭. 아이 기록 탭은 수를 빼고(아래 독서 기록 요약과 겹친다) 이름만 둔다. 반 수업 목록은 수업 수를 그대로 보인다. */
function NavItem({ icon, activeImage, label, count, active, onPress }: {
  icon: IconName;
  /** 고른 상태에서 쓰는 시안 그림(그림책 모험대 티켓). 없으면 아이콘 색만 바꾼다. */
  activeImage?: string;
  label: string;
  count?: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="tab"
      aria-selected={active}
      onPress={onPress}
      style={({ pressed }) => [styles.navItem, active && styles.navItemActive, pressed && styles.pressed]}
    >
      {active && activeImage ? (
        <Image source={{ uri: activeImage }} style={styles.navImage} accessibilityElementsHidden importantForAccessibility="no" />
      ) : (
        <Icon name={icon} size={22} color={active ? RP.purple600 : RP.neutral700} />
      )}
      <Text style={[styles.navLabel, active && styles.navActiveText]} numberOfLines={1}>{label}</Text>
      {count ? <Text style={[styles.navCount, active && styles.navActiveText]}>{count}</Text> : null}
    </Pressable>
  );
}

/** 리포트 작품별에서 여는 독후활동 고르기. 플레이어 완료 화면과 같은 주소이고, 기록할 아이만 childId로 싣는다. */
function afterReadingPath(storyId: string, childId: string | null | undefined): string {
  const query = childId ? `?${new URLSearchParams({ childId })}` : '';
  return `/stories/${encodeURIComponent(storyId)}/after${query}`;
}

function SegmentButton({ icon, label, active, onPress }: { icon: IconName; label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="tab"
      aria-selected={active}
      onPress={onPress}
      style={({ pressed }) => [styles.segmentItem, active && styles.segmentActive, pressed && styles.pressed]}
    >
      <Icon name={icon} size={20} color={active ? RP.white : RP.neutral700} />
      <Text style={[styles.segmentLabel, active && styles.segmentLabelActive]}>{label}</Text>
    </Pressable>
  );
}

function SummaryStat({ value, label, color }: { value: string; label: string; color: string }) {
  return (
    <View style={styles.summaryStat}>
      <Text style={[styles.summaryValue, { color }]}>{value}</Text>
      <Text style={styles.summaryLabel}>{label}</Text>
    </View>
  );
}

const CONTENT_PADDING = 24;

const styles = StyleSheet.create({
  backdrop: { flex: 1, width: '100%' },
  // 모험대 시안(RPT-19~26)은 본문 배경이 하늘색이고 본문 폭 1632, 상단 바 아래 48 여백이다. 공용 셸은 그대로 둔다.
  backdropAdventure: { backgroundColor: RP.sky100 },
  contentAdventure: { maxWidth: 1632 + CONTENT_PADDING * 2, paddingTop: 48 },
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
  sidebar: { gap: 20 },
  sidebarWide: { width: SIDEBAR_WIDTH },
  sideCard: { paddingHorizontal: 24, paddingTop: 24, paddingBottom: 24, gap: 20 },
  navCard: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 16, gap: 0 },
  nav: { gap: 4 },
  navItem: { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 16, padding: 16 },
  navItemActive: { backgroundColor: RP.purple50 },
  navImage: { width: 22, height: 22 },
  navLabel: { ...RT.bodyS, color: RP.neutral700, flex: 1, minWidth: 0 },
  navCount: { ...RT.bodyS, fontSize: 15, lineHeight: 24, color: RP.neutral500 },
  navActiveText: { color: RP.purple600 },
  filterNote: { ...RT.bodySRegular, fontSize: 15, lineHeight: 24, color: RP.neutral500 },
  summary: { backgroundColor: RP.purple50, borderRadius: 32, paddingHorizontal: 24, paddingTop: 28, paddingBottom: 24, gap: 16 },
  summaryTitle: { ...RT.bodyM, color: RP.neutral900 },
  summaryBody: { ...RT.bodySRegular, color: RP.neutral700 },
  summaryStats: { flexDirection: 'row', gap: 8 },
  summaryStat: { flex: 1, backgroundColor: RP.white, borderRadius: 20, paddingVertical: 14, paddingHorizontal: 8, alignItems: 'center', gap: 2 },
  summaryValue: { fontSize: 24, lineHeight: 34, fontWeight: '700' },
  summaryLabel: { ...RT.bodyS, fontSize: 15, lineHeight: 24, color: RP.neutral500 },
  main: { flex: 1, minWidth: 0, gap: 24 },
  header: { paddingTop: 44, paddingBottom: 40 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 24 },
  headerStack: { flexDirection: 'column', alignItems: 'flex-start' },
  headerText: { flex: 1, minWidth: 0, gap: 8, alignItems: 'flex-start' },
  headerChip: { backgroundColor: RP.purple500, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 4 },
  headerChipText: { ...RT.bodyS, color: RP.white },
  title: { ...RT.h3, fontWeight: '700', color: RP.neutral900 },
  subtitle: { ...RT.bodySRegular, color: RP.neutral700 },
  segment: { flexDirection: 'row', backgroundColor: RP.neutral100, borderRadius: 999, padding: 6, gap: 4 },
  segmentItem: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 999, paddingLeft: 20, paddingRight: 24, paddingVertical: 12 },
  segmentActive: { backgroundColor: RP.purple500 },
  segmentLabel: { ...RT.bodyS, color: RP.neutral700 },
  segmentLabelActive: { color: RP.white },
  pressed: { opacity: 0.85 },
});
