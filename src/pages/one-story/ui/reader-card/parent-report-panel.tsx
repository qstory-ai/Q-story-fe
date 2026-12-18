import { useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocation, useNavigate } from 'react-router-dom';

import { TRIAL_LOGIN_PATH, TRIAL_SIGNUP_PATH, useAuth } from '@/entities/auth';
import { useTrialSession, type TrialResult } from '@/entities/trial-session';
import { GUEST_REPORT_LOCK } from '@/shared/config';
import { ActionButton } from '@/shared/ui';
import { SessionCodeNote, type PlayTurn } from '@/entities/play-session';
import {
  ReportHeader,
  ReportBody,
  ReportDocument,
  ReportSideBox,
  ReportSideButton,
  ReportSideChips,
  ReportSideLinks,
  reportPalette as RP,
  TeacherNoteEditor,
  useStoryCover,
  useCompletionDetail,
  useReportTracking,
  toReadingActivity,
  useReadingActivitiesState,
  type ReadingActivity,
} from '@/widgets/session-report';

import type { OneStoryRuntime } from '../../model';
import { styles } from '../styles';
import { hasSubmittedSurvey } from '@/features/completion-survey-modal';
import { StoryEndMarketingOptIn } from '@/features/marketing-optin';
import { ReportFeedbackActions } from './report-feedback-actions';
import { ReportQuickSurvey } from './report-quick-survey';

