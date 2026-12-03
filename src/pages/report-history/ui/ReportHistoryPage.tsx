import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigate, useLocation } from 'react-router-dom';

import { AppNavShell, EmptyState, ErrorState, HexagonStatChart, Icon, LoadingState, Pill, radius, semanticColors, shadow, storybookTheme } from '@/shared/ui';
import { dashboardNavItems, homePathFor, libraryPathFor, listClassMemberships, useAuth } from '@/entities/auth';
import { useChildren } from '@/entities/child';
import { ChildSelector } from '@/features/child-selector';
import { MonthCalendar } from '@/features/month-calendar';
import { fetchStoryReportCopy, listStories, type StoryReportCopy } from '@/entities/story';
import { messageForError } from '@/shared/api';
import { formatReportDuration } from '@/widgets/session-report';
import { buildComprehensiveReport, buildRecentApproachTrend, type ComprehensiveReport, type RecentApproachTrend, type ReportCopyByStoryId } from '@/entities/report';
import {
  completedOnly,
  EXITED_BADGE_LABEL,
  isExitedSession,
  listRecentStoryCompletions,
  listStoryCompletions,
  type StoryCompletionDetail,
  type StoryCompletionSummary,
} from '@/entities/story-completion';
import { listParentTutorReports, tutorReportSource, type TutorReportSummary } from '@/entities/tutor';
import { teacherTitle } from '@/shared/lib';
import { newestFirst, showComprehensiveTab } from '../model/report-order';

/** 종합 리포트에 넘길 최근 회차 수 - listRecentStoryCompletions()가 outcomes를 함께 실어 오는 유일한 경로. */
const COMPREHENSIVE_LIMIT = 20;
/** 트렌드 카드가 내려다보는 최근 회차 수 - 1~2회로는 "반복"이라 부르기 애매해 최소 2회 겹쳐야 표시한다. */
const RECENT_TREND_LIMIT = 5;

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

/** 우리 아이 리포트(집에서 읽은 기록) 안의 보기 - 리포트 목록(기본: 달력 + 지난 리포트 최신순) / 종합(두 편 이상일 때만). */
type Tab = 'by-story' | 'comprehensive';
/** 리포트 탭의 큰 구분 - 우리 아이 개별 리포트와 반·수업 리포트를 섞지 않는다. */
type Section = 'child' | 'class';

type LoadState =
  | { status: 'loading' }
  | {
      status: 'ready';
      completions: StoryCompletionSummary[];
      titleByStoryId: Record<string, string>;
      recentTrend: RecentApproachTrend | null;
      comprehensive: ComprehensiveReport;
      comprehensiveSessionCount: number;
      tutorReports: TutorReportSummary[];
      /** 반에 연결된 아이가 있는지 - 아직 반 리포트가 없어도 반·수업 리포트 구분을 보여 준다. */
      hasClassMembership: boolean;
    }
  | { status: 'error'; message: string };

const COMPLETED_AT_FORMAT = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });

function formatCompletedAt(iso: string) {
  return COMPLETED_AT_FORMAT.format(new Date(iso));
}

/**
 * IA "[3] 리포트 > 개인 리포트" 화면:
 *  - 리포트 목록(기본): 달력과 지난 리포트 목록(최신순)만 둔다. 리포트 본문은 누르면 상세 화면에서 연다 -
 *    가장 최근 리포트를 탭에 통째로 펼치던 것은 목록을 찾기 어렵게 해 뺐다(PM 피드백).
 *  - 종합: buildComprehensiveReport()의 네 축(질문 · 관심 · 생각 · 변화)을 카드로 렌더. 마친 이야기가
 *    두 편 이상일 때만 탭이 나타난다 - 한 편이면 그 리포트와 같은 내용이라서.
 *
 * <p>아이 선택은 보호자 홈과 같은 전역 선택(ChildrenProvider)을 쓴다 - 여기서 고른 아이가 홈에도
 * 이어진다. "전체 아이"(아이 지정 안 된 이전 기록 포함)만 이 화면 전용 보기다.
 *
 * <p>연결된 선생님이 보낸 수업 리포트가 하나 이상이면 세 번째 "수업 리포트" 탭이 나타난다.
 * 가정에서 직접 읽은 기록(종합/작품별)과 수업에서 진행한 기록을 섞지 않는 IA 원칙을 따른다.
 */
