import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useNavigate } from 'react-router-dom';

import { ActionButton, ErrorState, Icon, LoadingState } from '@/shared/ui';
import { buildParentReport, type ParentReport } from '@/entities/report';
import { listStories, refetchStoryPackage, type StoryRuntimePackage } from '@/entities/story';
import {
  ReportBody,
  ReportDocument,
  LessonReportDocument,
  lessonReportSections,
  askedCount,
  ReportSideBox,
  ReportSideButton,
  ReportSideItem,
  ReportSideLinks,
  formatMonthDay,
  formatMonthDayWeek,
  readingSentence,
  reportPalette as RP,
  reportType as RT,
  TeacherNoteEditor,
  useStoryCover,
  readAgainChoice,
  useCompletionDetail,
  useReadingActivitiesState,
  useReportTracking,
  type ReportViewSource,
  type SessionReportView,
} from '@/widgets/session-report';
import { reportPrintPath, reportsPathFor, useAuth } from '@/entities/auth';
import { getStoryCompletion, listStoryCompletions, type StoryCompletionDetail, type StoryCompletionSummary } from '@/entities/story-completion';
import { SessionCodeNote } from '@/entities/play-session';
import { messageForError } from '@/shared/api';
import { teacherTitle } from '@/shared/lib';
import { storyPlayPath } from '@/features/story-library';
import { WinterAdventureBanner } from '@/features/winter-banner';
import { neighborRecords } from '../model/report-order';

type LoadState =
  | { requestKey: string; status: 'loading' }
  | { requestKey: string; status: 'ready'; parentReport: ParentReport; storyPackage: StoryRuntimePackage; detail: StoryCompletionDetail }
  | { requestKey: string; status: 'error'; message: string };

/**
 * 리포트 하나의 본문 - 저장된 outcomes와 이야기의 현재 reportCopy로, 실시간 세션이었다면 보여줬을 것과 동일한
 * ParentReport를 재구성한다. 리포트 상세 화면(/reports/:id)이 쓴다.
 */