export function ParentReportPanel({
  runtime,
  afterReadingPath,
}: {
  runtime: OneStoryRuntime;
  /** 완주 화면과 같은 활동 허용 조건·수업/학생 정보를 사용한다. */
  afterReadingPath: string | null;
}) {
  const {
    isWide,
    parentReport,
    openCompletionSurvey,
    openCompletionSurveyWith,
    leaveStory,
    restartStory,
    storyPackage,
    liveTurns,
    completedRecordId,
    childName,
    questionOutcomes,
    isClassLesson,
    sessionCode,
  } = runtime;
  const { state: authState } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const trial = useTrialSession();
  const trialResults = useSyncExternalStore(trial?.subscribe ?? noSubscribe, () => JSON.stringify(trial?.results() ?? []));
  const trialActivities = (JSON.parse(trialResults) as TrialResult[]).flatMap(row => toReadingActivity(row) ?? []);
  const token = authState.status === 'authenticated' ? authState.token : null;
  // 방금 저장한 기록을 받아 와 서버 분석(관심·대화 카드)과 이어 읽기 전 대화까지 채운다(Q-39).
  const { detail, retry, reload, loadError } = useCompletionDetail(token, completedRecordId);
  const turns = detail?.turns && detail.turns.length > 0 ? detail.turns : liveTurns.length ? liveTurns : (trial?.turns as PlayTurn[] | undefined) ?? [];
  const savedActivities = useReadingActivitiesState(token, authState.status === 'authenticated' ? authState.user.role : null, detail);
  const activities = trial ? trialActivities : savedActivities.activities;
  // 로그인하지 않은 데모는 서버 분석이 없다 - 기다리는 표시 대신 생략으로 보여 준다.
  const analysis = token
    ? (detail?.analysis ?? null)
    : { status: 'SKIPPED' as const, observations: [], cards: [], commonScenes: [] };
  const isTutor = authState.status === 'authenticated' && authState.user.role === 'TUTOR';
  // 로그인 회차는 기록이 저장돼 id가 생긴 뒤에 열람을 남긴다(기록 id로 회차와 잇기 위해).
  const trackReportAction = useReportTracking({
    kind: detail?.sessionKind ?? (isClassLesson ? 'CLASS' : 'HOME'),
    source: 'live',
    completionId: completedRecordId,
    viewerRole: authState.status === 'authenticated' ? authState.user.role : 'GUEST',
    ready: !token || Boolean(completedRecordId),
  });

  const cover = useStoryCover(storyPackage);
  // 무료체험 03 시안 제목 - 리포트 탭 상세와 같이 날짜를 붙인다. 저장 전이면 오늘 날짜다.
  const readDate = detail?.completedAt ? new Date(detail.completedAt) : new Date();
  const heading = `${readDate.getMonth() + 1}월 ${readDate.getDate()}일 독서 리포트`;

  // 리포트 탭과 같은 머리 카드 - 같은 리포트라 다시 볼 곳을 알려 준다(10/24 대표 QA).
  const reportsNote = token
    ? `이 ${isClassLesson ? '수업 기록' : '리포트'}은 '리포트' 탭에서 다시 볼 수 있어요.`
    : "가입하면 읽은 기록을 '리포트' 탭에 모아 볼 수 있어요.";
  const readAgain = (
    <ActionButton
      variant="secondaryFull"
      label="같은 이야기 다시 읽기"
      onPress={() => {
        trackReportAction('reread_click');
        void restartStory();
      }}
    />
  );
  const afterReadingAction = afterReadingPath ? (
    <ActionButton
      variant="primary"
      // 독서 후 활동을 하고 돌아온 리포트와 완주만 한 리포트의 하단 구성을 똑같이 둔다(12/07 QA).
      label="독서 후 활동 하러 가기"
      onPress={() => navigate(afterReadingPath, { state: location.state })}
    />
  ) : null;
  // 가입 전 체험(/demo, 랜딩 무료 체험)은 잠금 스위치(GUEST_REPORT_LOCK)가 켜져 있을 때 리포트 상세를 잠근다. 관심과 생각, 대화 카드, 장면 대화 전체는
  // 가입하면 볼 수 있다고 알리고 여기서 가입·로그인으로 잇는다. 반 수업은 해당 없다.
  const guestLock =
    GUEST_REPORT_LOCK && !token && !isClassLesson ? (
      <View style={panel.locked}>
        <Text style={panel.lockedTitle}>가입하면 리포트를 모두 볼 수 있어요</Text>
        <Text style={panel.lockedBody}>
          아이가 한 말을 바탕으로 관심과 생각을 정리하고, 집에서 이어 갈 대화 카드를 만들어 드려요. 장면마다 나눈 대화도
          전부 볼 수 있어요. 방금 읽은 기록은 가입하면 그대로 옮겨져요.
        </Text>
        <View style={[panel.actions, isWide && panel.actionsWide]}>
          <View style={panel.action}>
            <ActionButton
              variant="primary"
              label="회원가입하고 리포트 보기"
              onPress={() => {
                trackReportAction('signup_click');
                navigate(TRIAL_SIGNUP_PATH);
              }}
            />
          </View>
          <View style={panel.action}>
            <ActionButton
              variant="secondaryFull"
              size="lg"
              label="로그인"
              onPress={() => {
                trackReportAction('login_click');
                navigate(TRIAL_LOGIN_PATH);
              }}
            />
          </View>
        </View>
      </View>
    ) : undefined;

  const reportData = {
    sessionKind: detail?.sessionKind ?? (isClassLesson ? 'CLASS' : 'HOME'),
    childName,
    className: detail?.className,
    completedAt: detail?.completedAt ?? null,
    endStatus: 'COMPLETED',
    readFromSceneId: detail?.readFromSceneId ?? storyPackage.presentation.scenes[0]?.id,
    readThroughSceneId: detail?.readThroughSceneId ?? storyPackage.manifest.endingSceneId,
    turns,
    outcomes: detail?.outcomes ?? questionOutcomes,
    turnsAvailable: detail?.turnsAvailable ?? true,
    analysis,
    teacherNote: detail?.teacherNote,
    durationSeconds: detail?.durationSeconds ?? parentReport.durationSeconds,
  } as const;
  const activityStatus = trial ? 'ready' : token && !detail ? 'loading' : savedActivities.status;
  const loadFailure = token && completedRecordId && !detail && loadError ? <View style={{ gap: 12 }}>
    <Text accessibilityLiveRegion="polite">저장된 리포트와 활동 기록을 불러오지 못했어요. 다시 확인해 주세요.</Text>
    <ActionButton variant="secondary" label="리포트 다시 불러오기" onPress={reload} />
  </View> : null;
  const signup = () => {
    trackReportAction('signup_click');
    navigate(TRIAL_SIGNUP_PATH);
  };
  const login = () => {
    trackReportAction('login_click');
    navigate(TRIAL_LOGIN_PATH);
  };

  // 반 수업 기록(선생님 화면)은 기존 수업 기록 양식을 그대로 쓴다.
  if (isClassLesson) {
    return (
      <View style={[styles.parentReportContent, panel.column]}>
        <ReportHeader
          kindLabel="반 수업 리포트"
          title={storyPackage.manifest.title}
          description="반 친구들이 함께 읽은 수업이에요."
          note={reportsNote}
        />
        <ReportBody
          summary={parentReport}
          activities={activities}
          activityStatus={activityStatus}
          onRetryActivities={savedActivities.retry}
          activityAction={afterReadingAction}
          storyPackage={storyPackage}
          isWide={isWide}
          view="teacher"
          data={reportData}
          onRetryAnalysis={() => void retry()}
          onAction={trackReportAction}
          readAgainSlot={readAgain}
          teacherNoteSlot={
            isTutor && token && completedRecordId ? (
              <TeacherNoteEditor
                token={token}
                completionId={completedRecordId}
                initial={detail?.teacherNote}
                onSaved={() => trackReportAction('teacher_note_saved')}
              />
            ) : (
              <Text style={styles.reportPanelDescription}>기록이 저장되면 여기서 메모를 남길 수 있어요.</Text>
            )
          }
        />
        {loadFailure}
        <ReportFeedbackActions onReview={openCompletionSurvey} onFinish={leaveStory} />
        <SessionCodeNote code={sessionCode} />
      </View>
    );
  }

  // TR-06 체험 리포트 - 가입 전에는 사이드바 상자에서 가입·후기·로그인·마치기로 잇는다(예전 하단 안내와 같은 동작).
  const sideBox = token ? (
    <ReportSideBox title="리포트 탭에 보관했어요" body={reportsNote} saved>
      <ReportSideButton label="1분 후기 남기기" kind="outline" onPress={openCompletionSurvey} />
      <ReportSideLinks links={[{ label: '마치기', onPress: leaveStory }]} />
    </ReportSideBox>
  ) : (
    <ReportSideBox tone="brand" title="이 리포트는 체험 기록이에요" body="가입하면 리포트와 활동 결과물을 아이의 독서 기록에 저장할 수 있어요.">
      <ReportSideChips labels={savedRecordChips(activities)} />
      <View style={panel.sideActions}>
        <ReportSideButton label="가입하고 기록 저장하기" kind="white" onPress={signup} />
        <ReportSideButton label="1분 후기 남기기" kind="outlineWhite" onPress={openCompletionSurvey} />
      </View>
      <ReportSideLinks tone="brand" links={[{ label: '로그인', onPress: login, strong: true }, { label: '나중에 할게요', onPress: leaveStory }]} />
    </ReportSideBox>
  );
  // 05 · 1분 후기 - 이 이야기 후기를 이미 보냈으면 다시 묻지 않는다.
  const quickSurvey = hasSubmittedSurvey(storyPackage.storyId) ? null : (
    <ReportQuickSurvey onPick={openCompletionSurveyWith} onOpen={openCompletionSurvey} />
  );

  return (
    <View style={[styles.parentReportContent, panel.document]}>
      <ReportDocument
        variant={token ? 'saved' : 'trial'}
        kindChip={token ? '우리 아이 리포트' : '체험 리포트'}
        heading={heading}
        data={reportData}
        storyPackage={storyPackage}
        summary={parentReport}
        cover={cover}
        activities={activities}
        activityStatus={activityStatus}
        onRetryActivities={savedActivities.retry}
        activityAction={afterReadingAction}
        onAction={trackReportAction}
        onRetryAnalysis={() => void retry()}
        lockedSlot={guestLock}
        sideBox={sideBox}
        footer={
          <View style={panel.footer}>
            {quickSurvey}
            {/* 가입 때 소식 받기를 건너뛴 고객에게 다 읽은 직후 한 번 더 묻는다(12-19). */}
            {token && authState.status === 'authenticated' ? (
              <StoryEndMarketingOptIn token={token} userId={authState.user.id} role={authState.user.role} />
            ) : null}
            {loadFailure}
            {readAgain}
            <SessionCodeNote code={sessionCode} />
          </View>
        }
      />
    </View>
  );
}

