import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { AppNavShell, ErrorState, LoadingState } from '@/shared/ui';
import { messageForError } from '@/shared/api';
import { useBackOr } from '@/shared/lib';
import {
  ORGANIZATION_PATHS,
  TUTOR_PATHS,
  addClassStudent,
  dashboardNavItems,
  fetchClass,
  listClassStudents,
  useAuth,
  type ClassResponse,
} from '@/entities/auth';
import { ClassLinkStage, emptyRosterRow, isFilledRow, type RosterDraftRow } from '@/widgets/class-link';

import { CreatedStep } from './CreatedStep';
import { InviteStep } from './InviteStep';
import { RegisterStep, ReviewStep } from './RosterSteps';

type Step = 'created' | 'register' | 'review' | 'invite';
const STEPS: readonly Step[] = ['created', 'register', 'review', 'invite'];

type LoadState =
  | { key: string; status: 'loading' }
  | { key: string; status: 'ready'; classGroup: ClassResponse; existingCount: number }
  | { key: string; status: 'error'; message: string };

function initialRows(): RosterDraftRow[] {
  return [emptyRosterRow(), emptyRosterRow(), emptyRosterRow()];
}

/**
 * 반 만든 뒤 이어지는 화면(반 연동 시안 CLS-01~04). 반 코드 확인 → 아이들 등록 → 등록 내용 확인 → 보호자 안내 보내기.
 * 단계는 ?step=으로 두어 브라우저 뒤로 가기가 앞 단계로 돌아간다. 아이 등록은 기존 반 학생 추가 API를 한 명씩 부른다
 * (보호자 번호 뒤 4자리·출생연도 포함). 반 관리 화면의 "아이 추가 · 정보 수정"도 여기 등록 단계로 들어온다.
 */
export function ClassSetupPage() {
  const { classId } = useParams<{ classId: string }>();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { state } = useAuth();
  const role = state.status === 'authenticated' ? state.user.role : null;
  const viewer = role === 'TUTOR' || role === 'DIRECTOR' ? role : null;
  const paths = viewer === 'DIRECTOR' ? ORGANIZATION_PATHS : TUTOR_PATHS;
  const detailPath = classId ? paths.classDetail(classId) : paths.classes;
  const goBack = useBackOr(detailPath);
  const stepParam = searchParams.get('step') as Step | null;
  const step: Step = stepParam && STEPS.includes(stepParam) ? stepParam : 'created';
  const [rows, setRows] = useState<RosterDraftRow[]>(initialRows);
  const [attempt, setAttempt] = useState(0);
  const key = `${classId ?? ''}:${attempt}`;
  const [load, setLoad] = useState<LoadState>({ key, status: 'loading' });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [registeredCount, setRegisteredCount] = useState(0);

  useEffect(() => {
    if (state.status === 'loading') return;
    if (!viewer) navigate('/', { replace: true });
  }, [state.status, viewer, navigate]);

  const token = state.status === 'authenticated' ? state.token : null;

  useEffect(() => {
    if (!token || !classId || !viewer) return;
    let cancelled = false;
    Promise.all([fetchClass(token, classId), listClassStudents(token, classId).catch(() => [])])
      .then(([classGroup, students]) => {
        if (!cancelled) setLoad({ key, status: 'ready', classGroup, existingCount: students.length });
      })
      .catch((failure: unknown) => {
        if (!cancelled) setLoad({ key, status: 'error', message: messageForError(failure, '반 정보를 불러오지 못했어요.') });
      });
    return () => {
      cancelled = true;
    };
  }, [token, classId, viewer, key]);

  const goStep = useCallback(
    (next: Step) => {
      setSearchParams(next === 'created' ? {} : { step: next });
    },
    [setSearchParams],
  );

  if (state.status !== 'authenticated' || !viewer || !classId) return null;
  const effective: LoadState = load.key === key ? load : { key, status: 'loading' };
  const nav = dashboardNavItems(state.user, navigate, pathname);

  if (effective.status !== 'ready') {
    return (
      <AppNavShell tone="warm" items={nav}>
        <ClassLinkStage title="반 준비하기" onBack={goBack}>
          {effective.status === 'loading' ? (
            <LoadingState label="반 정보를 불러오는 중이에요…" />
          ) : (
            <ErrorState message={effective.message} onRetry={() => setAttempt((n) => n + 1)} />
          )}
        </ClassLinkStage>
      </AppNavShell>
    );
  }

  const { classGroup, existingCount } = effective;
  const filled = rows.filter(isFilledRow);

  async function register(ready: RosterDraftRow[]) {
    if (!token || !classId) return;
    setSubmitting(true);
    setSubmitError(null);
    let done = 0;
    try {
      // 한 명씩 올린다 - 중간에 실패하면 올라간 줄은 빼고 남은 줄을 그대로 두어 다시 시도할 수 있게 한다.
      for (const row of ready) {
        const year = row.birthYear.trim();
        await addClassStudent(token, classId, row.name.trim(), { phoneLast4: row.phoneLast4.trim() }, { birthYear: year ? Number(year) : null });
        done += 1;
      }
      setRegisteredCount((n) => n + done);
      setRows(initialRows());
      goStep('invite');
    } catch (failure: unknown) {
      const doneKeys = new Set(ready.slice(0, done).map((row) => row.key));
      setRows((current) => current.filter((row) => !doneKeys.has(row.key)));
      setRegisteredCount((n) => n + done);
      setSubmitError(
        `${done > 0 ? `${done}명은 등록했어요. ` : ''}${messageForError(failure, '아이를 등록하지 못했어요. 잠시 후 다시 시도해 주세요.')}`,
      );
    } finally {
      setSubmitting(false);
    }
  }

  let body;
  if (step === 'created') {
    body = (
      <CreatedStep
        classGroup={classGroup}
        onBack={goBack}
        onRegister={() => goStep('register')}
        onLater={() => navigate(detailPath, { replace: true })}
      />
    );
  } else if (step === 'register' || (step === 'review' && filled.length === 0)) {
    body = (
      <RegisterStep
        rows={rows}
        onChange={setRows}
        existingCount={existingCount + registeredCount}
        onBack={() => goStep('created')}
        onNext={() => goStep('review')}
      />
    );
  } else if (step === 'review') {
    body = (
      <ReviewStep
        rows={rows}
        onChange={setRows}
        existingCount={existingCount + registeredCount}
        submitting={submitting}
        error={submitError}
        onBack={() => goStep('register')}
        onSubmit={(ready) => {
          void register(ready);
        }}
      />
    );
  } else {
    body = (
      <InviteStep
        classGroup={classGroup}
        teacherName={state.user.displayName}
        onBack={() => goStep('created')}
        onDone={() => navigate(detailPath)}
      />
    );
  }

  return (
    <AppNavShell tone="warm" items={nav}>
      {body}
    </AppNavShell>
  );
}