export function ReportHistoryPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { state } = useAuth();
  const { load: childrenLoad, children, selectedChild } = useChildren();
  const [load, setLoad] = useState<LoadState>({ status: 'loading' });
  const [tab, setTab] = useState<Tab>('by-story');
  // 고르기 전에는(null) 집에서 읽은 기록이 없고 수업·체험 리포트만 있으면 그쪽을 먼저 연다 - 빈 탭부터 보이지 않게.
  const [sectionChoice, setSection] = useState<Section | null>(null);
  // "전체 아이" 보기 - 끄면 전역 선택 아이 기준. 아이가 없으면(selectedChild null) 자연히 전체.
  const [showAllChildren, setShowAllChildren] = useState(false);
  const childFilterId = showAllChildren ? null : selectedChild?.id ?? null;
  const [reloadKey, setReloadKey] = useState(0);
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


  if (!canView) return null;
  // 반에 연결된 아이가 있거나 수업 리포트가 하나라도 있으면 "반·수업 리포트"를 따로 보여 준다.
  const showClassSection = load.status === 'ready' && (load.hasClassMembership || load.tutorReports.length > 0);
  const section: Section =
    sectionChoice ??
    (showClassSection && load.status === 'ready' && load.completions.length === 0 && load.tutorReports.length > 0 ? 'class' : 'child');
  const hasComprehensive = load.status === 'ready' && showComprehensiveTab(load.comprehensiveSessionCount);
  const activeTab: Tab = hasComprehensive ? tab : 'by-story';

  return (
    <AppNavShell tone="warm" items={dashboardNavItems(state.user, navigate, pathname)} onBack={() => navigate(homePathFor(state.user))}>
      <View style={styles.content}>
        <Text style={styles.title} accessibilityRole="header">리포트</Text>
        <Text style={styles.subtitle}>
          {section === 'child'
            ? '집에서 우리 아이와 읽은 기록이에요. 날짜나 목록에서 리포트를 눌러 열어 보세요.'
            : '유치원·선생님과 함께 읽은 수업 기록이에요. 반별로 모아 보여 드려요.'}
        </Text>

        {showClassSection ? (
          <View style={styles.sectionRow} accessibilityRole="tablist">
            <SectionButton label="우리 아이 리포트" active={section === 'child'} onPress={() => setSection('child')} />
            <SectionButton label="반·수업 리포트" active={section === 'class'} onPress={() => setSection('class')} />
          </View>
        ) : null}

        {section === 'child' && children.length > 0 ? (
          <ChildSelector
            showAdd={false}
            allOption={{ label: '전체 아이', selected: showAllChildren, onPress: () => setShowAllChildren(true) }}
            onSelect={() => setShowAllChildren(false)}
          />
        ) : null}

        {section === 'child' && childFilterId ? (
          <Text style={styles.filterNote}>
            선택된 아이로 진행한 기록만 표시 중이에요. 아이 프로필이 지정되지 않은 이전 기록은 &lsquo;전체 아이&rsquo;에서 볼 수 있어요.
          </Text>
        ) : null}

        {section === 'child' && hasComprehensive ? (
          <View style={styles.tabRow} accessibilityRole="tablist">
            <TabButton label="리포트 목록" active={tab === 'by-story'} onPress={() => setTab('by-story')} />
            <TabButton label="종합 리포트" active={tab === 'comprehensive'} onPress={() => setTab('comprehensive')} />
          </View>
        ) : null}

        {load.status === 'loading' && <LoadingState label="리포트를 불러오는 중이에요…" />}

        {load.status === 'error' && (
          <ErrorState message={load.message} onRetry={() => setReloadKey((n) => n + 1)} />
        )}

        {load.status === 'ready' && section === 'child' && activeTab === 'comprehensive' && (
          <ComprehensiveView
            report={load.comprehensive}
            sessionCount={load.comprehensiveSessionCount}
            recentTrend={load.recentTrend}
            emptyMessage="종합 리포트에 담을 이야기가 아직 없어요. 이야기를 두세 편 마치면 요약이 채워져요."
            onGoHome={() => navigate(state.status === 'authenticated' ? libraryPathFor(state.user) : '/')}
          />
        )}

        {load.status === 'ready' && section === 'child' && activeTab === 'by-story' && (
          <ReportListView
            completions={load.completions}
            titleByStoryId={load.titleByStoryId}
            emptyMessage="아직 마친 이야기가 없어요. 이야기를 끝까지 읽으면 여기에 기록이 남아요."
            onOpen={(completionId) => navigate(`/reports/${completionId}`)}
            onGoLibrary={() => navigate(state.status === 'authenticated' ? libraryPathFor(state.user) : '/')}
          />
        )}

        {load.status === 'ready' && section === 'class' && (
          <TutorReportView
            reports={load.tutorReports}
            titleByStoryId={load.titleByStoryId}
            onOpen={(reportId) => navigate(`/reports/${reportId}`)}
          />
        )}
      </View>
    </AppNavShell>
  );
}

