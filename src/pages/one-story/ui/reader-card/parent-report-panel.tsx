import { useTrialSession } from '@/entities/trial-session';
import type { PlayTurn } from '@/entities/play-session';
import { ReadingActivities, toReadingActivity } from '@/widgets/session-report';
import { StyleSheet, Text, View } from 'react-native';
import { useLocation, useNavigate } from 'react-router-dom';

import { useAuth } from '@/entities/auth';
import { GUEST_REPORT_LOCK } from '@/shared/config';
import { ActionButton, storybookTheme } from '@/shared/ui';
import { SessionCodeNote } from '@/entities/play-session';
import {
  ReportContent,
  ReadingActivitiesSection,
  ReportHeader,
  SessionReport,
  TeacherNoteEditor,
  useCompletionDetail,
  useReportTracking,
} from '@/widgets/session-report';

import type { OneStoryRuntime } from '../../model';
import { styles } from '../styles';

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
  const trialActivities = trial?.results().flatMap(row => toReadingActivity(row) ?? []) ?? [];
  const token = authState.status === 'authenticated' ? authState.token : null;
  // 방금 저장한 기록을 받아 와 서버 분석(관심·대화 카드)과 이어 읽기 전 대화까지 채운다(Q-39).
  const { detail, retry, reload, loadError } = useCompletionDetail(token, completedRecordId);
  const turns = detail?.turns && detail.turns.length > 0 ? detail.turns : liveTurns.length ? liveTurns : (trial?.turns as PlayTurn[] | undefined) ?? [];
  const useSessionReport = turns.length > 0 || Boolean(detail?.turns);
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
                navigate('/signup?role=parent&next=/reports');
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
                navigate('/login');
              }}
            />
          </View>
        </View>
      </View>
    ) : undefined;

  return (
    <View style={[styles.parentReportContent, panel.column]}>
      <ReportHeader
        kindLabel={isClassLesson ? '반 수업 리포트' : '집에서 읽은 기록'}
        title={storyPackage.manifest.title}
        description={isClassLesson ? '반 친구들이 함께 읽은 수업이에요.' : '집에서 우리 아이와 함께 읽은 기록이에요.'}
        note={reportsNote}
      >
        {afterReadingAction}
      </ReportHeader>
      {trialActivities.length ? <ReadingActivities activities={trialActivities} audience="parent" /> : null}
      {useSessionReport ? (
        <SessionReport
          storyPackage={storyPackage}
          isWide={isWide}
          view={isClassLesson ? 'teacher' : 'home'}
          data={{
            sessionKind: detail?.sessionKind ?? (isClassLesson ? 'CLASS' : 'HOME'),
            childName,
            className: detail?.className,
            completedAt: detail?.completedAt ?? null,
            endStatus: 'COMPLETED',
            readFromSceneId: detail?.readFromSceneId ?? storyPackage.presentation.scenes[0]?.id,
            readThroughSceneId: detail?.readThroughSceneId ?? storyPackage.manifest.endingSceneId,
            turns,
            outcomes: questionOutcomes,
            analysis,
            teacherNote: detail?.teacherNote,
            durationSeconds: detail?.durationSeconds ?? parentReport.durationSeconds,
          }}
          onRetryAnalysis={() => void retry()}
          onAction={trackReportAction}
          readAgainSlot={readAgain}
          lockedAnalysisSlot={guestLock}
          teacherNoteSlot={
            isClassLesson && isTutor && token && completedRecordId ? (
              <TeacherNoteEditor
                token={token}
                completionId={completedRecordId}
                initial={detail?.teacherNote}
                onSaved={() => trackReportAction('teacher_note_saved')}
              />
            ) : isClassLesson ? (
              <Text style={styles.reportPanelDescription}>기록이 저장되면 여기서 메모를 남길 수 있어요.</Text>
            ) : undefined
          }
        />
      ) : (
        <ReportContent
          parentReport={parentReport}
          isWide={isWide}
          illustrationForAssetId={storyPackage.illustrationForAssetId}
          // 대화 기록이 없어 옛 리포트로 그릴 때도 가입 전 체험이면 상세 칸을 잠근다.
          lockedSlot={guestLock}
        />
      )}

      {token && detail ? <ReadingActivitiesSection token={token} role={authState.status === 'authenticated' ? authState.user.role : null} detail={detail} /> : null}
      {token && completedRecordId && !detail ? <View style={{ gap: 12 }}>
        <Text accessibilityLiveRegion="polite">{loadError ? '저장된 리포트와 활동 기록을 불러오지 못했어요. 다시 확인해 주세요.' : '저장된 리포트와 활동 기록을 불러오고 있어요…'}</Text>
        {loadError ? <ActionButton variant="secondary" label="리포트 다시 불러오기" onPress={reload} /> : null}
      </View> : null}
      {useSessionReport ? null : readAgain}
      {/* 기록을 끝까지 읽은 뒤에도 바로 활동으로 이어 갈 수 있게 한다. */}
      {afterReadingAction}
      {/* 후기와 나가기 - 머리 카드와 같은 흰 카드(예전 짙은 보라 상자는 리포트 탭과 달라 보였다). */}
      <ReportHeader
        kindLabel="1분이면 충분해요"
        title="방금 체험은 어떠셨나요?"
        description="좋았던 점과 불편했던 점을 남겨주시면 더 나은 이야기로 다듬는 데 바로 반영할게요."
      >
        <View style={[panel.actions, isWide && panel.actionsWide]}>
          <View style={panel.action}>
            <ActionButton variant="primary" label="1분 후기 남기기" onPress={openCompletionSurvey} />
          </View>
          <View style={panel.action}>
            {/* 로그인 안 한 데모는 데모 첫 화면이 아니라 메인 홈페이지(qstory.ai.kr)로 간다. */}
            <ActionButton variant="secondaryFull" size="lg" label="홈으로" onPress={leaveStory} />
          </View>
        </View>
        {/* 로그인하지 않은 체험은 리포트 끝에서 가입·로그인으로 이어 간다. 방금 읽은 기록은 가입 뒤 옮겨진다(SyncDemoCompletionOnAuth). */}
        {!token && !isClassLesson ? (
          <View style={[panel.actions, isWide && panel.actionsWide]}>
            <View style={panel.action}>
              <ActionButton
                variant="secondaryFull"
                size="lg"
                label="회원가입하고 기록 이어 보기"
                onPress={() => {
                  trackReportAction('signup_click');
                  navigate('/signup?role=parent&next=/reports');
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
                  navigate('/login');
                }}
              />
            </View>
          </View>
        ) : null}
      </ReportHeader>
      <SessionCodeNote code={sessionCode} />
    </View>
  );
}

const panel = StyleSheet.create({
  // 리포트 탭(ReportHistoryDetailPage)과 같은 폭 - 넓은 화면에서 카드가 화면 끝까지 늘어나지 않게.
  column: { maxWidth: 1040, alignSelf: 'center' },
  actions: { gap: 8 },
  actionsWide: { flexDirection: 'row' },
  action: { flex: 1 },
  // 데모 리포트 ④ 자리 - 로그인하면 볼 수 있는 분석 안내.
  locked: {
    gap: 10,
    padding: 16,
    borderRadius: storybookTheme.radius.card,
    borderWidth: 1,
    borderColor: storybookTheme.color.surfaceCardBorder,
    backgroundColor: storybookTheme.color.background,
  },
  lockedTitle: {
    color: storybookTheme.color.onCardTitle,
    fontSize: storybookTheme.type.md,
    lineHeight: 24,
    fontWeight: storybookTheme.type.weight.bold,
  },
  lockedBody: { color: storybookTheme.color.onCardBody, fontSize: storybookTheme.type.sm, lineHeight: 22 },
});
