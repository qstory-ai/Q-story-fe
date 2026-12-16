import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import { useNavigate, useLocation } from 'react-router-dom';

import { APP_NAV_WIDE_BREAKPOINT, AppNavShell, ErrorState, LoadingState, StoryCard, useAppNavAccount } from '@/shared/ui';
import { messageForError } from '@/shared/api';
import { NotificationBell } from '@/features/notification-center';
import { TUTOR_PATHS, dashboardNavItems, useAuth, useRoleGuard } from '@/entities/auth';
import { listTutorClasses, listTutorStudents, type TutorStudent } from '@/entities/tutor';
import { listLessons, type Lesson } from '@/entities/lesson';
import { listStories, unlockStateFor, type StoryCatalogEntry } from '@/entities/story';
import { storyDestination } from '@/features/story-library';
import { MonthCalendar } from '@/features/month-calendar';
import { timeOfDayGreeting } from '@/features/home-section';
import { teacherTitle } from '@/shared/lib';
import { RoleStepBox, RoleStepButton, RoleStepLayout } from '@/widgets/role-step-layout';
import {
  CardHeading,
  Chip,
  CoverLead,
  DateLead,
  EmptyBlock,
  HeadingLink,
  WorkspaceButton,
  WorkspaceCard,
  WorkspaceHeader,
  WorkspacePage,
  WorkspaceRow,
  useWorkspaceText,
} from '@/widgets/tutor-workspace';

import { countToday, formatLessonTime as formatTime, lessonWhen, pickNextLesson } from '../model/next-lesson';

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; students: TutorStudent[]; lessons: Lesson[]; classCount: number | null }
  | { status: 'error'; message: string };

/**
 * 선생님 홈("/tutor") - 보호자 홈(/parent)과 같은 생김새(인사 카드 → 큰 대표 카드 → "더 보기"가 달린 섹션).
 *
 *   1. 상단 바 - 브랜드 + 알림 벨.
 *   2. 인사 카드 - 오늘 수업 수. 반도 수업도 없는 첫 방문이면 시작 안내 + "새 반 만들기".
 *   3. 다음 수업 - 진행 중이거나 가장 가까운 예정 수업 한 개를 큰 카드로(첫 이야기 그림). 누르면 수업 상세.
 *   4. 수업 캘린더 - Lesson.scheduledAt 기준 월 그리드, 일자를 탭하면 그 날의 수업 목록.
 *   5. 수업에 쓸 이야기 - 서재로 가는 가로 카드 줄.
 *   6. 보호자 연결 대기 - 아직 보호자가 반 초대 링크로 연결하지 않은 아이.
 */