/**
 * 리포트 목록(기본 보기) - 달력과 지난 리포트 목록(최신순)만. 리포트를 누르면 상세 화면에서 본문 전체를 연다.
 * 달력은 가장 최근 기록 날에서 열고, 날짜를 누르면 그날 읽은 리포트가 달력 아래에 나온다.
 */
function ReportListView({
  completions,
  titleByStoryId,
  emptyMessage,
  onOpen,
  onGoLibrary,
}: {
  completions: StoryCompletionSummary[];
  titleByStoryId: Record<string, string>;
  emptyMessage: string;
  onOpen: (completionId: string) => void;
  onGoLibrary: () => void;
}) {
  const sorted = newestFirst(completions);
  const latest = sorted[0];
  if (!latest) {
    return (
      <EmptyState
        title="아직 리포트가 없어요"
        body={emptyMessage}
        cta={{ label: '이야기 읽으러 가기', onPress: onGoLibrary }}
      />
    );
  }
  const row = (completion: StoryCompletionSummary) => (
    <Pressable
      key={completion.id}
      onPress={() => onOpen(completion.id)}
      accessibilityRole="button"
      accessibilityLabel={`${titleByStoryId[completion.storyId] ?? completion.storyId} 리포트 열기`}
      style={({ pressed }) => [styles.reportRow, pressed && styles.reportRowPressed]}
    >
      <View style={styles.reportRowIcon}>
        <Icon name="sparkles" size={16} color={storybookTheme.color.gold} />
      </View>
      <View style={styles.reportRowText}>
        <Text style={styles.reportRowLabel} numberOfLines={1}>{titleByStoryId[completion.storyId] ?? completion.storyId}</Text>
        <Text style={styles.reportRowMeta}>
          {formatCompletedAt(completion.completedAt)} · {formatReportDuration(completion.durationSeconds)}
        </Text>
      </View>
      {isExitedSession(completion) ? <Pill label={EXITED_BADGE_LABEL} tone="onLight" /> : null}
      <Icon name="chevronRight" size={16} color={storybookTheme.color.onContentMuted} />
    </Pressable>
  );
  return (
    <>
      <View style={styles.calendarCard}>
        <MonthCalendar
          items={sorted.map((completion) => ({ id: completion.id, date: new Date(completion.completedAt), completion }))}
          initialDate={new Date(latest.completedAt)}
          emptyDayMessage="이 날에는 리포트가 없어요. 점이 있는 날을 눌러 보세요."
          renderItem={(item) => row(item.completion)}
        />
      </View>
      <Text style={styles.groupHeading} accessibilityRole="header">
        지난 리포트 {sorted.length}개 · 최신순
      </Text>
      {sorted.map(row)}
    </>
  );
}

