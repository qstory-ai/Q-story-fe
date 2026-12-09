import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';

import { AppNavShell, ErrorState, LoadingState } from '@/shared/ui';
import { messageForError } from '@/shared/api';
import { ORGANIZATION_PATHS, dashboardNavItems, useDirectorSession } from '@/entities/auth';
import {
  listOrganizationTutorLessons,
  listOrganizationTutorStudents,
  listOrganizationTutors,
  type OrganizationTutorLink,
} from '@/entities/organization-tutor';
import type { Lesson } from '@/entities/lesson';
import type { TutorStudent } from '@/entities/tutor';
import { teacherTitle } from '@/shared/lib';
import { OrgCard, OrgCardHeading, OrgChip, OrgColumns, OrgEmpty, OrgHeader, OrgList, OrgPage, OrgRow, type OrgChipTone } from '@/widgets/org-console';

type Load =
  | { status: 'loading' }
  | { status: 'ready'; tutor: OrganizationTutorLink | null; students: TutorStudent[]; lessons: Lesson[] }
  | { status: 'error'; message: string };

const STUDENT_STATUS_LABEL: Record<TutorStudent['status'], string> = {
  PENDING_PARENT: '보호자 연결 대기',
  CONFIRMED: '보호자 연결됨',
};

const LESSON_STATUS_LABEL: Record<Lesson['status'], string> = {
  SCHEDULED: '예정',
  IN_PROGRESS: '진행 중',
  COMPLETED: '완료',
};

/**
 * 기관 관리자 > 선생님 관리 > 선생님 상세. 제품 결정대로 소속 선생님이 맡은 학생·수업을 "전부" 읽기
 * 전용으로 보여 준다(GET /v1/organizations/{org}/tutors/{tutor}/students, /lessons). 편집·시작은
 * 선생님 계정에서만 할 수 있다.
 */