export function CompletionReport({
  token,
  completionId,
  isParent,
  viewSource = 'history',
}: {
  token: string;
  completionId: string;
  isParent: boolean;
  /** 리포트를 연 곳(통계) - 상세 화면은 주소의 from=으로 정한다. */
  viewSource?: ReportViewSource;
}) {
  const navigate = useNavigate();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;
  const [attempt, setAttempt] = useState(0);
  const requestKey = `${completionId}:${attempt}`;
  const [load, setLoad] = useState<LoadState>({ requestKey, status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    getStoryCompletion(token, completionId)
      .then(async (detail) => {
        // 캐시 우회 - 같은 탭에서 이 이야기를 먼저 플레이했다면 loadStoryPackage()의 세션
        // 캐시가 방금 완료된 실시간 브랜치 삽화(GENERATED_BRANCH_ASSET)를 영영 못 보게 막는다.
        const storyPackage = await refetchStoryPackage(detail.storyId);
        if (cancelled) return;
        const parentReport = buildParentReport(storyPackage.reportCopy, detail.outcomes, {
          durationSeconds: detail.durationSeconds,
          branchAssetId: storyPackage.branchIllustrationAssetId,
          branchSummary: storyPackage.branchReportSummary,
          companionChat: detail.companionChatSummary,
        });
        setLoad({ requestKey, status: 'ready', parentReport, storyPackage, detail });
      })
      .catch((failure: unknown) => {
        if (cancelled) return;
        setLoad({
          requestKey,
          status: 'error',
          message: messageForError(failure, '이 기록을 불러오지 못했어요. 기록이 삭제되었거나 접근 권한이 없을 수 있어요.'),
        });
      });
    return () => {
      cancelled = true;
    };
  }, [token, completionId, requestKey]);

  const effectiveLoad: LoadState = load.requestKey === requestKey ? load : { requestKey, status: 'loading' };
  const { state: authState } = useAuth();
  // 분석이 아직 만들어지는 중이면 상세를 다시 받아 관심·대화 카드를 채운다(Q-39).
  const polled = useCompletionDetail(
    effectiveLoad.status === 'ready' && needsPolling(effectiveLoad.detail) ? token : null,
    completionId,
  );
  const activityDetail = polled.detail ?? (effectiveLoad.status === 'ready' ? effectiveLoad.detail : null);
  const activityState = useReadingActivitiesState(token, authState.status === 'authenticated' ? authState.user.role : null, activityDetail);
  const loadedKind = effectiveLoad.status === 'ready' ? effectiveLoad.detail.sessionKind : null;
  const trackReportAction = useReportTracking({
    kind: loadedKind,
    source: viewSource,
    completionId,
    viewerRole: authState.status === 'authenticated' ? authState.user.role : null,
    ready: effectiveLoad.status === 'ready',
  });

  if (effectiveLoad.status === 'loading') return <LoadingState label="리포트를 불러오는 중이에요…" />;
  if (effectiveLoad.status === 'error') {
    return <ErrorState message={effectiveLoad.message} onRetry={() => setAttempt((n) => n + 1)} />;
  }
  const detail = polled.detail ?? effectiveLoad.detail;
  const view = reportView(detail, isParent);
  const readAgain = isParent ? (
    <ReadAgainButtons
      detail={detail}
      onOpen={(childId) => {
        trackReportAction('reread_click');
        navigate(storyPlayPath(detail.storyId, { childId, from: 'report' }));
      }}
    />
  ) : null;
  const isTutor = authState.status === 'authenticated' && authState.user.role === 'TUTOR';
  const reportData = {
    sessionKind: detail.sessionKind,
    childName: detail.linkedChildren?.find((child) => child.id === detail.childId)?.name ?? null,
    className: detail.className,
    tutorDisplayName: detail.tutorDisplayName,
    completedAt: detail.completedAt,
    endStatus: detail.endStatus ?? 'COMPLETED',
    readFromSceneId: detail.readFromSceneId,
    readThroughSceneId: detail.readThroughSceneId,
    turns: detail.turns ?? [],
    activityTurns: detail.activityTurns ?? null,
    outcomes: detail.outcomes,
    analysis: detail.analysis ?? (detail.turns && detail.turnsAvailable !== false ? null : { status: 'SKIPPED' as const, observations: [], cards: [], commonScenes: [] }),
    turnsAvailable: Boolean(detail.turns) && detail.turnsAvailable !== false,
    teacherNote: detail.teacherNote,
    durationSeconds: detail.durationSeconds,
  };
  if (view === 'home' && isParent) {
    return (
      <HomeReport
        token={token}
        detail={detail}
        data={reportData}
        parentReport={effectiveLoad.parentReport}
        storyPackage={effectiveLoad.storyPackage}
        activityState={activityState}
        onAction={trackReportAction}
        onRetryAnalysis={() => void polled.retry()}
        reportsPath={authState.status === 'authenticated' ? reportsPathFor(authState.user) : '/reports'}
        onReadAgain={(childId) => {
          trackReportAction('reread_click');
          navigate(storyPlayPath(detail.storyId, { childId, from: 'report' }));
        }}
      />
    );
  }
  const reportsPath = authState.status === 'authenticated' ? reportsPathFor(authState.user) : '/reports';
  return (
    <LessonReport
      detail={detail}
      data={reportData}
      view={view}
      parentReport={effectiveLoad.parentReport}
      storyPackage={effectiveLoad.storyPackage}
      activities={activityState.activities}
      reportsPath={reportsPath}
      printLabel={isParent ? 'PDF로 저장 · 인쇄' : '인쇄 · PDF로 저장'}
    >
      <ReportBody
        summary={effectiveLoad.parentReport}
        activities={activityState.activities}
        activityStatus={activityState.status}
        onRetryActivities={activityState.retry}
        storyPackage={effectiveLoad.storyPackage}
        isWide={isWide}
        view={view}
        data={reportData}
        onRetryAnalysis={() => void polled.retry()}
        onAction={trackReportAction}
        teacherNoteSlot={
          view === 'teacher' && isTutor ? (
            <TeacherNoteEditor
              token={token}
              completionId={detail.id}
              initial={detail.teacherNote}
              onSaved={() => trackReportAction('teacher_note_saved')}
            />
          ) : undefined
        }
        readAgainSlot={readAgain}
      />
    </LessonReport>
  );
}

