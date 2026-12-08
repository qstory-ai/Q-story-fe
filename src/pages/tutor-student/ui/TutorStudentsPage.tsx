import { useEffect, useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { useNavigate, useLocation } from 'react-router-dom';

import { AppNavShell, ErrorState, LoadingState } from '@/shared/ui';
import { messageForError } from '@/shared/api';
import { TUTOR_PATHS, dashboardNavItems, useAuth, useRoleGuard } from '@/entities/auth';
import { listTutorClasses, listTutorStudents, type TutorClass, type TutorStudent } from '@/entities/tutor';
import { archivedOnLabel, formatLifecycleDate, listPastTutorClasses, type PastTutorClass } from '@/entities/class-lifecycle';
import {
  CardHeading,
  Chip,
  EmptyBlock,
  WorkspaceButton,
  WorkspaceCard,
  WorkspaceHeader,
  WorkspacePage,
  WorkspaceRow,
  useWorkspaceText,
} from '@/widgets/tutor-workspace';

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; students: TutorStudent[] }
  | { status: 'error'; message: string };

const STATUS_LABEL: Record<TutorStudent['status'], string> = {
  PENDING_PARENT: '보호자 연결 대기',
  CONFIRMED: '연결됨',
};

/**
 * 선생님 "반·학생" 탭(/tutor/classes). 선생님은 반 단위로만 일한다(1:1 과외도 아이 한 명짜리 반) - 학생을
 * 한 명씩 등록하지 않고, 반 초대 링크로 보호자가 아이를 연결하면 명단에 자동으로 올라온다. 내 반 목록(누르면
 * 반 상세)과 반에 들어온 아이(누르면 학생 상세·리포트)를 함께 본다.
 *
 * <p>"새 반 만들기"는 이 화면이 기본 진입점이다(Q-35). 반이 하나도 없을 때는 빈 화면의 버튼 하나만, 반이
 * 있으면 머리말의 버튼 하나만 보인다.
 *
 * <p>"지난 반"은 예전에 맡았던 반(담임이 바뀌었거나 보관된 반)이다 - 누르면 반 상세를 읽기 전용으로 열고, 내가 진행한 수업
 * 기록만 보인다. 없으면 칸을 숨긴다.
 */
