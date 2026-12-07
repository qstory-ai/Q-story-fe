import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

import { ActionButton, AppNavShell, Card, ErrorState, Icon, LoadingState, Modal, Pill, RadioGroup, radius, semanticColors, shadow, StatusBanner, storybookTheme } from '@/shared/ui';
import { messageForError } from '@/shared/api';
import { formatLongDate, formatMonthDayTime, useBackOr, withParticle } from '@/shared/lib';
import {
  ORGANIZATION_PATHS,
  TUTOR_PATHS,
  assignClassHomeroom,
  dashboardNavItems,
  fetchClass,
  listClasses,
  listClassHomeroomHistory,
  listClassStudents,
  previewClassByCode,
  reportDetailPath,
  reportPrintPath,
  unlinkClassStudentParent,
  useAuth,
  type ClassResponse,
  type ClassStudentResponse,
  type HomeroomHistoryEntry,
} from '@/entities/auth';
import { listOrganizationTutors, type OrganizationTutorLink } from '@/entities/organization-tutor';
import { listLessons, pickClassLessons, type Lesson } from '@/entities/lesson';
import { listStories } from '@/entities/story';
import {
  EXITED_BADGE_LABEL,
  isExitedSession,
  latestClassReports,
  listClassReports,
  summarizeStudentNames,
  type ClassReportItem,
} from '@/entities/story-completion';
import { HomeListRow, HomeSection } from '@/features/home-section';
import { LessonFormModal } from '@/features/lesson-form';
import { PreRegisterStudentForm } from '@/features/class-roster-add';
import { HomeroomInvitePanel, InviteCodeCard, classInviteLink, classInviteShareMessage } from '@/features/invite-issue';
import {
  ArchivedClassBanner,
  ClassManageCard,
  MoveOutcomeBanner,
  MoveStudentsCard,
  PastMembersCard,
  type MoveOutcome,
} from '@/features/class-lifecycle';

type Viewer = 'TUTOR' | 'DIRECTOR';

type LoadState =
  | { requestKey: string; status: 'loading' }
  | {
      requestKey: string;
      status: 'ready';
      classGroup: ClassResponse;
      organizationName: string | null;
      /** 지금 학생. */
      students: ClassStudentResponse[];
      /** 이 반을 떠난 학생(옮김·수료) - includePast. */
      pastStudents: ClassStudentResponse[];
      tutors: OrganizationTutorLink[];
      history: HomeroomHistoryEntry[];
      /** 관리자: 학생을 옮길 수 있는 반(이 기관의 지금 쓰는 반, 이 반 제외). */
      targetClasses: ClassResponse[];
    }
  | { requestKey: string; status: 'error'; message: string };

/**
 * 반 상세 - 선생님(/tutor/classes/:id)과 관리자(/organization/classes/:id)가 같은 화면을 본다(Q-35에서 통합).
 * 반 초대 링크, 학생 명단(누르면 학생 상세), 보호자 연결 현황은 공통이고, 관리자에게만 담임 배정·변경과 담임
 * 이력, 담임 초대(선생님이 링크로 가입·수락하면 이 반 담임이 된다)가 붙는다. 담임을 바꿔도 지난 수업·리포트는 그때 선생님 것으로 남고, 이후 수업만 새 담임에게 간다.
 *
 * <p>반 수명주기: 관리자에게 "반 관리"(이름 바꾸기·학생 옮기기·학기 마무리·지난 반으로 보관)가 붙는다. 지난 반(archivedAt)과
 * 예전에 맡았던 반(지난 담임, joinCode 없음)은 읽기 전용 - 초대·수업 만들기를 숨기고 지난 학생과 리포트만 보여 준다.
 */