function TutorReportView({
  reports,
  titleByStoryId,
  onOpen,
}: {
  reports: TutorReportSummary[];
  titleByStoryId: Record<string, string>;
  onOpen: (reportId: string) => void;
}) {
  if (reports.length === 0) {
    return (
      <EmptyState
        title="아직 도착한 반 리포트가 없어요"
        body="반 수업이 끝나면 우리 반이 읽은 동화와 나눈 이야기가 여기에 도착해요."
      />
    );
  }

  return (
    <>
      <Text style={styles.classReportNote}>
        반 수업은 반 전체가 함께 읽은 기록이라 우리 아이 한 명의 말로 나누지 않았어요. 리포트를 열면 같은 동화를 집에서 다시 플레이할 수 있어요.
      </Text>
      {groupTutorReports(reports).map((group) => (
        <View key={group.key} style={styles.reportGroup}>
          <Text style={styles.sectionEyebrow}>{group.eyebrow}</Text>
          <Text style={styles.sectionTitle}>{group.title}</Text>
          {group.reports.map((report) => (
            <Pressable
              key={report.id}
              onPress={() => onOpen(report.id)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.reportRow, pressed && styles.reportRowPressed]}
            >
              <View style={styles.reportRowIcon}>
                <Icon name="users" size={16} color={storybookTheme.color.gold} />
              </View>
              <View style={styles.reportRowText}>
                <Text style={styles.reportRowLabel} numberOfLines={1}>{titleByStoryId[report.storyId] ?? report.storyId}</Text>
                <Text style={styles.classReportTeacher}>{tutorReportSource(report)}</Text>
                <Text style={styles.reportRowMeta}>
                  {formatCompletedAt(report.completedAt)} · {formatReportDuration(report.durationSeconds)}
                </Text>
              </View>
              <Icon name="chevronRight" size={16} color={storybookTheme.color.onContentMuted} />
            </Pressable>
          ))}
        </View>
      ))}
    </>
  );
}

/* -------------------------------------------------------------- comprehensive */

function ComprehensiveView({
  report,
  sessionCount,
  recentTrend,
  emptyMessage,
  onGoHome,
}: {
  report: ComprehensiveReport;
  sessionCount: number;
  recentTrend: RecentApproachTrend | null;
  emptyMessage: string;
  onGoHome: () => void;
}) {
  if (sessionCount === 0) {
    return (
      <EmptyState
        title="종합 리포트가 아직 없어요"
        body={emptyMessage}
        cta={{ label: '이야기 읽으러 가기', onPress: onGoHome }}
      />
    );
  }

  return (
    <>
      <HexStatCard report={report} />
      <QuestionCard report={report} sessionCount={sessionCount} />
      <InterestCard report={report} />
      <ThoughtCard report={report} recentTrend={recentTrend} />
      <GrowthCard report={report} />
    </>
  );
}

function HexStatCard({ report }: { report: ComprehensiveReport }) {
  return (
    <View style={styles.reportCard}>
      <Text style={styles.sectionEyebrow}>종합 스탯</Text>
      <Text style={styles.sectionTitle}>네 축을 여섯 갈래로 풀어본 요즘 흐름</Text>
      <View style={styles.hexRow}>
        <HexagonStatChart data={report.hexStats} />
      </View>
    </View>
  );
}

function QuestionCard({ report, sessionCount }: { report: ComprehensiveReport; sessionCount: number }) {
  const q = report.question;
  return (
    <View style={styles.reportCard}>
      <Text style={styles.sectionEyebrow}>질문 분석</Text>
      <Text style={styles.sectionTitle}>
        최근 {sessionCount}편에서 {q.totalQuestions}번 질문했어요.
      </Text>
      <Text style={styles.sectionBody}>
        한 편당 평균 {q.averagePerSession}번의 질문을 했어요.
      </Text>
      {q.byType.length > 0 ? (
        <View style={styles.miniList}>
          {q.byType.slice(0, 4).map((row) => (
            <MiniRow key={row.label} label={row.label} count={row.count} />
          ))}
        </View>
      ) : (
        <Text style={styles.sectionMuted}>
          아직 질문을 만들지 않고 이야기를 감상만 한 편이 대부분이에요.
        </Text>
      )}
    </View>
  );
}

