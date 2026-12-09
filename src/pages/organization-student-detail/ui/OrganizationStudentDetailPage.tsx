import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

import { AppNavShell, ErrorState, LoadingState } from '@/shared/ui';
import { messageForError } from '@/shared/api';
import { useBackOr } from '@/shared/lib';
import {
  ORGANIZATION_PATHS,
  dashboardNavItems,
  fetchClass,
  listClassStudentReports,
  listClassStudents,
  reportDetailPath,
  useDirectorSession,
  type ClassStudentReport,
  type ClassStudentResponse,
} from '@/entities/auth';
import { listStories, type StoryCatalogEntry } from '@/entities/story';
import { formatReportDuration } from '@/widgets/session-report';
import { sessionKindLabel } from '@/features/student-reports';
import { classHistoryRows, listStudentClassHistory, pastMemberLabel, type ClassHistoryRow } from '@/entities/class-lifecycle';
import {
  OrgCard,
  OrgCardHeading,
  OrgChip,
  OrgColumns,
  OrgEmpty,
  OrgHeader,
  OrgInfoNote,
  OrgList,
  OrgPage,
  OrgRow,
} from '@/widgets/org-console';

type LoadState =
  | { requestKey: string; status: 'loading' }
  | {
      requestKey: string;
      status: 'ready';
      className: string;
      student: ClassStudentResponse;
      reports: ClassStudentReport[];
      titleByStoryId: Record<string, string>;
    }
  | { requestKey: string; status: 'error'; message: string };

/**
 * 관리자의 학생 상세(/organization/classes/:classId/students/:studentId) - 보호자 연결 상태와 이 학생이 참여한
 * 수업 리포트. 담임이 바뀐 반이면 지난 담임의 기록도 함께 보이고, 줄마다 진행한 선생님 이름이 붙는다.
 * 반을 옮기거나 수료한 학생도 지난 반에서 열 수 있다(includePast) - 반 이력과 모든 반의 리포트(줄마다 그때 반 이름)를 보여 준다.
 */
