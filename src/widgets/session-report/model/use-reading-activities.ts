import { trialActivitiesForCompletion } from '@/entities/trial-session';
import { useEffect, useState } from 'react';

import {
  getActivitySession,
  listActivitySessions,
  listStoryActivities,
  listTutorStoryActivities,
  type StoryActivityRecord,
} from '@/entities/story-activity';
import type { StoryCompletionDetail } from '@/entities/story-completion';
import { listTutorStudents } from '@/entities/tutor';
import { messageForError } from '@/shared/api';

import { mergeReadingActivities, pickParentSessions, selectReadingActivities, sessionToSource, toReadingActivity, type ActivitySource, type ReadingActivity } from '../lib/reading-activities';

type Load = { key: string; status: 'loading' | 'ready' | 'error'; activities: ReadingActivity[]; message?: string };

/**
 * 리포트 회차와 이어진 읽기 전 · 읽은 뒤 활동을 불러온다.
 * - 선생님: 선생님 활동 기록(tutor_story_activity)에서 이 학생 · 이 수업 것.
 * - 집에서 읽은 보호자: 이 아이의 활동 기록(child_story_activity).
 * - 선생님 수업을 보는 보호자: 활동 세션 원장. 서버는 보호자에게 연결된 학생 것만 준다. 읽기 전 활동은 원장에 없어서 빠진다.
 *   반 수업이면 같은 수업 세션만 고른다. 연결된 아이 것만 오므로 다른 아이 활동은 보이지 않는다.
 * - 반 수업을 보는 선생님: 같은 수업의 학생 기록을 학생 이름과 함께 모은다.
 * 활동 조회 실패를 빈 기록과 구분한다. 본문은 유지하고 활동 영역에서 다시 불러올 수 있다.
 */
export function useReadingActivities(token: string | null, role: string | null, detail: StoryCompletionDetail | null): ReadingActivity[] {
  return useReadingActivitiesState(token, role, detail).activities;
}

export function useReadingActivitiesState(token: string | null, role: string | null, detail: StoryCompletionDetail | null) {
  const [attempt, setAttempt] = useState(0);
  const key = [token, role, detail?.id, detail?.storyId, detail?.childId, detail?.tutorStudentId, detail?.lessonId, attempt].join(':');
  const [load, setLoad] = useState<Load>({ key: '', status: 'loading', activities: [] });
  // 분석을 기다리며 상세를 다시 받아도 활동은 다시 부르지 않도록, 처음 받은 상세를 key로 묶어 둔다.
  const [scoped, setScoped] = useState({ key, detail });
  if (scoped.key !== key) setScoped({ key, detail });
  const target = scoped.key === key ? scoped.detail : detail;

  useEffect(() => {
    if (!token || !target || (role !== 'TUTOR' && role !== 'PARENT')) return;
    const controller = new AbortController();
    loadReadingActivities(token, role, target, controller.signal)
      .then((activities) => {
        if (!controller.signal.aborted) setLoad({ key, status: 'ready', activities });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setLoad({ key, status: 'error', activities: [], message: messageForError(error, '활동 기록을 불러오지 못했어요.') });
      });
    return () => controller.abort();
  }, [token, role, target, key]);

  const enabled = Boolean(token && detail && (role === 'TUTOR' || role === 'PARENT'));
  const current: Load = !enabled ? { key, status: 'ready', activities: [] } : load.key === key ? load : { key, status: 'loading', activities: [] };
  return { ...current, retry: () => setAttempt(value => value + 1) };
}

/** 인쇄도 같은 조회를 쓴다. 필수 활동 조회 실패는 전파해 누락된 인쇄물을 만들지 않는다. */
export async function loadReadingActivities(token: string, role: string | null, detail: StoryCompletionDetail, signal: AbortSignal): Promise<ReadingActivity[]> {
  if (role !== 'TUTOR' && role !== 'PARENT') return [];
  // 무료체험 결과는 서버 기록과 합친다. 같은 활동이면 더 최근 것을 남긴다.
  const trialResults = role === 'PARENT' ? await trialActivitiesForCompletion(detail.id, token) : [];
  signal.throwIfAborted();
  const sources = await loadSources(token, role, detail, signal);
  const scope = { readingSessionRef: detail.readingSessionRef, sessionId: detail.sessionId, completedAt: detail.completedAt, durationSeconds: detail.durationSeconds, lessonId: detail.lessonId, tutorStudentId: detail.tutorStudentId };
  const selected = selectReadingActivities(sources, scope);
  const activities = await Promise.all(selected.map(async (activity) => {
    const source = sources.find(source => source.id === activity.id);
    const sessionId = source?.payload.sessionId;
    if (activity.activityType === 'PRE_READING' || typeof sessionId !== 'string' || source?.payload.images) return activity;
    if (!sessionId) return activity;
    const session = await getActivitySession(sessionId, signal);
    // Old payloads are untrusted references: never attach another child's or another activity's media.
    if (session.storyId !== detail.storyId || session.activity !== activity.activityType
        || (detail.childId && session.childId !== detail.childId)
        || (source.tutorStudentId && session.tutorStudentId !== source.tutorStudentId)) return activity;
    return toReadingActivity({ ...source, mail: session.works?.at(-1)?.mail,
      payload: { ...source.payload, images: session.images ?? [] } }) ?? activity;
  }));
  return mergeReadingActivities(trialResults.flatMap(source => toReadingActivity(source) ?? []), activities);
}

async function loadSources(token: string, role: string | null, detail: StoryCompletionDetail, signal: AbortSignal): Promise<ActivitySource[]> {
  if (role === 'TUTOR') {
    const [rows, students] = await Promise.all([
      listTutorStoryActivities(token, detail.storyId),
      listTutorStudents(token).catch(() => []),
    ]);
    const names = new Map(students.map((student) => [student.id, student.name]));
    return rows.map((row) => ({ ...fromRecord(row), learnerName: row.tutorStudentId ? names.get(row.tutorStudentId) : undefined }));
  }
  if (role !== 'PARENT') return [];
  if (detail.sessionKind === 'HOME') return detail.childId ? (await listStoryActivities(token, detail.childId, detail.storyId)).map(fromRecord) : [];
  const sessions = pickParentSessions(await listActivitySessions(signal, { readingSessionRef: detail.readingSessionRef ?? undefined }), detail);
  const details = await Promise.all(sessions.map((session) => getActivitySession(session.id, signal)));
  return details.flatMap((session) => sessionToSource(session) ?? []);
}

function fromRecord(row: StoryActivityRecord & { lessonId?: string | null; tutorStudentId?: string | null }): ActivitySource {
  return { id: row.id, activityType: row.activityType, createdAt: row.createdAt, payload: row.payload, lessonId: row.lessonId, tutorStudentId: row.tutorStudentId };
}