function InterestCard({ report }: { report: ComprehensiveReport }) {
  const i = report.interest;
  return (
    <View style={styles.reportCard}>
      <Text style={styles.sectionEyebrow}>관심 분석</Text>
      <Text style={styles.sectionTitle}>아이가 자주 표현한 궁금증</Text>
      {i.topExpressions.length > 0 ? (
        <View style={styles.miniList}>
          {i.topExpressions.map((entry) => (
            <MiniRow key={entry.text} label={`‘${entry.text}’`} count={entry.count} />
          ))}
        </View>
      ) : i.recentExpressions.length > 0 ? (
        <>
          <Text style={styles.sectionBody}>
            아직 반복되는 표현은 없지만, 최근에 이런 궁금증을 남겼어요.
          </Text>
          <View style={styles.miniList}>
            {i.recentExpressions.slice(0, 3).map((text, index) => (
              <Text key={`${text}-${index}`} style={styles.quoteItem}>· ‘{text}’</Text>
            ))}
          </View>
        </>
      ) : (
        <Text style={styles.sectionMuted}>
          아직 아이가 표현한 궁금증이 쌓이지 않았어요.
        </Text>
      )}
    </View>
  );
}

function ThoughtCard({
  report,
  recentTrend,
}: {
  report: ComprehensiveReport;
  recentTrend: RecentApproachTrend | null;
}) {
  const t = report.thought;
  return (
    <View style={styles.reportCard}>
      <Text style={styles.sectionEyebrow}>생각 분석</Text>
      {recentTrend?.repeatedApproach ? (
        <>
          <Text style={styles.sectionTitle}>
            요즘 자주 쓰는 접근: ‘{recentTrend.repeatedApproach.label}’
          </Text>
          <Text style={styles.sectionBody}>
            최근 {recentTrend.sessionCount}편에서 이 방법을 {recentTrend.repeatedApproach.count}번
            골랐어요. 성격이나 발달을 판단하는 진단은 아니고 최근 흐름이에요.
          </Text>
        </>
      ) : (
        <Text style={styles.sectionTitle}>
          여러 방식으로 이야기에 다가서고 있어요.
        </Text>
      )}
      {t.strategies.length > 0 ? (
        <View style={styles.miniList}>
          {t.strategies.slice(0, 4).map((row) => (
            <MiniRow key={row.label} label={row.label} count={row.count} />
          ))}
        </View>
      ) : (
        <Text style={styles.sectionMuted}>
          이번 기록에는 특정 전략이 반복해서 나타나지 않았어요.
        </Text>
      )}
    </View>
  );
}

function GrowthCard({ report }: { report: ComprehensiveReport }) {
  const g = report.growth;
  return (
    <View style={styles.reportCard}>
      <Text style={styles.sectionEyebrow}>변화·성장 기록</Text>
      {!g ? (
        <Text style={styles.sectionMuted}>
          아직 변화 흐름을 보여주기엔 이야기가 부족해요. 네 편 이상 마치면 여기에서 흐름이 보여요.
        </Text>
      ) : g.broadening === true ? (
        <>
          <Text style={styles.sectionTitle}>
            요즘 접근이 다양해지고 있어요.
          </Text>
          <Text style={styles.sectionBody}>
            앞의 {g.early.sessionCount}편은 {g.early.diversity}가지 접근이었고, 최근{' '}
            {g.recent.sessionCount}편은 {g.recent.diversity}가지로 넓어졌어요.
          </Text>
        </>
      ) : g.broadening === false ? (
        <>
          <Text style={styles.sectionTitle}>
            요즘은 한두 가지 방법에 집중하고 있어요.
          </Text>
          <Text style={styles.sectionBody}>
            앞의 {g.early.sessionCount}편은 {g.early.diversity}가지 접근이었고, 최근{' '}
            {g.recent.sessionCount}편은 {g.recent.diversity}가지로 좁혀졌어요.
          </Text>
        </>
      ) : (
        <>
          <Text style={styles.sectionTitle}>
            앞과 최근의 접근 다양성이 비슷하게 유지되고 있어요.
          </Text>
          <Text style={styles.sectionBody}>
            앞의 {g.early.sessionCount}편과 최근 {g.recent.sessionCount}편 모두 {g.recent.diversity}가지
            정도의 방법을 오갔어요.
          </Text>
        </>
      )}
    </View>
  );
}

