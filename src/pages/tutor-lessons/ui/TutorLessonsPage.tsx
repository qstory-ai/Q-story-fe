import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigate, useLocation } from 'react-router-dom';

import { AppNavShell, ErrorState, LoadingState } from '@/shared/ui';
import { messageForError } from '@/shared/api';
import { TUTOR_PATHS, dashboardNavItems, useAuth, useRoleGuard } from '@/entities/auth';
import { listLessons, type Lesson, type LessonStatus } from '@/entities/lesson';
import { LessonFormModal } from '@/features/lesson-form';
import {
  Chip,
  DateLead,
  EmptyBlock,
  RowIconButton,
  SegmentTabs,
  WorkspaceButton,
  WorkspaceCard,
  WorkspaceHeader,
  WorkspacePage,
  WorkspaceRow,
  useWorkspaceText,
} from '@/widgets/tutor-workspace';

type Tab = 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED';

const TABS: { key: Tab; label: string }[] = [
  { key: 'SCHEDULED', label: '예정된 수업' },
  { key: 'IN_PROGRESS', label: '진행 중' },
  { key: 'COMPLETED', label: '완료' },
];

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; lessons: Lesson[]; tab: Tab; reloadKey: number }
  | { status: 'error'; message: string };

/**
 * 선생님 "수업" 탭(/tutor/lessons). 상단 서브탭 세 개(예정/진행/완료)로 lesson.status를 필터하고, 각 카드
 * 탭 → /tutor/lessons/{id} 상세 페이지로 이동. '새 수업 만들기'는 LessonFormModal.
 * 반과 학생은 "반·학생" 탭(/tutor/classes)이 맡고, 이 화면은 "수업" 축만 다룬다.
 */
export function TutorLessonsPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { state } = useAuth();
  const [tab, setTab] = useState<Tab>('SCHEDULED');
  const [load, setLoad] = useState<LoadState>({ status: 'loading' });
  const [formOpen, setFormOpen] = useState(false);
  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const text = useWorkspaceText();

  useRoleGuard(navigate, ['TUTOR']);

  const token = state.status === 'authenticated' ? state.token : null;

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    // 이전 데이터는 그대로 두고 응답 도착 시 갈아 낀다(setState-in-effect 규칙 회피).
    listLessons(token, { status: tab as LessonStatus })
      .then((lessons) => {
        if (!cancelled) setLoad({ status: 'ready', lessons, tab, reloadKey });
      })
      .catch((failure: unknown) => {
        if (cancelled) return;
        const message = messageForError(failure, '수업 목록을 불러오지 못했어요.');
        setLoad({ status: 'error', message });
      });
    return () => {
      cancelled = true;
    };
  }, [token, tab, reloadKey]);

  const refresh = useCallback(() => setReloadKey((n) => n + 1), []);
  // 탭을 바꾼 직후에는 앞 탭 목록이 남아 있다 - 다른 탭의 수업이 잠깐 보이지 않게 새 응답이 올 때까지 불러오는 중으로 둔다.
  // 새로 만든 뒤 다시 불러올 때(reloadKey)는 지금 목록을 둔 채 아래에 작게 알린다.
  const staleTab = load.status === 'ready' && load.tab !== tab;
  const refreshing = load.status === 'ready' && !staleTab && load.reloadKey !== reloadKey;

  if (state.status !== 'authenticated') return null;

  return (
    <AppNavShell tone="warm" items={dashboardNavItems(state.user, navigate, pathname)} onBack={() => navigate('/tutor')}>
      <WorkspacePage>
        <WorkspaceHeader
          eyebrow="선생님 · 수업"
          title="수업"
          subtitle="예정 · 진행 중 · 완료 수업을 나눠 보고, 누르면 수업 상세로 가요."
          right={<WorkspaceButton label="새 수업 만들기" icon="plus" onPress={() => setFormOpen(true)} />}
        />

        <WorkspaceCard>
          <SegmentTabs
            accessibilityLabel="수업 상태"
            options={TABS.map((entry) => ({ value: entry.key, label: entry.label }))}
            value={tab}
            onChange={setTab}
          />

          {refreshing && <Text style={text.muted}>목록을 새로 불러오는 중이에요…</Text>}
          {load.status === 'loading' || staleTab ? (
            <LoadingState label="수업을 불러오는 중이에요…" />
          ) : load.status === 'error' ? (
            <ErrorState message={load.message} onRetry={refresh} />
          ) : load.status === 'ready' && load.lessons.length === 0 && !refreshing ? (
            <EmptyForTab tab={tab} onNewLesson={() => setFormOpen(true)} />
          ) : load.status === 'ready' ? (
            <View style={styles.list}>
              {load.lessons.map((lesson) => (
                <LessonRow
                  key={lesson.id}
                  lesson={lesson}
                  onPress={() => navigate(TUTOR_PATHS.lesson(lesson.id))}
                  onEdit={lesson.status === 'SCHEDULED' ? () => setEditingLesson(lesson) : undefined}
                />
              ))}
            </View>
          ) : null}
        </WorkspaceCard>
      </WorkspacePage>

      {/* key로 open/closed(+ 편집 대상)를 걸어 열 때마다 폼을 초기값으로 remount한다. */}
      <LessonFormModal
        key={editingLesson ? `edit:${editingLesson.id}:${editingLesson.updatedAt}` : formOpen ? 'open' : 'closed'}
        visible={formOpen || editingLesson != null}
        editing={editingLesson}
        onClose={() => {
          setFormOpen(false);
          setEditingLesson(null);
        }}
        onCreated={refresh}
        onSaved={() => {
          refresh();
          setEditingLesson(null);
        }}
      />
    </AppNavShell>
  );
}