export function TutorStudentsPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { state } = useAuth();
  const [load, setLoad] = useState<LoadState>({ status: 'loading' });
  const [reloadKey, setReloadKey] = useState(0);
  // 담임인 반. 부가 정보라 실패해도 학생 목록은 보인다.
  // null = 아직 불러오는 중이거나 실패 - 그동안 "아직 만든 반이 없어요"를 보이지 않는다.
  const [homeroomClasses, setHomeroomClasses] = useState<TutorClass[] | null>(null);
  // 예전에 맡았던 반 - 부가 정보라 실패하면 칸을 숨긴다.
  const [pastClasses, setPastClasses] = useState<PastTutorClass[]>([]);
  const [contentWidth, setContentWidth] = useState(0);
  const text = useWorkspaceText();

  useRoleGuard(navigate, ['TUTOR']);

  const tutorToken = state.status === 'authenticated' && state.user.role === 'TUTOR' ? state.token : null;
  const tutorId = state.status === 'authenticated' ? state.user.id : null;

  useEffect(() => {
    if (!tutorToken) return;
    let cancelled = false;
    listTutorClasses(tutorToken)
      .then((classes) => {
        if (!cancelled) setHomeroomClasses(classes.filter((classGroup) => classGroup.tutorId === tutorId));
      })
      .catch(() => {});
    listPastTutorClasses(tutorToken)
      .then((classes) => {
        if (!cancelled) setPastClasses(classes);
      })
      .catch(() => {});
    listTutorStudents(tutorToken)
      .then((students) => {
        if (!cancelled) setLoad({ status: 'ready', students });
      })
      .catch((failure: unknown) => {
        if (!cancelled) {
          setLoad({ status: 'error', message: messageForError(failure, '학생 목록을 불러오지 못했어요.') });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [tutorToken, tutorId, reloadKey]);

  const refresh = () => setReloadKey((n) => n + 1);

  if (state.status !== 'authenticated') return null;

  const hasNoClass = homeroomClasses?.length === 0;
  const newClass = () => navigate(TUTOR_PATHS.newClass);

  const classesColumn = (
    <>
      {hasNoClass ? (
        <WorkspaceCard>
          <EmptyBlock
            icon="users"
            title="아직 만든 반이 없어요"
            body="반을 만들면 초대 링크가 생겨요. 알림장에 올리면 보호자가 아이를 연결할 때 명단에 자동으로 올라가요. 1:1 과외도 아이 한 명짜리 반으로 시작해요."
            cta={{ label: '새 반 만들기', icon: 'plus', onPress: newClass }}
          />
        </WorkspaceCard>
      ) : (
        <WorkspaceCard>
          <CardHeading icon="users" title="내 반" />
          <View style={styles.list}>
            {(homeroomClasses ?? []).map((classGroup) => (
              <WorkspaceRow
                key={classGroup.id}
                icon="users"
                title={classGroup.name}
                meta="초대 링크 · 명단 · 보호자 연결 현황"
                onPress={() => navigate(TUTOR_PATHS.classDetail(classGroup.id))}
                accessibilityLabel={`${classGroup.name} 반 상세 열기`}
              />
            ))}
          </View>
        </WorkspaceCard>
      )}

      {pastClasses.length > 0 ? (
        <WorkspaceCard>
          <CardHeading
            icon="graduationCap"
            title="지난 반"
            subtitle="예전에 맡았던 반이에요. 내가 진행한 수업과 리포트를 그대로 볼 수 있어요."
          />
          <View style={styles.list}>
            {pastClasses.map((classGroup) => (
              <WorkspaceRow
                key={classGroup.id}
                icon="graduationCap"
                title={classGroup.name}
                meta={pastClassMeta(classGroup)}
                onPress={() => navigate(TUTOR_PATHS.classDetail(classGroup.id))}
                accessibilityLabel={`지난 반 ${classGroup.name} 상세 열기`}
              />
            ))}
          </View>
        </WorkspaceCard>
      ) : null}
    </>
  );

  const studentsCard = (
    <WorkspaceCard>
      <CardHeading icon="user" title="반에 들어온 아이" />
      {load.status === 'loading' && <LoadingState label="학생 목록을 불러오는 중이에요…" />}

      {load.status === 'ready' && load.students.length === 0 && (
        <Text style={text.muted}>
          아직 들어온 아이가 없어요. 반 상세의 초대 링크를 보내면 보호자가 아이를 연결할 때 여기에 올라와요.
        </Text>
      )}

      {load.status === 'ready' && load.students.length > 0 ? (
        <View style={styles.list}>
          {load.students.map((student) => (
            <WorkspaceRow
              key={student.id}
              icon="user"
              title={`${student.name} · ${student.ageBand}`}
              meta={student.classGroupName}
              chips={
                <Chip
                  label={STATUS_LABEL[student.status]}
                  tone={student.status === 'CONFIRMED' ? 'success' : 'warning'}
                  icon={student.status === 'CONFIRMED' ? 'check' : 'clock'}
                />
              }
              onPress={() => navigate(TUTOR_PATHS.student(student.id))}
              accessibilityLabel={`${student.name} 학생 상세 열기`}
            />
          ))}
        </View>
      ) : null}
    </WorkspaceCard>
  );

  return (
    <AppNavShell tone="warm" items={dashboardNavItems(state.user, navigate, pathname)} onBack={() => navigate('/tutor')}>
      <View style={styles.measure} onLayout={(event: LayoutChangeEvent) => setContentWidth(Math.round(event.nativeEvent.layout.width))}>
        <WorkspacePage>
          <WorkspaceHeader
            eyebrow="선생님 · 반"
            title="반·학생"
            subtitle="반 초대 링크로 보호자가 아이를 연결하면 명단에 자동으로 올라와요."
            right={
              homeroomClasses && homeroomClasses.length > 0 ? (
                <WorkspaceButton label="새 반 만들기" icon="plus" onPress={newClass} />
              ) : null
            }
          />

          {contentWidth >= 1100 ? (
            <View style={styles.columns}>
              <View style={styles.column}>{classesColumn}</View>
              <View style={styles.column}>{studentsCard}</View>
            </View>
          ) : (
            <>
              {classesColumn}
              {studentsCard}
            </>
          )}

          {load.status === 'error' && (
            <WorkspaceCard>
              <ErrorState message={load.message} onRetry={refresh} />
            </WorkspaceCard>
          )}
        </WorkspacePage>
      </View>
    </AppNavShell>
  );
}

/** "큐스토리 유치원 · 2026년 3월 2일 ~ 2026년 10월 8일 담임" 또는 "… · 2026년 10월 8일 보관". */
function pastClassMeta(classGroup: PastTutorClass): string {
  const led =
    classGroup.ledFrom && classGroup.ledUntil
      ? `${formatLifecycleDate(classGroup.ledFrom)} ~ ${formatLifecycleDate(classGroup.ledUntil)} 담임`
      : null;
  return [classGroup.organizationName, led, classGroup.archivedAt ? archivedOnLabel(classGroup.archivedAt) : null]
    .filter(Boolean)
    .join(' · ');
}

const styles = StyleSheet.create({
  measure: { flex: 1, width: '100%' },
  list: { gap: 10 },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: 20 },
  column: { flex: 1, minWidth: 0, gap: 20 },
});