function MiniRow({ label, count }: { label: string; count: number }) {
  return (
    <View style={styles.miniRow}>
      <Text style={styles.miniRowLabel} numberOfLines={2}>{label}</Text>
      <Text style={styles.miniRowCount}>{count}회</Text>
    </View>
  );
}

/* -------------------------------------------------------------- tabs UI */

type TutorReportGroup = { key: string; eyebrow: string; title: string; reports: TutorReportSummary[] };

/** 반 수업은 반별로, 선생님 개별 수업은 선생님별로 묶는다. 목록이 최신순이라 가장 최근에 수업한 묶음이 먼저 온다. */
function groupTutorReports(reports: TutorReportSummary[]): TutorReportGroup[] {
  const groups = new Map<string, TutorReportGroup>();
  for (const report of reports) {
    const isClass = report.sessionKind === 'CLASS';
    const key = isClass
      ? `class:${report.organizationName ?? ''}:${report.className ?? ''}`
      : `tutor:${report.tutorDisplayName}`;
    let group = groups.get(key);
    if (!group) {
      group = isClass
        ? { key, eyebrow: report.organizationName ?? '반 수업', title: report.className ?? '반 수업', reports: [] }
        : { key, eyebrow: '선생님 개별 수업', title: `${teacherTitle(report.tutorDisplayName)}`, reports: [] };
      groups.set(key, group);
    }
    group.reports.push(report);
  }
  return [...groups.values()];
}

function SectionButton({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="tab"
      aria-selected={active}
      onPress={onPress}
      style={({ pressed }) => [styles.section, active && styles.sectionActive, pressed && styles.tabPressed]}
    >
      <Text style={[styles.sectionLabel, active && styles.sectionLabelActive]}>{label}</Text>
    </Pressable>
  );
}

function TabButton({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="tab"
      aria-selected={active}
      onPress={onPress}
      style={({ pressed }) => [styles.tab, active && styles.tabActive, pressed && styles.tabPressed]}
    >
      <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{label}</Text>
    </Pressable>
  );
}

const L = semanticColors.light;