const noSubscribe = () => () => {};

/** 가입하면 옮겨질 기록 - 리포트 1개와 오늘 한 활동 결과물(같은 활동은 묶어 센다). */
const SAVED_ACTIVITY_NAME: Record<ReadingActivity['activityType'], string> = {
  PRE_READING: '읽기 전 대화',
  REPORTER: '기자단 기사',
  AUTHOR: '동화 장면',
  ROBOT: '로봇 설계도',
};
/** 헨젤과 그레텔 집 짓기는 로봇 활동으로 저장되지만 이름은 집 설계도다(QA 12-18). */
const savedActivityName = (activity: ReadingActivity) => (activity.house ? '집 설계도' : SAVED_ACTIVITY_NAME[activity.activityType]);
function savedRecordChips(activities: ReadingActivity[]): string[] {
  const counts = new Map<string, number>();
  for (const activity of activities) counts.set(savedActivityName(activity), (counts.get(savedActivityName(activity)) ?? 0) + 1);
  return ['+ 독서 리포트 1개', ...[...counts].map(([name, count]) => `+ ${name} ${count}개`)];
}

const panel = StyleSheet.create({
  // 리포트 탭(ReportHistoryDetailPage)과 같은 폭 - 넓은 화면에서 카드가 화면 끝까지 늘어나지 않게.
  column: { maxWidth: 1040, alignSelf: 'center' },
  // 체험 리포트(TR-06) - 사이드바 360 + 본문. 1920 화면에서 시안 폭(1636)에 맞춘다.
  document: { maxWidth: 1640, alignSelf: 'center' },
  footer: { gap: 16 },
  sideActions: { gap: 8, paddingTop: 4 },
  actions: { gap: 8 },
  actionsWide: { flexDirection: 'row' },
  action: { flex: 1 },
  // 체험 리포트 03·04 자리 - 가입하면 볼 수 있는 분석 안내.
  locked: {
    gap: 12,
    padding: 24,
    borderRadius: 24,
    backgroundColor: RP.purple50,
  },
  lockedTitle: { color: RP.neutral900, fontSize: 20, lineHeight: 30, fontWeight: '700' },
  lockedBody: { color: RP.neutral700, fontSize: 16, lineHeight: 24 },
});