type ActivityState = ReturnType<typeof useReadingActivitiesState>;

/**
 * PAR-11 우리 아이 리포트 - 저장된 가정·개별 수업 기록을 보호자 리포트 문서로 보여 준다.
 * 사이드바 보관 상자에 목록으로 돌아가기·다시 읽기·인쇄를 두고, 아래에 같은 아이의 이전·다음 기록을 잇는다.
 */
function HomeReport({
  token,
  detail,
  data,
  parentReport,
  storyPackage,
  activityState,
  onAction,
  onRetryAnalysis,
  reportsPath,
  onReadAgain,
}: {
  token: string;
  detail: StoryCompletionDetail;
  data: ComponentProps<typeof ReportDocument>['data'];
  parentReport: ParentReport;
  storyPackage: StoryRuntimePackage;
  activityState: ActivityState;
  onAction: ComponentProps<typeof ReportDocument>['onAction'];
  onRetryAnalysis: () => void;
  reportsPath: string;
  onReadAgain: (childId: string | null) => void;
}) {
  const navigate = useNavigate();
  const cover = useStoryCover(storyPackage);
  const neighbors = useNeighborRecords(token, detail);
  const choice = readAgainChoice(detail.linkedChildren);
  const day = formatMonthDay(detail.completedAt);
  const results = activityState.activities.filter((activity) => activity.activityType !== 'PRE_READING');
  const scrollToJourney = () => {
    if (typeof document !== 'undefined') document.getElementById('report-section-journey')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const subline = [
    data.childName,
    parentReport.storyTitle,
    readingSentence({
      storyPackage,
      endStatus: data.endStatus,
      readFromSceneId: data.readFromSceneId,
      readThroughSceneId: data.readThroughSceneId,
      activities: activityState.activities,
    }),
  ].filter(Boolean).join(' · ');
  const sideBox = (
    <ReportSideBox
      saved
      title={data.childName ? `${data.childName}의 독서 기록에 보관했어요` : '독서 기록에 보관했어요'}
      body="리포트와 활동 결과물은 독서 기록에 모여 있어요. 언제든 다시 열어 볼 수 있어요."
    >
      <ReportSideItem icon="report" label={`${day} 독서 리포트`} />
      {results.map((activity) => (
        <ReportSideItem key={activity.id} icon="sparkles" label={activity.title} action="보기 >" onPress={scrollToJourney} />
      ))}
      <ReportSideButton label="리포트 목록으로 돌아가기" icon="back" onPress={() => navigate(reportsPath)} />
      {choice.kind === 'pick' ? null : (
        <ReportSideButton
          label="이 이야기 다시 읽기"
          icon="replay"
          kind="outline"
          onPress={() => onReadAgain(choice.kind === 'one' ? choice.childId : detail.childId)}
        />
      )}
      <ReportSideLinks links={[{ label: 'PDF로 저장 · 인쇄', onPress: () => navigate(reportPrintPath({ ids: [detail.id] })) }]} />
    </ReportSideBox>
  );
  return (
    <ReportDocument
      variant="saved"
      kindChip="우리 아이 리포트"
      heading={`${day} 독서 리포트`}
      subline={subline}
      data={data}
      storyPackage={storyPackage}
      summary={parentReport}
      cover={cover}
      activities={activityState.activities}
      activityStatus={activityState.status}
      onRetryActivities={activityState.retry}
      onAction={onAction}
      onRetryAnalysis={onRetryAnalysis}
      sideBox={sideBox}
      topBar={
        <View style={styles.topBar}>
          <Pressable accessibilityRole="link" onPress={() => navigate(reportsPath)} hitSlop={6} style={styles.topBack}>
            <Icon name="chevronLeft" size={20} color={RP.neutral700} />
            <Text style={styles.topBackText}>리포트 목록</Text>
          </Pressable>
          <Text style={styles.crumb} numberOfLines={1}>{`리포트  ›  독서 기록  ›  ${day}`}</Text>
        </View>
      }
      footer={
        <View style={styles.footer}>
          {/* 겨울방학 모험대 안내 - 홈과 같은 배너. 로그인한 보호자에게만 보이고, 들어온 자리는 report로 센다. */}
          <WinterAdventureBanner from="report" compact childName={data.childName} />
          {choice.kind === 'pick' ? <ReadAgainButtons detail={detail} onOpen={onReadAgain} /> : null}
          <View style={styles.neighbors}>
            <NeighborCard direction="previous" record={neighbors.previous} titles={neighbors.titles} onOpen={(id) => navigate(`/reports/${id}`)} />
            <NeighborCard direction="next" record={neighbors.next} titles={neighbors.titles} onOpen={(id) => navigate(`/reports/${id}`)} />
          </View>
          <SessionCodeNote code={detail.sessionCode} sessionId={detail.sessionId} />
        </View>
      }
    />
  );
}

/** 같은 아이의 기록 목록에서 앞뒤 기록 - 목록을 못 받으면 두 칸 모두 비워 둔다. */
function useNeighborRecords(token: string, detail: StoryCompletionDetail) {
  const [records, setRecords] = useState<StoryCompletionSummary[]>([]);
  const [titles, setTitles] = useState<Record<string, string>>({});
  useEffect(() => {
    let cancelled = false;
    listStoryCompletions(token, detail.childId ? { childId: detail.childId } : undefined)
      .then((list) => {
        if (!cancelled) setRecords(list.filter((record) => record.sessionKind === detail.sessionKind || record.sessionKind !== 'CLASS'));
      })
      .catch(() => {
        if (!cancelled) setRecords([]);
      });
    listStories()
      .then((stories) => {
        if (!cancelled) setTitles(Object.fromEntries(stories.map((story) => [story.storyId, story.title])));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [token, detail.childId, detail.sessionKind]);
  return { ...neighborRecords(records, detail.id), titles };
}

function NeighborCard({ direction, record, titles, onOpen }: {
  direction: 'previous' | 'next';
  record: StoryCompletionSummary | null;
  titles: Record<string, string>;
  onOpen: (id: string) => void;
}) {
  const previous = direction === 'previous';
  const label = previous ? '이전 기록' : '다음 기록';
  if (!record) {
    return (
      <View style={[styles.neighbor, styles.neighborEmpty]}>
        {previous ? <Icon name="chevronLeft" size={24} color={RP.neutral400} /> : null}
        <View style={[styles.neighborText, !previous && styles.neighborRight]}>
          <Text style={styles.neighborLabelMuted}>{label}</Text>
          <Text style={styles.neighborTitleMuted}>{previous ? '가장 처음 기록이에요' : '가장 최근 기록이에요'}</Text>
        </View>
        {previous ? null : <Icon name="chevronRight" size={24} color={RP.neutral400} />}
      </View>
    );
  }
  const title = [formatMonthDayWeek(record.completedAt), titles[record.storyId]].filter(Boolean).join(' · ');
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${label} ${title}`}
      onPress={() => onOpen(record.id)}
      style={({ pressed }) => [styles.neighbor, pressed && { opacity: 0.85 }]}
    >
      {previous ? <Icon name="chevronLeft" size={24} color={RP.purple600} /> : null}
      <View style={[styles.neighborText, !previous && styles.neighborRight]}>
        <Text style={styles.neighborLabel}>{label}</Text>
        <Text style={styles.neighborTitle} numberOfLines={1}>{title}</Text>
      </View>
      {previous ? null : <Icon name="chevronRight" size={24} color={RP.purple600} />}
    </Pressable>
  );
}

/** 열람 권한에 맞는 내용을 같은 회차 리포트 양식에 담는다. */
function reportView(detail: StoryCompletionDetail, isParent: boolean): SessionReportView {
  if (detail.sessionKind === 'HOME') return 'home';
  if (!isParent) return 'teacher';
  return detail.sessionKind === 'CLASS' ? 'class-parent' : 'home';
}

function needsPolling(detail: StoryCompletionDetail) {
  return Boolean(detail.turns) && (!detail.analysis || detail.analysis.status === 'PENDING');
}

/**
 * "아이랑 다시 읽기" - 이 기록과 이어진 우리 아이의 새 가정 회차로 첫 장면부터 연다. 이어진 아이가 여럿이면
 * 고르게 하고, 정보가 없으면(옛 서버) 기록의 아이(가정 기록) 또는 지금 선택된 아이로 연다.
 */
function ReadAgainButtons({ detail, onOpen }: { detail: StoryCompletionDetail; onOpen: (childId: string | null) => void }) {
  const choice = readAgainChoice(detail.linkedChildren);
  if (choice.kind === 'pick') {
    return (
      <View style={styles.readAgain}>
        {detail.sessionKind !== 'HOME' && <Text style={styles.headerHint}>수업에서 만난 이 동화는 집에서도 무료로 읽을 수 있어요.</Text>}
        <Text style={styles.headerHint}>누구와 다시 읽을까요? 고른 아이의 새 기록으로 첫 장면부터 시작해요.</Text>
        <View style={styles.readAgainChoices}>
          {choice.children.map((child) => (
            <Pressable key={child.id} accessibilityRole="button" onPress={() => onOpen(child.id)} style={styles.childChoice}>
              <Text style={styles.childChoiceText}>{child.name}와 다시 읽기</Text>
            </Pressable>
          ))}
        </View>
      </View>
    );
  }
  return (
    <View style={styles.readAgain}>
      {detail.sessionKind !== 'HOME' && <Text style={styles.headerHint}>수업에서 만난 이 동화는 집에서도 무료로 읽을 수 있어요.</Text>}
      <ActionButton
        label="아이랑 다시 읽기"
        onPress={() => onOpen(choice.kind === 'one' ? choice.childId : detail.childId)}
      />
    </View>
  );
}

/**
 * 선생님·반 수업 리포트 문서(PAR-11B) - 기록 종류(반 수업/선생님 수업/집에서 읽은 기록)를 머리 칩으로 구분하고,
 * 사이드바 상자에 목록으로 돌아가기와 인쇄(A4 한 장 요약)를 둔다. 선생님이 뽑으면 보호자가 없는 아이 장에 가입 QR이 붙는다.
 */
function LessonReport({
  detail,
  data,
  view,
  parentReport,
  storyPackage,
  activities,
  reportsPath,
  printLabel,
  children,
}: {
  detail: StoryCompletionDetail;
  data: ComponentProps<typeof ReportDocument>['data'];
  view: SessionReportView;
  parentReport: ParentReport;
  storyPackage: StoryRuntimePackage;
  activities: ComponentProps<typeof ReportDocument>['activities'];
  reportsPath: string;
  printLabel: string;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const cover = useStoryCover(storyPackage);
  const day = formatMonthDay(detail.completedAt);
  const where = [detail.organizationName, detail.className].filter(Boolean).join(' · ');
  const teacher = detail.tutorDisplayName ? `${teacherTitle(detail.tutorDisplayName)}` : null;
  const kindLabel =
    detail.sessionKind === 'CLASS' ? '반 수업 리포트' : detail.sessionKind === 'TUTOR' ? '선생님 수업 리포트' : '집에서 읽은 기록';
  const description =
    detail.sessionKind === 'CLASS'
      ? `반 친구들이 함께 읽은 수업이에요${[where, teacher].filter(Boolean).length > 0 ? ` (${[where, teacher].filter(Boolean).join(' · ')})` : ''}${
          detail.participantCount > 1 ? ` · ${detail.participantCount}명 참여` : ''
        }. 반 전체의 이야기라서 한 아이의 말로 나누지 않았어요.`
      : detail.sessionKind === 'TUTOR'
        ? `선생님과 아이가 함께 읽은 수업이에요${teacher ? ` (${teacher})` : ''}.`
        : '집에서 우리 아이와 함께 읽은 기록이에요.';
  const who = detail.sessionKind === 'CLASS' ? detail.className : data.childName;
  const heading =
    detail.sessionKind === 'HOME'
      ? [who, `${day} 독서 기록`].filter(Boolean).join(' · ')
      : [who, `${day} 수업 리포트`].filter(Boolean).join(' · ');
  const chips = [
    detail.sessionKind === 'CLASS' ? '전체 반 수업' : detail.sessionKind === 'TUTOR' ? '개별 수업' : null,
    detail.sessionKind === 'CLASS' && detail.participantCount > 1 ? `${detail.participantCount}명 참여` : null,
    data.endStatus === 'EXITED' ? '중도 종료' : null,
  ].filter((chip): chip is string => Boolean(chip));
  const boxTitle =
    detail.sessionKind === 'CLASS'
      ? '반 친구들과 함께한 기록이에요'
      : detail.sessionKind === 'TUTOR'
        ? '선생님과 함께한 수업 기록이에요'
        : '집에서 읽은 기록이에요';
  const sideBox = (
    <ReportSideBox title={boxTitle}>
      <ReportSideItem icon="report" label={`${day} ${kindLabel}`} />
      <ReportSideButton label="리포트 목록으로 돌아가기" icon="back" onPress={() => navigate(reportsPath)} />
      <ReportSideButton label={printLabel} icon="report" kind="outline" onPress={() => navigate(reportPrintPath({ ids: [detail.id] }))} />
    </ReportSideBox>
  );
  return (
    <LessonReportDocument
      storyTitle={parentReport.storyTitle}
      cover={cover}
      completedAt={detail.completedAt}
      durationSeconds={detail.durationSeconds}
      kindChip={kindLabel}
      chips={chips}
      heading={heading}
      subline={[parentReport.storyTitle, description].filter(Boolean).join(' · ')}
      metrics={{ endStatus: data.endStatus, askedQuestions: askedCount(data.analysis, parentReport.questionCount), activities }}
      sections={lessonReportSections(view, data)}
      sideBox={sideBox}
      topBar={
        <View style={styles.topBar}>
          <Pressable accessibilityRole="link" onPress={() => navigate(reportsPath)} hitSlop={6} style={styles.topBack}>
            <Icon name="chevronLeft" size={20} color={RP.neutral700} />
            <Text style={styles.topBackText}>리포트 목록</Text>
          </Pressable>
          <Text style={styles.crumb} numberOfLines={1}>{`리포트  ›  ${kindLabel}  ›  ${day}`}</Text>
        </View>
      }
      footer={
        <View style={styles.footer}>
          {/* 반 수업 리포트를 보는 보호자에게도 같은 배너를 둔다. 선생님 화면(teacher)에는 두지 않는다. */}
          {view === 'class-parent' ? <WinterAdventureBanner from="report" compact /> : null}
          <SessionCodeNote code={detail.sessionCode} sessionId={detail.sessionId} />
        </View>
      }
    >
      {children}
    </LessonReportDocument>
  );
}

const styles = StyleSheet.create({
  headerHint: { ...RT.bodySRegular, fontSize: 15, lineHeight: 23, color: RP.neutral700 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  topBack: { minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 4 },
  topBackText: { ...RT.bodyS, color: RP.neutral700 },
  crumb: { ...RT.bodySRegular, fontSize: 15, lineHeight: 24, color: RP.neutral500, flexShrink: 1 },
  footer: { gap: 16 },
  neighbors: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  neighbor: {
    flexGrow: 1,
    flexBasis: 280,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    backgroundColor: RP.white,
    borderWidth: 1,
    borderColor: RP.neutral200,
    borderRadius: 24,
    paddingHorizontal: 28,
    paddingVertical: 24,
  },
  neighborText: { flex: 1, minWidth: 0, gap: 4 },
  neighborEmpty: { backgroundColor: RP.neutral50 },
  neighborRight: { alignItems: 'flex-end' },
  neighborLabel: { ...RT.bodyS, fontSize: 15, lineHeight: 24, color: RP.purple600 },
  neighborTitle: { ...RT.bodyM, color: RP.neutral900 },
  neighborLabelMuted: { ...RT.bodyS, fontSize: 15, lineHeight: 24, color: RP.neutral400 },
  neighborTitleMuted: { ...RT.bodyM, color: RP.neutral400 },
  readAgain: { gap: 8 },
  readAgainChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  childChoice: {
    borderRadius: 999,
    backgroundColor: RP.purple500,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  childChoiceText: { ...RT.bodyS, fontSize: 15, color: RP.white },
});