export function TutorHomePage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { state } = useAuth();
  const [load, setLoad] = useState<LoadState>({ status: 'loading' });
  const [reloadKey, setReloadKey] = useState(0);
  const [stories, setStories] = useState<StoryCatalogEntry[]>([]);
  const [contentWidth, setContentWidth] = useState(0);
  // 넓은 화면에서 상단바가 알림 종을 이미 보여 주면 머리글 종은 뺀다(종이 두 개가 되지 않게).
  const { width: windowWidth } = useWindowDimensions();
  const navAccount = useAppNavAccount();
  const topBarHasBell = windowWidth >= APP_NAV_WIDE_BREAKPOINT && navAccount !== null;

  useRoleGuard(navigate, ['TUTOR']);

  const token = state.status === 'authenticated' ? state.token : null;

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    // 상태 필터 없이 전부 - 캘린더는 SCHEDULED만 아니라 IN_PROGRESS/COMPLETED도 dot으로
    // 표시해 지난 수업 참조가 되게 한다.
    // 반 목록은 "반 없음" 화면(TUT-S0)을 고르는 데만 쓴다. 실패하면 null로 두고 기존 홈을 보인다.
    const classCount = listTutorClasses(token).then(
      (classes) => classes.length,
      () => null,
    );
    Promise.all([listTutorStudents(token), listLessons(token), classCount])
      .then(([students, lessons, classes]) => {
        if (!cancelled) setLoad({ status: 'ready', students, lessons, classCount: classes });
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          const message = messageForError(error, '학생 정보를 불러오지 못했어요.');
          setLoad({ status: 'error', message });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token, reloadKey]);

  useEffect(() => {
    let cancelled = false;
    listStories()
      .then((list) => {
        if (!cancelled) setStories(list);
      })
      .catch(() => {
        // 이야기 줄·대표 카드 그림은 부가 정보라 실패해도 조용히 넘긴다.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const calendarItems = useMemo(() => {
    if (load.status !== 'ready') return [] as { id: string; date: Date; lesson: Lesson }[];
    return load.lessons
      .filter((lesson) => lesson.scheduledAt !== null)
      .map((lesson) => ({
        id: lesson.id,
        date: new Date(lesson.scheduledAt as string),
        lesson,
      }));
  }, [load]);

  const pendingStudents = useMemo(() => {
    if (load.status !== 'ready') return [] as TutorStudent[];
    return load.students.filter((student) => student.status === 'PENDING_PARENT').slice(0, 4);
  }, [load]);

  const nextLesson = useMemo(() => (load.status === 'ready' ? pickNextLesson(load.lessons, new Date()) : null), [load]);
  const todayCount = useMemo(() => (load.status === 'ready' ? countToday(load.lessons, new Date()) : 0), [load]);

  // 반도 수업도 아직 없는 첫 방문 - 빈 캘린더가 한 화면을 다 차지해 "새 반 만들기"가 접힌 아래로
  // 밀려나 있었다. 이때는 시작 안내와 CTA를 위로 올린다.
  const isFirstVisit = load.status === 'ready' && load.lessons.length === 0 && load.students.length === 0;

  if (state.status !== 'authenticated') return null;

  // 시안 TUT-S0(선생님 홈 · 반 없음). 반도 아이도 수업도 없을 때만 - 반을 하나라도 만들었으면 기존 홈.
  if (isFirstVisit && load.status === 'ready' && load.classCount === 0) {
    return (
      <AppNavShell tone="warm" items={dashboardNavItems(state.user, navigate, pathname)}>
        <RoleStepLayout
          eyebrow="선생님 · 홈"
          title={'첫 반을\n준비해 볼까요?'}
          description="초대가 없어도 선생님 계정으로 바로 시작할 수 있어요."
          footer={
            <>
              <RoleStepButton label="내 반 만들기" onPress={() => navigate(TUTOR_PATHS.newClass)} />
              <RoleStepButton
                label="기관 연결하기"
                variant="secondary"
                onPress={() => navigate('/tutor/join-organization')}
              />
            </>
          }
        >
          <RoleStepBox
            variant="summary"
            title="아직 만든 반이 없어요"
            body="첫 반을 만들거나, 초대 코드가 있다면 기관 소속을 연결할 수 있어요."
          />
        </RoleStepLayout>
      </AppNavShell>
    );
  }

  const greetingBody = isFirstVisit
    ? '반을 만들고 초대 링크를 보호자에게 보내면 아이들이 명단에 들어와요. 1:1 과외도 아이 한 명짜리 반으로 시작해요.'
    : load.status !== 'ready'
    ? '오늘 만날 아이와 수업을 준비해 보세요.'
    : todayCount > 0
    ? `오늘 수업이 ${todayCount}개 있어요.`
    : '오늘은 예정된 수업이 없어요. 다음 수업을 준비해 보세요.';
  const heroStory = nextLesson ? stories.find((story) => story.storyId === nextLesson.storyIds[0]) : undefined;
  // 본문 폭이 넉넉하면 캘린더 옆에 보호자 연결 대기를 세운다(리포트 탭 PAR-10A 와 같은 두 칸).
  const twoColumn = contentWidth >= 1100;

  const calendarCard = (
    <WorkspaceCard>
      <CardHeading
        icon="calendarDays"
        title="수업 캘린더"
        right={<HeadingLink label="전체 보기" accessibilityLabel="수업 캘린더 전체 보기" onPress={() => navigate(TUTOR_PATHS.lessons)} />}
      />
      {load.status === 'loading' ? (
        <LoadingState compact label="수업 일정을 불러오는 중이에요…" />
      ) : (
        <MonthCalendar
          items={calendarItems}
          emptyDayMessage="이 날에는 예정된 수업이 없어요."
          renderItem={(item) => (
            <WorkspaceRow
              key={item.id}
              accessibilityRole="link"
              accessibilityLabel={`${item.lesson.name} 수업 상세 열기`}
              onPress={() => navigate(TUTOR_PATHS.lesson(item.lesson.id))}
              lead={<DateLead day={formatTime(item.date)} time={statusText(item.lesson.status)} />}
              title={item.lesson.name}
              meta={item.lesson.goal}
              chips={
                <>
                  <Chip label={`학생 ${item.lesson.students.length}명`} tone="brand" />
                  <Chip label={`이야기 ${item.lesson.storyIds.length}편`} />
                </>
              }
            />
          )}
        />
      )}
    </WorkspaceCard>
  );

  const pendingCard = (
    <WorkspaceCard>
      <CardHeading
        icon="users"
        title="보호자 연결 대기"
        right={<HeadingLink label="전체 보기" accessibilityLabel="보호자 연결 대기 전체 보기" onPress={() => navigate(TUTOR_PATHS.classes)} />}
      />
      {load.status === 'loading' ? (
        <LoadingState compact label="학생 목록을 불러오는 중이에요…" />
      ) : load.status === 'ready' && load.students.length === 0 ? (
        <EmptyBlock icon="users" title="아직 반에 들어온 아이가 없어요" body="반 초대 링크를 보내면 보호자가 아이를 연결해요." />
      ) : pendingStudents.length === 0 ? (
        <EmptyBlock icon="check" title="모든 아이의 보호자 연결이 끝났어요" body="새 아이가 들어오면 여기에 보여요." />
      ) : (
        <View style={styles.list}>
          {pendingStudents.map((student) => (
            <WorkspaceRow
              key={student.id}
              icon="user"
              title={`${student.name} · ${student.ageBand}`}
              meta={student.classType}
              onPress={() => navigate(TUTOR_PATHS.student(student.id))}
              accessibilityRole="link"
              accessibilityLabel={`${student.name} 학생 상세 열기`}
            />
          ))}
        </View>
      )}
    </WorkspaceCard>
  );

  return (
    <AppNavShell tone="warm" items={dashboardNavItems(state.user, navigate, pathname)}>
      <View style={styles.measure} onLayout={(event: LayoutChangeEvent) => setContentWidth(Math.round(event.nativeEvent.layout.width))}>
        <WorkspacePage maxWidth={1640}>
          <WorkspaceHeader
            eyebrow="선생님 · 홈"
            title={`${teacherTitle(state.user.displayName)}, ${timeOfDayGreeting()}`}
            subtitle={greetingBody}
            right={
              <>
                {isFirstVisit ? (
                  <WorkspaceButton label="새 반 만들기" icon="plus" onPress={() => navigate(TUTOR_PATHS.newClass)} />
                ) : null}
                {topBarHasBell ? null : (
                  <View style={styles.bell}>
                    <NotificationBell token={state.token} />
                  </View>
                )}
              </>
            }
          />

          {nextLesson ? (
            <NextLessonCard
              lesson={nextLesson}
              story={heroStory}
              wide={contentWidth >= 900}
              onOpen={() => navigate(TUTOR_PATHS.lesson(nextLesson.id))}
            />
          ) : null}

          {twoColumn ? (
            <View style={styles.columns}>
              <View style={styles.mainColumn}>{calendarCard}</View>
              <View style={styles.sideColumn}>{pendingCard}</View>
            </View>
          ) : (
            <>
              {calendarCard}
              {pendingCard}
            </>
          )}

          {stories.length > 0 ? (
            <WorkspaceCard>
              <CardHeading
                icon="book"
                title="수업에 쓸 이야기"
                subtitle="수업에 넣기 전에 미리 읽어 볼 수 있어요."
                right={<HeadingLink label="서재 가기" accessibilityLabel="수업에 쓸 이야기 전체 보기" onPress={() => navigate('/tutor/library')} />}
              />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.storyRow}>
                {stories.slice(0, 8).map((story) => (
                  <StoryCard
                    key={story.storyId}
                    size="mini"
                    title={story.title}
                    coverImageUrl={story.coverImageUrl}
                    onPress={() => navigate(storyDestination(story, state))}
                    locked={unlockStateFor(story, state) === 'locked'}
                  />
                ))}
              </ScrollView>
            </WorkspaceCard>
          ) : null}

          {load.status === 'error' ? (
            <WorkspaceCard>
              <ErrorState message={load.message} onRetry={() => setReloadKey((n) => n + 1)} />
            </WorkspaceCard>
          ) : null}
        </WorkspacePage>
      </View>
    </AppNavShell>
  );
}