export function OrganizationStudentDetailPage() {
  const { classId, studentId } = useParams<{ classId: string; studentId: string }>();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const director = useDirectorSession(navigate);
  const goBack = useBackOr(classId ? ORGANIZATION_PATHS.classDetail(classId) : ORGANIZATION_PATHS.classes);
  const [attempt, setAttempt] = useState(0);
  const requestKey = `${classId ?? ''}:${studentId ?? ''}:${attempt}`;
  const [load, setLoad] = useState<LoadState>({ requestKey, status: 'loading' });
  const token = director?.token ?? null;

  useEffect(() => {
    if (!token || !classId || !studentId) return;
    let cancelled = false;
    Promise.all([
      fetchClass(token, classId),
      listClassStudents(token, classId, { includePast: true }),
      listClassStudentReports(token, classId, studentId),
      listStories().catch(() => [] as StoryCatalogEntry[]),
    ])
      .then(([classGroup, students, reports, stories]) => {
        if (cancelled) return;
        const student = students.find((entry) => entry.id === studentId);
        if (!student) {
          setLoad({ requestKey, status: 'error', message: '이 반에서 학생을 찾을 수 없어요.' });
          return;
        }
        setLoad({
          requestKey,
          status: 'ready',
          className: classGroup.name,
          student,
          reports,
          titleByStoryId: Object.fromEntries(stories.map((story) => [story.storyId, story.title])),
        });
      })
      .catch((failure: unknown) => {
        if (!cancelled) {
          setLoad({ requestKey, status: 'error', message: messageForError(failure, '학생 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.') });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token, classId, studentId, requestKey]);

  if (!director) return null;
  const effective: LoadState = load.requestKey === requestKey ? load : { requestKey, status: 'loading' };

  return (
    <AppNavShell tone="console" items={dashboardNavItems(director.user, navigate, pathname)} onBack={goBack}>
      <OrgPage>
        {effective.status === 'loading' && <LoadingState label="학생 정보를 불러오는 중이에요…" />}
        {effective.status === 'error' && (
          <ErrorState message={effective.message} onRetry={() => setAttempt((n) => n + 1)} />
        )}
        {effective.status === 'ready' && (
          <>
            <OrgHeader
              eyebrow={effective.className}
              title={effective.student.name}
              subtitle={effective.student.ageBand}
              right={
                effective.student.endedAt ? (
                  <OrgChip label={pastMemberLabel(effective.student)} tone="neutral" />
                ) : (
                  <OrgChip
                    label={effective.student.status === 'CONFIRMED' ? '연결됨' : '보호자 연결 대기'}
                    tone={effective.student.status === 'CONFIRMED' ? 'success' : 'warning'}
                    icon={effective.student.status === 'CONFIRMED' ? 'check' : undefined}
                  />
                )
              }
            />

            <OrgColumns
              sideWidth={480}
              main={
                <OrgCard>
                  <OrgCardHeading number={1} title="리포트" right={<OrgChip label={`${effective.reports.length}개`} />} />
                  {effective.reports.length === 0 ? (
                    <OrgEmpty text="아직 이 학생이 참여한 수업 리포트가 없어요." />
                  ) : (
                    <OrgList>
                      {effective.reports.map((report) => {
                        const title = effective.titleByStoryId[report.storyId] ?? report.storyId;
                        return (
                          <OrgRow
                            key={report.id}
                            icon="report"
                            title={title}
                            meta={[
                              formatCompletedAt(report.completedAt),
                              // 그때 반 이름 - 반을 옮겼거나 이름을 바꿨어도 기록 당시 반.
                              ...(report.className ? [report.className] : []),
                              formatReportDuration(report.durationSeconds),
                              sessionKindLabel(report.sessionKind),
                              `${report.tutorDisplayName} 선생님`,
                            ].join(' · ')}
                            accessibilityLabel={`${title} 리포트 열기`}
                            onPress={() => navigate(reportDetailPath(report.id))}
                          />
                        );
                      })}
                    </OrgList>
                  )}
                </OrgCard>
              }
              side={
                <>
                  <OrgCard>
                    <OrgCardHeading icon="users" title="보호자" />
                    {effective.student.parentDisplayName ? (
                      <OrgRow
                        icon="user"
                        title={`보호자 ${effective.student.parentDisplayName}`}
                        meta={effective.student.parentEmail ?? null}
                      />
                    ) : (
                      <OrgEmpty text="아직 보호자가 반 초대 링크로 들어오지 않았어요." />
                    )}
                  </OrgCard>
                  <ClassHistorySection token={director.token} studentId={effective.student.id} />
                </>
              }
            />
          </>
        )}
      </OrgPage>
    </AppNavShell>
  );
}

const COMPLETED_AT_FORMAT = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });

function formatCompletedAt(iso: string) {
  return COMPLETED_AT_FORMAT.format(new Date(iso));
}

type HistoryLoad = { key: string; status: 'loading' } | { key: string; status: 'ready'; rows: ClassHistoryRow[] } | { key: string; status: 'error' };

/**
 * 반 이력 - features/class-lifecycle의 ClassHistoryCard와 같은 동작(최신이 위, 403·404나 빈 이력이면 숨김)을
 * 새 스타일 카드로 그린다. ClassHistoryCard는 선생님 학생 상세도 쓰므로 고치지 않았다.
 */
function ClassHistorySection({ token, studentId }: { token: string; studentId: string }) {
  const key = studentId;
  const [load, setLoad] = useState<HistoryLoad>({ key, status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    listStudentClassHistory(token, studentId)
      .then((history) => {
        if (!cancelled) setLoad({ key, status: 'ready', rows: classHistoryRows(history) });
      })
      .catch(() => {
        if (!cancelled) setLoad({ key, status: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, [token, studentId, key]);

  const value: HistoryLoad = load.key === key ? load : { key, status: 'loading' };
  if (value.status === 'error') return null;
  if (value.status === 'ready' && value.rows.length === 0) return null;

  return (
    <OrgCard>
      <OrgCardHeading icon="graduationCap" title="반 이력" />
      {value.status === 'loading' ? <LoadingState compact label="반 이력을 불러오는 중이에요…" /> : null}
      {value.status === 'ready' ? (
        <>
          <OrgList>
            {value.rows.map((row) => (
              <OrgRow
                key={`${row.classId}:${row.period}`}
                icon="graduationCap"
                title={row.className}
                meta={row.note ? `${row.period} · ${row.note}` : row.period}
                selected={row.current}
                trailing={row.current ? <OrgChip label="지금 반" /> : row.archived ? <OrgChip label="지난 반" tone="neutral" /> : null}
              />
            ))}
          </OrgList>
          <OrgInfoNote text="반을 옮기거나 수료해도 지난 반의 수업 기록과 리포트는 리포트 목록에서 그대로 볼 수 있어요." />
        </>
      ) : null}
    </OrgCard>
  );
}
