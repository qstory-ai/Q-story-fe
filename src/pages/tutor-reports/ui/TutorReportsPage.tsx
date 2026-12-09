import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useNavigate, useLocation } from 'react-router-dom';

import { AppNavShell, EmptyState, ErrorState, LoadingState } from '@/shared/ui';
import { messageForError } from '@/shared/api';
import { TUTOR_PATHS, dashboardNavItems, reportDetailPath, useAuth, useRoleGuard } from '@/entities/auth';
import { listStories } from '@/entities/story';
import {
  ReportListCard,
  ReportListChip,
  ReportListExtra,
  ReportListHead,
  ReportListNote,
  ReportListRow,
  formatReportDuration,
  selectReadingActivities,
  type ActivitySource,
} from '@/widgets/session-report';
import { listTutorStoryActivities } from '@/entities/story-activity';
import {
  listTutorStudents,
  listTutorStudentCompletions,
  type TutorStudent,
} from '@/entities/tutor';
import { EXITED_BADGE_LABEL, isExitedSession, type StoryCompletionSummary } from '@/entities/story-completion';

type StudentsLoad =
  | { status: 'loading' }
  | { status: 'ready'; students: TutorStudent[] }
  | { status: 'error'; message: string };

type StudentSessions = {
  student: TutorStudent;
  loading: boolean;
  completions: StoryCompletionSummary[];
  error?: string;
};

/**
 * IA 선생님 "[4] 리포트" 화면. 학생 하나당 카드 하나를 두고, 그 안에서 세션 목록을 최신순으로
 * 나열한다. 세션 카드 탭 → 기존 ReportHistoryDetailPage("/reports/:completionId")로 이동해
 * 부모용 리포트와 같은 시각화를 재사용한다(BE의 getStoryCompletion이 TUTOR도 이미 허용).
 *
 * <p>"부모에게 리포트 전송"은 IA의 명시적 액션처럼 보이지만, 현재 BE는 튜터가 완주 세션을
 * 저장하면 linkedParentUser에게 자동으로 노출되도록 이미 설계돼 있어(listParentTutorReports)
 * 별도 전송 버튼이 없다. 학생별로 부모 연결 상태 뱃지로 그 사실을 대신 보여 준다 -
 * "부모 연결됨"이면 자동 전달됨, "연결 대기"면 부모가 초대를 수락하기 전이라 아직 안 보임.
 */
export function TutorReportsPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { state } = useAuth();
  const { width } = useWindowDimensions();
  const [studentsLoad, setStudentsLoad] = useState<StudentsLoad>({ status: 'loading' });
  const [sessionsByStudent, setSessionsByStudent] = useState<Record<string, StudentSessions>>({});
  const [titleByStoryId, setTitleByStoryId] = useState<Record<string, string>>({});
  const [reloadKey, setReloadKey] = useState(0);

  useRoleGuard(navigate, ['TUTOR']);

  const token = state.status === 'authenticated' ? state.token : null;

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    Promise.all([listTutorStudents(token), listStories().catch(() => [])])
      .then(([students, stories]) => {
        if (cancelled) return;
        setStudentsLoad({ status: 'ready', students });
        setTitleByStoryId(Object.fromEntries(stories.map((story) => [story.storyId, story.title])));
      })
      .catch((failure: unknown) => {
        if (cancelled) return;
        setStudentsLoad({
          status: 'error',
          message: messageForError(failure, '학생 목록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'),
        });
      });
    return () => {
      cancelled = true;
    };
  }, [token, reloadKey]);

  // 학생별 세션 목록은 학생 목록 확정 후 병렬로 페치 - 한 학생의 실패가 다른 학생을 막지 않게
  // 각 카드가 자기 로딩/에러 상태를 갖는다. 초기 loading 표시는 아래 orderedSections에서
  // "없으면 loading으로 채우는" 파생 로직으로 처리하므로 여기서는 setState를 부르지 않는다.
  useEffect(() => {
    if (!token) return;
    if (studentsLoad.status !== 'ready') return;
    let cancelled = false;
    for (const student of studentsLoad.students) {
      listTutorStudentCompletions(token, student.id)
        .then((completions) => {
          if (cancelled) return;
          setSessionsByStudent((prev) => ({
            ...prev,
            [student.id]: { student, loading: false, completions },
          }));
        })
        .catch((failure: unknown) => {
          if (cancelled) return;
          const message = messageForError(failure, '이 학생의 세션을 불러오지 못했어요.');
          setSessionsByStudent((prev) => ({
            ...prev,
            [student.id]: { student, loading: false, completions: [], error: message },
          }));
        });
    }
    return () => {
      cancelled = true;
    };
  }, [token, studentsLoad]);

  // 세션 행에 그 회차와 이어진 읽기 전 · 읽은 뒤 활동 이름을 붙이려고, 나온 이야기마다 선생님 활동 기록을 한 번씩 읽는다.
  const storyIds = useMemo(
    () => [...new Set(Object.values(sessionsByStudent).flatMap((section) => section.completions.map((completion) => completion.storyId)))].sort(),
    [sessionsByStudent],
  );
  const [activitiesByStory, setActivitiesByStory] = useState<Record<string, ActivitySource[]>>({});
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    for (const storyId of storyIds) {
      listTutorStoryActivities(token, storyId)
        .then((rows) => {
          if (!cancelled) setActivitiesByStory((prev) => ({ ...prev, [storyId]: rows }));
        })
        .catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, [token, storyIds]);

  const orderedSections = useMemo(() => {
    if (studentsLoad.status !== 'ready') return [] as StudentSessions[];
    return studentsLoad.students.map(
      (student) => sessionsByStudent[student.id] ?? { student, loading: true, completions: [] },
    );
  }, [studentsLoad, sessionsByStudent]);

  if (state.status !== 'authenticated') return null;

  return (
    <AppNavShell tone="warm" items={dashboardNavItems(state.user, navigate, pathname)} onBack={() => navigate('/tutor')}>
      <View style={[styles.content, width < 640 && styles.contentNarrow]}>
        <ReportListHead
          chip="선생님 리포트"
          title="수업 리포트"
          subtitle="학생 별로 완주한 세션을 확인할 수 있어요. 보호자 연결이 완료된 학생은 보호자 앱에 자동으로 전달돼요."
        />

        {studentsLoad.status === 'loading' && <LoadingState label="학생 목록을 불러오는 중이에요…" />}

        {studentsLoad.status === 'error' && (
          <ErrorState message={studentsLoad.message} onRetry={() => setReloadKey((n) => n + 1)} />
        )}

        {studentsLoad.status === 'ready' && studentsLoad.students.length === 0 && (
          <EmptyState
            title="반에 들어온 학생이 아직 없어요"
            body="반 초대 링크를 보내면 보호자가 아이를 연결할 때 학생이 생겨요."
            cta={{ label: '반·학생으로 가기', onPress: () => navigate(TUTOR_PATHS.classes) }}
          />
        )}

        {orderedSections.map((section) => (
          <StudentSection
            key={section.student.id}
            section={section}
            titleByStoryId={titleByStoryId}
            activitiesByStory={activitiesByStory}
            onOpen={(completionId) => navigate(reportDetailPath(completionId))}
          />
        ))}
      </View>
    </AppNavShell>
  );
}