/* -------------------------------------------------------------- inner */

/**
 * onEdit은 카드 Pressable과 형제인 트레일링 버튼으로 둔다 - 웹 DOM에서 Pressable을 중첩하면
 * 클릭이 둘 다에 전달돼 편집을 누르면 상세로도 이동해 버린다. WorkspaceRow 의 trailingAction 이 그 자리다.
 */
function LessonRow({
  lesson,
  onPress,
  onEdit,
}: {
  lesson: Lesson;
  onPress: () => void;
  onEdit?: () => void;
}) {
  return (
    <WorkspaceRow
      accessibilityRole="link"
      accessibilityLabel={`${lesson.name} 수업 상세 열기`}
      onPress={onPress}
      lead={
        <DateLead
          day={lesson.scheduledAt ? formatShortDate(lesson.scheduledAt) : '일정 미정'}
          time={lesson.scheduledAt ? formatShortTime(lesson.scheduledAt) : null}
        />
      }
      title={lesson.name}
      body={lesson.goal}
      chips={
        <>
          <Chip label={`학생 ${lesson.students.length}명`} tone="brand" />
          <Chip label={`이야기 ${lesson.storyIds.length}편`} />
        </>
      }
      trailingAction={
        onEdit ? <RowIconButton icon="pencil" accessibilityLabel={`${lesson.name} 수업 편집`} onPress={onEdit} /> : undefined
      }
    />
  );
}

function EmptyForTab({ tab, onNewLesson }: { tab: Tab; onNewLesson: () => void }) {
  // 각 탭별 empty title + body + CTA를 명시. SCHEDULED만 새 수업 만들기 유도 -
  // IN_PROGRESS/COMPLETED는 시스템 상태이지 유도할 액션이 아니다.
  if (tab === 'SCHEDULED') {
    return (
      <EmptyBlock
        icon="calendarDays"
        title="예정된 수업이 없어요"
        body="새 수업을 만들어 시작해 보세요."
        cta={{ label: '새 수업 만들기', icon: 'plus', onPress: onNewLesson }}
      />
    );
  }
  return tab === 'IN_PROGRESS' ? (
    <EmptyBlock icon="clock" title="진행 중인 수업이 없어요" body="예정된 수업을 시작하면 여기에 표시돼요." />
  ) : (
    <EmptyBlock icon="check" title="완료된 수업이 없어요" body="수업을 마치면 여기에 기록이 남아요." />
  );
}

const SHORT_DATE_FORMAT = new Intl.DateTimeFormat('ko-KR', { month: 'short', day: 'numeric' });
const SHORT_TIME_FORMAT = new Intl.DateTimeFormat('ko-KR', { hour: 'numeric', minute: '2-digit' });

function formatShortDate(iso: string) {
  return SHORT_DATE_FORMAT.format(new Date(iso));
}

function formatShortTime(iso: string) {
  return SHORT_TIME_FORMAT.format(new Date(iso));
}

const styles = StyleSheet.create({
  list: { gap: 10 },
});