export function ClassDetailPage() {
  const { classId } = useParams<{ classId: string }>();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { state } = useAuth();
  const role = state.status === 'authenticated' ? state.user.role : null;
  const viewer: Viewer | null = role === 'TUTOR' || role === 'DIRECTOR' ? role : null;
  const listPath = viewer === 'DIRECTOR' ? ORGANIZATION_PATHS.classes : TUTOR_PATHS.classes;
  const goBack = useBackOr(listPath);
  const [attempt, setAttempt] = useState(0);
  const requestKey = `${classId ?? ''}:${attempt}`;
  const [load, setLoad] = useState<LoadState>({ requestKey, status: 'loading' });
  const [changing, setChanging] = useState(false);
  const [pickedTutorId, setPickedTutorId] = useState<string | null>(null);
  const [assigning, setAssigning] = useState(false);
  const [assignError, setAssignError] = useState<string | null>(null);
  const [inviteOtherOpen, setInviteOtherOpen] = useState(false);
  const [lessonFormOpen, setLessonFormOpen] = useState(false);
  const [lessonsReload, setLessonsReload] = useState(0);
  const [moveMode, setMoveMode] = useState(false);
  const [moveOutcome, setMoveOutcome] = useState<MoveOutcome | null>(null);
  const [unlinkTarget, setUnlinkTarget] = useState<ClassStudentResponse | null>(null);
  const [unlinking, setUnlinking] = useState(false);
  const [unlinkError, setUnlinkError] = useState<string | null>(null);

  useEffect(() => {
    if (state.status === 'loading') return;
    if (!viewer) navigate('/', { replace: true });
  }, [state.status, viewer, navigate]);

  const token = state.status === 'authenticated' ? state.token : null;
  const organizationId = state.status === 'authenticated' ? state.user.organizationId : null;

  useEffect(() => {
    if (!token || !classId || !viewer) return;
    let cancelled = false;
    Promise.all([fetchClass(token, classId), listClassStudents(token, classId, { includePast: true })])
      .then(async ([classGroup, roster]) => {
        // 기관 이름: 반 응답에 없어 보호자가 보는 미리보기에서 가져온다(머리말용, 실패해도 무방). 지난 반 코드는 410,
        // 지난 담임에게는 반 코드가 없다 - 그때는 머리말만 비운다.
        // 관리자: 선생님 목록(담임 이름·배정 폼)과 담임 이력, 옮길 반 목록 - 부가 정보라 실패해도 반 화면은 보여 준다.
        const joinCode = classGroup.archivedAt ? null : classGroup.joinCode;
        const [organizationName, tutors, history, orgClasses] = await Promise.all([
          joinCode ? previewClassByCode(joinCode).then((preview) => preview.organizationName).catch(() => null) : Promise.resolve(null),
          viewer === 'DIRECTOR' && organizationId
            ? listOrganizationTutors(token, organizationId).catch(() => [] as OrganizationTutorLink[])
            : Promise.resolve([] as OrganizationTutorLink[]),
          viewer === 'DIRECTOR'
            ? listClassHomeroomHistory(token, classId).catch(() => [] as HomeroomHistoryEntry[])
            : Promise.resolve([] as HomeroomHistoryEntry[]),
          viewer === 'DIRECTOR' && organizationId
            ? listClasses(token, organizationId).catch(() => [] as ClassResponse[])
            : Promise.resolve([] as ClassResponse[]),
        ]);
        if (!cancelled) {
          setLoad({
            requestKey,
            status: 'ready',
            classGroup,
            organizationName,
            students: roster.filter((student) => !student.endedAt),
            pastStudents: roster.filter((student) => Boolean(student.endedAt)),
            tutors,
            history,
            targetClasses: orgClasses.filter((entry) => entry.id !== classGroup.id && !entry.archivedAt),
          });
        }
      })
      .catch((failure: unknown) => {
        if (!cancelled) {
          setLoad({ requestKey, status: 'error', message: messageForError(failure, '반 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.') });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token, classId, viewer, organizationId, requestKey]);

  const onAssign = useCallback(async () => {
    if (!token || !classId || !pickedTutorId) return;
    setAssigning(true);
    setAssignError(null);
    try {
      await assignClassHomeroom(token, classId, pickedTutorId);
      setPickedTutorId(null);
      setChanging(false);
      setAttempt((n) => n + 1);
    } catch (failure: unknown) {
      setAssignError(messageForError(failure, '담임 선생님을 정하지 못했어요. 잠시 후 다시 시도해 주세요.'));
    } finally {
      setAssigning(false);
    }
  }, [token, classId, pickedTutorId]);

  const onUnlink = useCallback(async () => {
    if (!token || !classId || !unlinkTarget) return;
    setUnlinking(true);
    setUnlinkError(null);
    try {
      await unlinkClassStudentParent(token, classId, unlinkTarget.id);
      setUnlinkTarget(null);
      setAttempt((n) => n + 1);
    } catch (failure: unknown) {
      setUnlinkError(messageForError(failure, '보호자 연결을 해제하지 못했어요. 잠시 후 다시 시도해 주세요.'));
    } finally {
      setUnlinking(false);
    }
  }, [token, classId, unlinkTarget]);

  if (state.status !== 'authenticated' || !viewer) return null;
  // 같은 반을 다시 불러오는 동안(이름 바꾸기·옮기기 뒤)에는 이전 화면을 그대로 둔다 - 전체가 로딩으로 깜빡이지 않게.
  const sameClassReady = load.status === 'ready' && load.classGroup.id === classId;
  const effective: LoadState = load.requestKey === requestKey || sameClassReady ? load : { requestKey, status: 'loading' };

  const openStudent = (studentId: string) => {
    if (!classId) return;
    navigate(viewer === 'DIRECTOR' ? ORGANIZATION_PATHS.student(classId, studentId) : TUTOR_PATHS.student(studentId));
  };

  const loadedClass = effective.status === 'ready' ? effective.classGroup : null;
  const archived = Boolean(loadedClass?.archivedAt);
  // 지난 담임: 이 반을 예전에 맡았던 선생님 - 반 코드 없이, 자기가 진행한 기록만 본다.
  const formerHomeroom = viewer === 'TUTOR' && loadedClass !== null && loadedClass.tutorId !== state.user.id;
  const readOnly = archived || formerHomeroom;
  const reload = () => setAttempt((n) => n + 1);

  return (
    <AppNavShell tone="warm" items={dashboardNavItems(state.user, navigate, pathname)} onBack={goBack}>
      <ScrollView contentContainerStyle={styles.content}>
        {effective.status === 'loading' && <LoadingState label="반 정보를 불러오는 중이에요…" />}
        {effective.status === 'error' && (
          <ErrorState message={effective.message} onRetry={() => setAttempt((n) => n + 1)} />
        )}
        {effective.status === 'ready' && (
          <>
            <View style={styles.header}>
              <Text style={styles.eyebrow}>{effective.organizationName ?? (viewer === 'DIRECTOR' ? '우리 기관' : '반')}</Text>
              <Text style={styles.title} accessibilityRole="header">{effective.classGroup.name}</Text>
              <Text style={styles.subtitle}>
                보호자 연결 {effective.students.filter((student) => student.status === 'CONFIRMED').length} /{' '}
                {effective.students.length}명
              </Text>
            </View>

            {archived ? (
              <ArchivedClassBanner
                archivedAt={effective.classGroup.archivedAt}
                reopen={
                  viewer === 'DIRECTOR'
                    ? { token: state.token, classId: effective.classGroup.id, className: effective.classGroup.name, onReopened: reload }
                    : undefined
                }
              />
            ) : formerHomeroom ? (
              <StatusBanner label="예전에 맡았던 반이에요. 내가 진행한 수업과 리포트만 볼 수 있어요." />
            ) : null}

            {moveOutcome ? <MoveOutcomeBanner outcome={moveOutcome} /> : null}

            {!readOnly && effective.classGroup.joinCode ? (
              <InviteCodeCard
                reusable
                shortCode={effective.classGroup.joinCode}
                link={classInviteLink(effective.classGroup.joinCode)}
                shareMessage={classInviteShareMessage(effective.classGroup.name, effective.organizationName)}
              />
            ) : null}

            {viewer === 'TUTOR' && !readOnly ? (
              <Card style={styles.formCard}>
                <Text style={styles.sectionTitle}>체험 모드</Text>
                <Text style={styles.body}>
                  태블릿마다 띄워 두면 아이가 자기 이름을 눌러 혼자 읽어요. 기록은 아이마다 따로 남고, 처음 온 아이는 그 자리에서
                  이름을 올린 뒤 보호자가 QR로 이어 받을 수 있어요.
                </Text>
                <View style={styles.actions}>
                  <ActionButton
                    variant="secondary"
                    label="체험 모드 열기"
                    onPress={() => navigate(TUTOR_PATHS.classKiosk(effective.classGroup.id))}
                  />
                  <ActionButton
                    variant="secondary"
                    label="오늘 리포트 일괄 인쇄"
                    onPress={() => navigate(reportPrintPath({ classId: effective.classGroup.id, today: true }))}
                  />
                </View>
              </Card>
            ) : null}

            {viewer === 'DIRECTOR' ? (
              <ClassManageCard
                key={`${effective.classGroup.id}:${effective.classGroup.name}:${effective.classGroup.archivedAt ?? ''}`}
                token={state.token}
                classGroup={effective.classGroup}
                studentCount={effective.students.length}
                onChanged={() => {
                  setMoveOutcome(null);
                  reload();
                }}
                onStartMove={() => {
                  setMoveOutcome(null);
                  setMoveMode(true);
                }}
                onStartTermTransition={() => navigate(ORGANIZATION_PATHS.termTransition(effective.classGroup.id))}
              />
            ) : null}

            {viewer === 'DIRECTOR' && moveMode && !archived ? (
              <MoveStudentsCard
                token={state.token}
                classId={effective.classGroup.id}
                students={effective.students}
                targetClasses={effective.targetClasses}
                onCancel={() => setMoveMode(false)}
                onDone={(outcome) => {
                  setMoveOutcome(outcome);
                  setMoveMode(false);
                  reload();
                }}
              />
            ) : null}

            {viewer === 'DIRECTOR' && !archived && !effective.classGroup.tutorId ? (
              <HomeroomInvitePanel
                token={state.token}
                classId={effective.classGroup.id}
                className={effective.classGroup.name}
                organizationName={effective.organizationName}
                replacesHomeroom={false}
              />
            ) : null}

            {viewer === 'DIRECTOR' ? (
              <Card variant="surface" style={styles.formCard}>
                <Text style={styles.sectionTitle}>담임 선생님</Text>
                {effective.classGroup.tutorId ? (
                  <View style={styles.homeroomRow}>
                    <Text style={[styles.body, styles.flex]}>
                      {tutorName(effective.classGroup.tutorId, effective.tutors, effective.history)}
                    </Text>
                    {!archived && !changing && effective.tutors.some((link) => link.tutorId !== effective.classGroup.tutorId) ? (
                      <ActionButton variant="secondary" size="sm" label="담임 바꾸기" onPress={() => setChanging(true)} />
                    ) : null}
                  </View>
                ) : archived ? (
                  <Text style={styles.body}>담임 선생님이 없던 반이에요.</Text>
                ) : (
                  <Text style={styles.body}>
                    아직 담임이 없어요. 위 담임 초대를 선생님께 보내거나, 이미 기관에 소속된 선생님을 바로 담임으로 정할 수 있어요. 담임이 정해지면 지금까지 명단에 올라온 학생이 그 선생님의 학생이 되고, 이후 수업과 리포트는 선생님 계정에서 이어져요.
                  </Text>
                )}

                {!archived && (!effective.classGroup.tutorId || changing) ? (
                  effective.tutors.length === 0 ? (
                    effective.classGroup.tutorId ? (
                      <Text style={styles.body}>기관에 소속된 다른 선생님이 없어요. 아래 담임 초대로 새 선생님을 초대해 주세요.</Text>
                    ) : null
                  ) : (
                    <>
                      {changing ? (
                        <Text style={styles.body}>
                          지난 수업과 리포트는 그때 진행한 선생님 것으로 남아요. 학생 명단과 아직 시작하지 않은 수업은 새 담임에게 넘어가요. 관리자는 두 선생님의 기록을 모두 볼 수 있어요.
                        </Text>
                      ) : null}
                      <RadioGroup
                        accessibilityLabel="담임으로 정할 선생님"
                        value={pickedTutorId}
                        onChange={setPickedTutorId}
                        options={effective.tutors
                          .filter((link) => link.tutorId !== effective.classGroup.tutorId)
                          .map((link) => ({ value: link.tutorId, label: link.tutorDisplayName }))}
                      />
                      {assignError ? <StatusBanner variant="warning" label={assignError} /> : null}
                      <View style={styles.actions}>
                        <ActionButton
                          label={assigning ? '저장 중…' : changing ? '이 선생님으로 바꾸기' : '담임으로 배정'}
                          onPress={onAssign}
                          disabled={!pickedTutorId || assigning}
                        />
                        {changing ? (
                          <ActionButton
                            variant="secondary"
                            label="취소"
                            onPress={() => {
                              setChanging(false);
                              setPickedTutorId(null);
                              setAssignError(null);
                            }}
                          />
                        ) : null}
                      </View>
                    </>
                  )
                ) : null}

                {!archived && effective.classGroup.tutorId ? (
                  <View style={styles.inviteOther}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ expanded: inviteOtherOpen }}
                      onPress={() => setInviteOtherOpen((open) => !open)}
                      style={({ pressed }) => [styles.inviteOtherToggle, pressed && styles.pressed]}
                    >
                      <Text style={styles.inviteOtherLabel}>다른 선생님을 담임으로 초대</Text>
                      <View style={inviteOtherOpen ? styles.flipped : undefined}>
                        <Icon name="chevronDown" size={16} color={storybookTheme.color.primary} />
                      </View>
                    </Pressable>
                    {inviteOtherOpen ? (
                      <HomeroomInvitePanel
                        token={state.token}
                        classId={effective.classGroup.id}
                        className={effective.classGroup.name}
                        organizationName={effective.organizationName}
                        replacesHomeroom
                      />
                    ) : null}
                  </View>
                ) : null}

                {effective.history.length > 1 ? (
                  <View style={styles.history}>
                    <Text style={styles.historyTitle}>담임 이력</Text>
                    {[...effective.history].reverse().map((entry) => (
                      <Text key={`${entry.tutorId}:${entry.startedAt}`} style={styles.rowMeta}>
                        {entry.tutorDisplayName} · {formatLongDate(entry.startedAt)} ~ {entry.endedAt ? formatLongDate(entry.endedAt) : '지금'}
                      </Text>
                    ))}
                  </View>
                ) : null}
              </Card>
            ) : null}

            {viewer === 'TUTOR' && !readOnly ? (
              <ClassLessonsSection
                token={state.token}
                classId={effective.classGroup.id}
                reloadKey={lessonsReload}
                onCreate={() => setLessonFormOpen(true)}
                onOpen={(lessonId) => navigate(TUTOR_PATHS.lesson(lessonId))}
              />
            ) : null}

            <ClassReportsSection
              token={state.token}
              classId={effective.classGroup.id}
              className={effective.classGroup.name}
              onOpen={(completionId) => navigate(reportDetailPath(completionId))}
            />

            {readOnly && effective.students.length === 0 ? null : (
            <HomeSection title={`학생 ${effective.students.length}명`} layout="list">
              {/* 아이를 미리 올려 두면 보호자가 반 코드로 들어와 아이 이름을 눌러 잇는다(be 139). 지난 반·지난 담임은 못 올린다. */}
              {!readOnly && !formerHomeroom ? (
                <PreRegisterStudentForm token={state.token} classId={effective.classGroup.id} onAdded={reload} />
              ) : null}
              {effective.students.length === 0 ? (
                <Text style={styles.emptyText}>
                  아직 명단에 아이가 없어요. 위에서 아이를 미리 올려 두고 반 초대 링크를 보내면, 보호자가 명단에서 아이 이름을 눌러 연결해요. 보호자가 직접 아이를 적어 들어와도 명단에 올라가요.
                </Text>
              ) : (
                effective.students.map((student) => (
                  // 보호자 연결 해제 버튼이 함께 있어 HomeListRow 대신 같은 모양의 흰 행을 직접 그린다.
                  <View key={student.id} style={styles.rowGroup}>
                    <Pressable
                      accessibilityRole="link"
                      accessibilityLabel={`${student.name} 학생 상세 열기`}
                      onPress={() => openStudent(student.id)}
                      disabled={formerHomeroom}
                      style={({ pressed }) => [styles.rowLink, pressed && styles.pressed]}
                    >
                      <View style={styles.rowIcon}>
                        <Icon name="user" size={16} color={storybookTheme.color.gold} />
                      </View>
                      <View style={styles.flex}>
                        <Text style={styles.rowTitle}>
                          {student.name} · {student.ageBand}
                        </Text>
                        <Text style={styles.rowMeta}>
                          {student.parentDisplayName
                            ? `보호자 ${student.parentDisplayName}${viewer === 'DIRECTOR' && student.parentEmail ? ` · ${student.parentEmail}` : ''}`
                            : '아직 보호자가 들어오지 않았어요'}
                          {student.guardianPhoneLast4 ? ` · 보호자 번호 뒷자리 ${student.guardianPhoneLast4}` : ''}
                        </Text>
                      </View>
                      <Pill
                        label={student.status === 'CONFIRMED' ? '연결됨' : '보호자 연결 대기'}
                        tone={student.status === 'CONFIRMED' ? 'accent' : 'onCard'}
                      />
                      <Icon name="chevronRight" size={16} color={storybookTheme.color.onContentMuted} />
                    </Pressable>
                    {/* 반 코드로 남의 아이를 골라 이을 수 있어 담임·원장이 잘못된 연결을 끊는다(be#43). 지난 반·지난 담임은 못 끊는다. */}
                    {!readOnly && student.status === 'CONFIRMED' && student.parentDisplayName ? (
                      <View style={styles.rowActions}>
                        <ActionButton
                          label="보호자 연결 해제"
                          variant="secondary"
                          onPress={() => {
                            setUnlinkError(null);
                            setUnlinkTarget(student);
                          }}
                        />
                      </View>
                    ) : null}
                  </View>
                ))
              )}
            </HomeSection>
            )}

            <PastMembersCard
              token={state.token}
              classId={effective.classGroup.id}
              students={effective.pastStudents}
              onOpen={viewer === 'DIRECTOR' ? openStudent : undefined}
            />
          </>
        )}
      </ScrollView>
      <Modal
        visible={unlinkTarget !== null}
        accessibilityLabel="보호자 연결 해제 확인"
        eyebrow="보호자 연결"
        title={unlinkTarget ? `${withParticle(unlinkTarget.name, '과/와')} 보호자 연결을 해제할까요?` : ''}
        positiveAction={{ label: '연결 해제', onPress: onUnlink, loading: unlinking }}
        negativeAction={{ label: '취소', onPress: () => setUnlinkTarget(null), disabled: unlinking }}
      >
        <Text style={styles.modalBody}>
          {unlinkTarget?.parentDisplayName ? `${unlinkTarget.parentDisplayName}님은` : '이 보호자는'} 이제 이 학생의 수업 기록과
          리포트를 볼 수 없어요. 학생은 명단에 그대로 남고, 실제 보호자라면 반 코드로 다시 연결할 수 있어요.
        </Text>
        {unlinkError ? <StatusBanner variant="warning" label={unlinkError} /> : null}
      </Modal>
      {viewer === 'TUTOR' && loadedClass ? (
        <LessonFormModal
          key={lessonFormOpen ? 'open' : 'closed'}
          visible={lessonFormOpen}
          initialClass={{ id: loadedClass.id, name: loadedClass.name }}
          onClose={() => setLessonFormOpen(false)}
          onCreated={() => setLessonsReload((n) => n + 1)}
        />
      ) : null}
    </AppNavShell>
  );
}

type SectionLoad<T> = { status: 'loading' } | { status: 'ready'; data: T } | { status: 'error'; message: string };

/** 이 반의 수업(선생님만) - 곧 할 수업과 최근 끝난 수업. 반 화면의 나머지와 따로 불러와 실패해도 화면은 남는다. */
function ClassLessonsSection({
  token,
  classId,
  reloadKey,
  onCreate,
  onOpen,
}: {
  token: string;
  classId: string;
  reloadKey: number;
  onCreate: () => void;
  onOpen: (lessonId: string) => void;
}) {
  const [retry, setRetry] = useState(0);
  const [load, setLoad] = useState<{ key: string; value: SectionLoad<Lesson[]> }>({ key: '', value: { status: 'loading' } });
  const key = `${classId}:${reloadKey}:${retry}`;

  useEffect(() => {
    let cancelled = false;
    listLessons(token)
      .then((lessons) => {
        if (!cancelled) setLoad({ key, value: { status: 'ready', data: pickClassLessons(lessons, classId) } });
      })
      .catch((failure: unknown) => {
        if (!cancelled) {
          setLoad({ key, value: { status: 'error', message: messageForError(failure, '수업을 불러오지 못했어요.') } });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token, classId, key]);

  const value: SectionLoad<Lesson[]> = load.key === key ? load.value : { status: 'loading' };

  return (
    <HomeSection title="수업" layout="list">
      {value.status === 'loading' ? <LoadingState compact label="수업을 불러오는 중이에요…" /> : null}
      {value.status === 'error' ? <ErrorState message={value.message} onRetry={() => setRetry((n) => n + 1)} /> : null}
      {value.status === 'ready' && value.data.length === 0 ? (
        <Text style={styles.emptyText}>아직 이 반의 수업이 없어요. 수업을 만들면 여기에 모여요.</Text>
      ) : null}
      {value.status === 'ready'
        ? value.data.map((lesson) => (
            <HomeListRow
              key={lesson.id}
              icon="calendarDays"
              label={lesson.name}
              meta={lesson.scheduledAt ? formatMonthDayTime(lesson.scheduledAt) : '일정 미정'}
              trailing={<Pill label={LESSON_STATUS_LABEL[lesson.status]} tone="onCard" />}
              accessibilityLabel={`${lesson.name} 수업 열기`}
              onPress={() => onOpen(lesson.id)}
            />
          ))
        : null}
      <ActionButton variant="secondary" label="수업 만들기" onPress={onCreate} />
    </HomeSection>
  );
}

type ReportsData = { items: ClassReportItem[]; titles: Record<string, string> };

/** 이 반의 최근 리포트(최신 10개) - 선생님은 자기가 진행한 회차, 관리자는 전부(서버가 걸러 준다). */
function ClassReportsSection({
  token,
  classId,
  className,
  onOpen,
}: {
  token: string;
  classId: string;
  /** 지금 반 이름 - 리포트의 그때 반 이름이 다르면(이름을 바꾼 반) 줄에 그때 이름을 붙인다. */
  className: string;
  onOpen: (completionId: string) => void;
}) {
  const [retry, setRetry] = useState(0);
  const [load, setLoad] = useState<{ key: string; value: SectionLoad<ReportsData> }>({
    key: '',
    value: { status: 'loading' },
  });
  const key = `${classId}:${retry}`;

  useEffect(() => {
    let cancelled = false;
    Promise.all([listClassReports(token, classId, 10), listStories().catch(() => [])])
      .then(([items, stories]) => {
        if (cancelled) return;
        setLoad({
          key,
          value: {
            status: 'ready',
            data: {
              items: latestClassReports(items, 10),
              titles: Object.fromEntries(stories.map((story) => [story.storyId, story.title])),
            },
          },
        });
      })
      .catch((failure: unknown) => {
        if (!cancelled) {
          setLoad({ key, value: { status: 'error', message: messageForError(failure, '리포트를 불러오지 못했어요.') } });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token, classId, key]);

  const value: SectionLoad<ReportsData> = load.key === key ? load.value : { status: 'loading' };

  return (
    <HomeSection title="최근 리포트" layout="list">
      {value.status === 'loading' ? <LoadingState compact label="리포트를 불러오는 중이에요…" /> : null}
      {value.status === 'error' ? <ErrorState message={value.message} onRetry={() => setRetry((n) => n + 1)} /> : null}
      {value.status === 'ready' && value.data.items.length === 0 ? (
        <Text style={styles.emptyText}>아직 이 반의 리포트가 없어요. 수업에서 이야기를 읽으면 여기에 쌓여요.</Text>
      ) : null}
      {value.status === 'ready'
        ? value.data.items.map((report) => {
            const title = value.data.titles[report.storyId] ?? report.storyId;
            const students = summarizeStudentNames(report.studentNames);
            const when = `${formatMonthDayTime(report.completedAt)}${
              report.className && report.className !== className ? ` · ${report.className}` : ''
            }${report.tutorName ? ` · ${report.tutorName}` : ''}`;
            return (
              <HomeListRow
                key={report.id}
                icon="report"
                label={title}
                // 둘째 줄은 참여한 학생 이름(있을 때만).
                meta={students ? `${when}\n${students}` : when}
                trailing={isExitedSession(report) ? <Pill label={EXITED_BADGE_LABEL} tone="onLight" /> : null}
                accessibilityLabel={`${title} 리포트 열기`}
                onPress={() => onOpen(report.id)}
              />
            );
          })
        : null}
    </HomeSection>
  );
}

const LESSON_STATUS_LABEL: Record<Lesson['status'], string> = {
  SCHEDULED: '예정',
  IN_PROGRESS: '진행 중',
  COMPLETED: '완료',
};

function tutorName(tutorId: string, tutors: OrganizationTutorLink[], history: HomeroomHistoryEntry[]) {
  return (
    tutors.find((link) => link.tutorId === tutorId)?.tutorDisplayName
    ?? history.find((entry) => entry.tutorId === tutorId)?.tutorDisplayName
    ?? '배정된 선생님'
  );
}

const L = semanticColors.light;

const styles = StyleSheet.create({
  content: {
    width: '100%',
    // 보호자 하위 화면(LibraryPage/ReportHistoryPage)과 같은 폭.
    maxWidth: storybookTheme.layout.dashboardCardWideMaxWidth,
    alignSelf: 'center',
    paddingHorizontal: storybookTheme.spacing.ml,
    paddingTop: storybookTheme.spacing.lg,
    paddingBottom: storybookTheme.spacing.xl,
    gap: 20,
  },
  header: { gap: storybookTheme.spacing.xs },
  eyebrow: {
    fontSize: storybookTheme.type.xs,
    fontWeight: storybookTheme.type.weight.bold,
    color: storybookTheme.color.goldText,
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
  body: {
    fontSize: storybookTheme.type.sm,
    lineHeight: storybookTheme.type.sm * storybookTheme.lineHeight.normal,
    color: storybookTheme.color.onCardBody,
  },
  emptyText: {
    fontSize: storybookTheme.type.sm,
    lineHeight: storybookTheme.type.sm * storybookTheme.lineHeight.normal,
    color: storybookTheme.color.onContentMuted,
    paddingHorizontal: 4,
  },
  flex: { flex: 1, gap: 2 },
  // 담임 배정 폼 - 공통 Card(surface)에 보호자 홈 카드와 같은 radius 24.
  formCard: { borderRadius: radius[24], gap: storybookTheme.spacing.sm },
  sectionTitle: {
    fontSize: storybookTheme.type.md,
    fontWeight: storybookTheme.type.weight.bold,
    color: storybookTheme.color.onCardTitle,
  },
  homeroomRow: { flexDirection: 'row', alignItems: 'center', gap: storybookTheme.spacing.sm },
  inviteOther: {
    gap: storybookTheme.spacing.sm,
    paddingTop: storybookTheme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: storybookTheme.color.pillBorder,
  },
  inviteOtherToggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  flipped: { transform: [{ rotate: '180deg' }] },
  inviteOtherLabel: {
    fontSize: storybookTheme.type.sm,
    fontWeight: storybookTheme.type.weight.bold,
    color: storybookTheme.color.primary,
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: storybookTheme.spacing.sm },
  history: {
    gap: 4,
    paddingTop: storybookTheme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: storybookTheme.color.pillBorder,
  },
  historyTitle: {
    fontSize: storybookTheme.type.xs,
    fontWeight: storybookTheme.type.weight.bold,
    color: storybookTheme.color.onCardBody,
  },
  // HomeListRow와 같은 흰 행(radius 16, elevation 1) - 아래에 보호자 연결 해제 버튼이 붙을 수 있다.
  rowGroup: {
    gap: storybookTheme.spacing.xs,
    backgroundColor: L.bg.primary,
    borderRadius: radius[16],
    borderWidth: 1,
    borderColor: L.border.secondary,
    ...shadow(1),
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  rowLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rowIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: L.bg.brandSubtle,
  },
  rowActions: { flexDirection: 'row', justifyContent: 'flex-end' },
  modalBody: {
    fontSize: storybookTheme.type.sm,
    lineHeight: storybookTheme.type.sm * storybookTheme.lineHeight.normal,
    color: storybookTheme.color.onCardBody,
  },
  pressed: { opacity: 0.85 },
  rowTitle: {
    fontSize: storybookTheme.type.sm,
    fontWeight: storybookTheme.type.weight.bold,
    color: storybookTheme.color.onContent,
  },
  rowMeta: { fontSize: storybookTheme.type.xs, color: storybookTheme.color.onContentMuted },
});