/* -------------------------------------------------------------- inner */

function StudentSection({
  section,
  titleByStoryId,
  activitiesByStory,
  onOpen,
}: {
  section: StudentSessions;
  titleByStoryId: Record<string, string>;
  activitiesByStory: Record<string, ActivitySource[]>;
  onOpen: (completionId: string) => void;
}) {
  const isLinked = section.student.status === 'CONFIRMED' && section.student.linkedParentUserId;
  return (
    <ReportListCard
      title={section.student.name}
      subtitle={`${section.student.ageBand}${section.student.classType ? ` · ${section.student.classType}` : ''}`}
      right={
        <ReportListChip
          label={isLinked ? '보호자 연결됨 · 자동 전달' : '보호자 연결 대기'}
          tone={isLinked ? 'green' : 'neutral'}
          icon={isLinked ? 'check' : 'clock'}
        />
      }
    >
      {section.loading ? (
        <ReportListNote text="세션을 불러오는 중이에요…" />
      ) : section.error ? (
        <ReportListNote text={section.error} tone="error" />
      ) : section.completions.length === 0 ? (
        <ReportListNote text="아직 이 학생과의 완주 세션이 없어요." />
      ) : (
        section.completions.map((completion) => (
          // 역할(button)과 접근성 이름은 예전 행 그대로 둔다.
          <ReportListRow
            key={completion.id}
            role="button"
            accessibilityLabel={`${titleByStoryId[completion.storyId] ?? completion.storyId} 리포트 열기`}
            onPress={() => onOpen(completion.id)}
            title={titleByStoryId[completion.storyId] ?? completion.storyId}
            meta={`${formatCompletedAt(completion.completedAt)} · ${formatReportDuration(completion.durationSeconds)}${completion.className ? ` · ${completion.className}` : ''}`}
            extra={<ActivityLine completion={completion} sources={activitiesByStory[completion.storyId]} studentId={section.student.id} />}
            chips={isExitedSession(completion) ? <ReportListChip label={EXITED_BADGE_LABEL} tone="orange" /> : null}
          />
        ))
      )}
    </ReportListCard>
  );
}

/**
 * 이 회차에서 한 읽기 전 · 읽은 뒤 활동 이름. 학생 카드 안의 줄이라 반 수업이어도 이 학생 것과 수업 전체 것만 센다.
 * 활동이 없으면 그리지 않는다.
 */
function ActivityLine({ completion, sources, studentId }: { completion: StoryCompletionSummary; sources?: ActivitySource[]; studentId: string }) {
  if (!sources?.length) return null;
  const labels = [...new Set(selectReadingActivities(sources, { ...completion, tutorStudentId: completion.tutorStudentId ?? studentId })
    .map((activity) => activity.label))];
  if (!labels.length) return null;
  return <ReportListExtra text={`활동 · ${labels.join(', ')}`} />;
}

const COMPLETED_AT_FORMAT = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });

function formatCompletedAt(iso: string) {
  return COMPLETED_AT_FORMAT.format(new Date(iso));
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    width: '100%',
    maxWidth: 1200,
    alignSelf: 'center',
    gap: 24,
    paddingHorizontal: 32,
    paddingTop: 24,
    paddingBottom: 48,
  },
  contentNarrow: { paddingHorizontal: 16, gap: 16 },
});