/* -------------------------------------------------------------------- helpers */

/** 다음 수업 - 첫 이야기 표지 · 상태 · 이름 · 목표 · 칩 · "수업 열기". */
function NextLessonCard({
  lesson,
  story,
  wide,
  onOpen,
}: {
  lesson: Lesson;
  story: StoryCatalogEntry | undefined;
  wide: boolean;
  onOpen: () => void;
}) {
  const inProgress = lesson.status === 'IN_PROGRESS';
  const text = useWorkspaceText();
  return (
    <WorkspaceCard tone="brand">
      <View style={[styles.hero, wide && styles.heroWide]}>
        <CoverLead uri={story?.coverImageUrl} width={wide ? 280 : 200} height={wide ? 176 : 126} />
        <View style={styles.heroBody}>
          <Chip label={inProgress ? '진행 중인 수업' : '다음 수업'} tone={inProgress ? 'warning' : 'brand'} icon={inProgress ? 'clock' : 'calendarDays'} />
          <Text style={text.display} accessibilityRole="header" numberOfLines={2}>
            {lesson.name}
          </Text>
          {lesson.goal ? (
            <Text style={text.body} numberOfLines={2}>
              {lesson.goal}
            </Text>
          ) : null}
          <View style={styles.chipRow}>
            {lesson.scheduledAt ? <Chip label={lessonWhen(lesson.scheduledAt)} icon="clock" /> : null}
            {lesson.classGroupName ? <Chip label={lesson.classGroupName} icon="users" /> : null}
            <Chip label={`학생 ${lesson.students.length}명`} icon="user" />
            {story ? <Chip label={story.title} icon="book" /> : null}
          </View>
        </View>
        <View style={[styles.heroAction, wide && styles.heroActionWide]}>
          <WorkspaceButton label={inProgress ? '수업 이어서 열기' : '수업 열기'} size="lg" arrow onPress={onOpen} />
        </View>
      </View>
    </WorkspaceCard>
  );
}

function statusText(status: Lesson['status']): string | null {
  if (status === 'IN_PROGRESS') return '진행 중';
  if (status === 'COMPLETED') return '완료';
  return null;
}

const styles = StyleSheet.create({
  measure: { flex: 1, width: '100%' },
  bell: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  list: { gap: 10 },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: 20 },
  mainColumn: { flex: 1, minWidth: 0 },
  sideColumn: { width: 420 },
  storyRow: { gap: 16, paddingBottom: 4 },
  hero: { gap: 20 },
  heroWide: { flexDirection: 'row', alignItems: 'center', gap: 28 },
  heroBody: { flex: 1, minWidth: 0, gap: 10 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  heroAction: { alignItems: 'flex-start' },
  heroActionWide: { alignItems: 'flex-end', flexShrink: 0 },
});