const styles = StyleSheet.create({
  content: {
    flex: 1,
    width: '100%',
    // 사이드바 레이아웃을 공유하는 형제 탭(ParentHomePage/LibraryPage)과 같은 폭.
    maxWidth: storybookTheme.layout.dashboardCardWideMaxWidth,
    alignSelf: 'center',
    paddingHorizontal: storybookTheme.spacing.ml,
    paddingTop: storybookTheme.spacing.lg,
    paddingBottom: storybookTheme.spacing.xl,
    gap: 16,
  },
  title: {
    fontSize: storybookTheme.type.xl,
    fontWeight: storybookTheme.type.weight.black,
    color: storybookTheme.color.onContent,
  },
  subtitle: {
    fontSize: storybookTheme.type.sm,
    color: storybookTheme.color.onContentMuted,
  },
  tabRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 4 },
  sectionRow: {
    flexDirection: 'row',
    borderRadius: radius[16],
    borderWidth: 1,
    borderColor: L.border.secondary,
    backgroundColor: L.bg.primary,
    padding: 4,
    gap: 4,
    ...shadow(1),
  },
  section: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    borderRadius: radius[12],
  },
  sectionActive: { backgroundColor: storybookTheme.color.primary },
  sectionLabel: {
    fontSize: storybookTheme.type.sm,
    fontWeight: storybookTheme.type.weight.bold,
    color: storybookTheme.color.onCardBody,
  },
  sectionLabelActive: { color: storybookTheme.color.background },
  reportGroup: { gap: 8, marginTop: 8 },
  groupHeading: {
    fontSize: storybookTheme.type.sm,
    fontWeight: storybookTheme.type.weight.bold,
    color: storybookTheme.color.onContentMuted,
    marginTop: 4,
  },
  // 보호자 홈과 같은 흰 카드(radius 24, 옅은 테두리·그림자).
  calendarCard: {
    borderRadius: radius[24],
    backgroundColor: L.bg.primary,
    borderWidth: 1,
    borderColor: L.border.secondary,
    padding: 16,
    ...shadow(1),
  },
  // 보호자 홈 "최근 리포트" 행(HomeListRow)과 같은 흰 행 - 동그란 아이콘 + 제목·보조 문구 + 화살표.
  reportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: L.bg.primary,
    borderRadius: radius[16],
    borderWidth: 1,
    borderColor: L.border.secondary,
    ...shadow(1),
  },
  reportRowPressed: { opacity: 0.85 },
  reportRowIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: L.bg.brandSubtle,
  },
  reportRowText: { flex: 1, minWidth: 0, gap: 2 },
  reportRowLabel: {
    fontSize: storybookTheme.type.sm,
    fontWeight: storybookTheme.type.weight.bold,
    color: storybookTheme.color.onContent,
  },
  reportRowMeta: {
    fontSize: storybookTheme.type.xs,
    lineHeight: storybookTheme.type.xs * storybookTheme.lineHeight.normal,
    color: storybookTheme.color.onContentMuted,
  },
  filterNote: {
    fontSize: storybookTheme.type.xs,
    color: storybookTheme.color.onContentMuted,
    marginTop: -6,
  },
  classReportNote: {
    fontSize: storybookTheme.type.xs,
    lineHeight: storybookTheme.type.xs * storybookTheme.lineHeight.normal,
    color: storybookTheme.color.onContentMuted,
  },
  tab: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: storybookTheme.radius.pill,
    borderWidth: 1,
    borderColor: storybookTheme.color.contentPanelBorder,
  },
  tabActive: { backgroundColor: storybookTheme.color.accentFill, borderColor: storybookTheme.color.accentFill },
  tabPressed: { opacity: 0.85 },
  tabLabel: {
    fontSize: storybookTheme.type.xs,
    fontWeight: storybookTheme.type.weight.bold,
    color: storybookTheme.color.onContentMuted,
  },
  tabLabelActive: { color: storybookTheme.color.onAccentFill },
  reportCard: {
    borderRadius: radius[24],
    backgroundColor: L.bg.primary,
    borderWidth: 1,
    borderColor: L.border.secondary,
    padding: storybookTheme.spacing.ml,
    gap: 8,
    ...shadow(1),
  },
  hexRow: { alignItems: 'center', marginTop: 4 },
  classReportTeacher: {
    fontSize: storybookTheme.type.xs,
    fontWeight: storybookTheme.type.weight.semibold,
    color: storybookTheme.color.onCardBody,
  },
  sectionEyebrow: {
    fontSize: storybookTheme.type.xs,
    fontWeight: storybookTheme.type.weight.semibold,
    color: storybookTheme.color.onContentMuted,
  },
  sectionTitle: {
    fontSize: storybookTheme.type.md,
    lineHeight: storybookTheme.type.md * storybookTheme.lineHeight.normal,
    fontWeight: storybookTheme.type.weight.bold,
    color: storybookTheme.color.onCardTitle,
  },
  sectionBody: {
    fontSize: storybookTheme.type.sm,
    lineHeight: storybookTheme.type.sm * storybookTheme.lineHeight.normal,
    color: storybookTheme.color.onCardBody,
  },
  sectionMuted: {
    fontSize: storybookTheme.type.sm,
    color: storybookTheme.color.onCardMuted,
  },
  miniList: { marginTop: 4, gap: 6 },
  miniRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: storybookTheme.color.pillBorder,
    gap: 10,
  },
  miniRowLabel: {
    flex: 1,
    fontSize: storybookTheme.type.sm,
    color: storybookTheme.color.onCardBody,
  },
  miniRowCount: {
    fontSize: storybookTheme.type.sm,
    fontWeight: storybookTheme.type.weight.bold,
    color: storybookTheme.color.goldText,
  },
  quoteItem: {
    fontSize: storybookTheme.type.sm,
    lineHeight: storybookTheme.type.sm * storybookTheme.lineHeight.normal,
    color: storybookTheme.color.onCardBody,
  },
});