export function OrganizationTutorDetailPage() {
  const { tutorId } = useParams<{ tutorId: string }>();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const director = useDirectorSession(navigate);
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [reloadKey, setReloadKey] = useState(0);

  const token = director?.token ?? null;
  const organizationId = director?.organizationId ?? null;

  useEffect(() => {
    if (!token || !organizationId || !tutorId) return;
    let cancelled = false;
    Promise.all([
      listOrganizationTutors(token, organizationId),
      listOrganizationTutorStudents(token, organizationId, tutorId),
      listOrganizationTutorLessons(token, organizationId, tutorId),
    ])
      .then(([tutors, students, lessons]) => {
        if (cancelled) return;
        setLoad({
          status: 'ready',
          tutor: tutors.find((link) => link.tutorId === tutorId) ?? null,
          students,
          lessons,
        });
      })
      .catch((failure: unknown) => {
        if (cancelled) return;
        setLoad({ status: 'error', message: messageForError(failure, '선생님 정보를 불러오지 못했어요.') });
      });
    return () => {
      cancelled = true;
    };
  }, [token, organizationId, tutorId, reloadKey]);

  const upcomingLessons = useMemo(
    () => (load.status === 'ready' ? load.lessons.filter((lesson) => lesson.status !== 'COMPLETED') : []),
    [load],
  );
  const completedLessons = useMemo(
    () => (load.status === 'ready' ? load.lessons.filter((lesson) => lesson.status === 'COMPLETED') : []),
    [load],
  );

  if (!director) return null;

  // 관리자용 수업 상세 화면은 없다 - 반 수업이면 그 반 상세(이 반의 리포트)로 보낸다.
  const openClass = (classId: string) => navigate(ORGANIZATION_PATHS.classDetail(classId));

  const goTutors = () => navigate('/organization/tutors');

  return (
    <AppNavShell tone="console" items={dashboardNavItems(director.user, navigate, pathname)} onBack={goTutors}>
      <OrgPage>
        {load.status === 'loading' ? (
          <LoadingState label="선생님 정보를 불러오는 중이에요…" />
        ) : load.status === 'error' ? (
          <ErrorState message={load.message} onRetry={() => setReloadKey((n) => n + 1)} />
        ) : (
          <>
            <OrgHeader
              eyebrow="선생님 관리"
              title={load.tutor ? `${teacherTitle(load.tutor.tutorDisplayName)}` : '선생님'}
              subtitle={`${load.tutor?.tutorEmail ? `${load.tutor.tutorEmail} · ` : ''}학생 ${load.students.length}명 · 수업 ${load.lessons.length}개`}
              right={<OrgChip icon="lock" tone="neutral" label="읽기 전용" />}
            />

            <OrgColumns
              sideWidth={520}
              main={
                <OrgCard>
                  <OrgCardHeading number={1} title="맡고 있는 학생" right={<OrgChip label={`${load.students.length}명`} />} />
                  {load.students.length === 0 ? (
                    <OrgEmpty text="아직 등록한 학생이 없어요." />
                  ) : (
                    <OrgList>
                      {load.students.map((student) => {
                        // 반에 속한 학생만 관리자 학생 상세(/organization/classes/:classId/students/:id)가 있다.
                        const classId = student.classGroupId;
                        return (
                          <OrgRow
                            key={student.id}
                            icon="user"
                            title={`${student.name} · ${student.ageBand}`}
                            meta={`${
                              student.lessonType === 'CLASS'
                                ? `반 수업${student.classGroupName ? ` · ${student.classGroupName}` : ''}`
                                : '개인 레슨'
                            }${student.classType ? ` · ${student.classType}` : ''}`}
                            trailing={
                              <OrgChip
                                label={STUDENT_STATUS_LABEL[student.status]}
                                tone={student.status === 'CONFIRMED' ? 'success' : 'neutral'}
                                icon={student.status === 'CONFIRMED' ? 'check' : undefined}
                              />
                            }
                            accessibilityLabel={classId ? `${student.name} 학생 상세 열기` : undefined}
                            onPress={classId ? () => navigate(ORGANIZATION_PATHS.student(classId, student.id)) : undefined}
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
                    <OrgCardHeading number={2} title="예정·진행 중 수업" />
                    {upcomingLessons.length === 0 ? (
                      <OrgEmpty text="예정된 수업이 없어요." />
                    ) : (
                      <OrgList>
                        {upcomingLessons.map((lesson) => <LessonRow key={lesson.id} lesson={lesson} onOpenClass={openClass} />)}
                      </OrgList>
                    )}
                  </OrgCard>

                  {completedLessons.length > 0 ? (
                    <OrgCard>
                      <OrgCardHeading number={3} title="완료한 수업" />
                      <OrgList>
                        {completedLessons.map((lesson) => <LessonRow key={lesson.id} lesson={lesson} onOpenClass={openClass} />)}
                      </OrgList>
                    </OrgCard>
                  ) : null}
                </>
              }
            />
          </>
        )}
      </OrgPage>
    </AppNavShell>
  );
}

const LESSON_STATUS_TONE: Record<Lesson['status'], OrgChipTone> = {
  SCHEDULED: 'brand',
  IN_PROGRESS: 'warning',
  COMPLETED: 'neutral',
};

function LessonRow({ lesson, onOpenClass }: { lesson: Lesson; onOpenClass: (classId: string) => void }) {
  const classId = lesson.classGroupId;
  return (
    <OrgRow
      icon="calendarDays"
      title={lesson.name}
      meta={`${lesson.scheduledAt ? formatDateTime(lesson.scheduledAt) : '일정 미정'}${
        lesson.classGroupName ? ` · ${lesson.classGroupName}` : ''
      } · 학생 ${lesson.students.length}명${lesson.storyIds.length > 0 ? ` · 이야기 ${lesson.storyIds.length}편` : ''}`}
      trailing={<OrgChip label={LESSON_STATUS_LABEL[lesson.status]} tone={LESSON_STATUS_TONE[lesson.status]} />}
      accessibilityLabel={classId ? `${lesson.name} 수업의 반 열기` : undefined}
      onPress={classId ? () => onOpenClass(classId) : undefined}
    />
  );
}

function formatDateTime(iso: string) {
  return new Intl.DateTimeFormat('ko-KR', {
    month: 'long',
    day: 'numeric',
    weekday: 'short',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso));
}
