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

import { mergeReadingActivities, toReadingActivity, pickParentSessions, selectReadingActivities, sessionToSource, type ActivitySource, type ReadingActivity } from '../lib/reading-activities';

type Load = { key: string; activities: ReadingActivity[]; status: 'ready' | 'error' };

/**
 * 리포트 회차와 이어진 읽기 전 · 읽은 뒤 활동을 불러온다.
 * - 선생님: 선생님 활동 기록(tutor_story_activity)에서 이 학생 · 이 수업 것.
 * - 집에서 읽은 보호자: 이 아이의 활동 기록(child_story_activity).
 * - 선생님 수업을 보는 보호자: 활동 세션 원장. 서버는 보호자에게 연결된 학생 것만 준다. 읽기 전 활동은 원장에 없어서 빠진다.
 *   반 수업이면 같은 수업 세션만 고른다. 연결된 아이 것만 오므로 다른 아이 활동은 보이지 않는다.
 * - 반 수업을 보는 선생님: 같은 수업의 학생 기록을 학생 이름과 함께 모은다.
 * 꼬마 기자단은 세션 원장에서 기사 메일 상태를 함께 읽는다. 활동 조회 실패는 빈 기록과 구분해 재시도할 수 있다.
 */
export function useReadingActivities(token: string | null, role: string | null, detail: StoryCompletionDetail | null): ReadingActivity[] {
  return useReadingActivitiesState(token, role, detail).activities;
}

export function useReadingActivitiesState(token: string | null, role: string | null, detail: StoryCompletionDetail | null) {
  const [attempt, setAttempt] = useState(0);
  const key = [token, role, detail?.id, detail?.storyId, detail?.childId, detail?.tutorStudentId, detail?.lessonId, attempt].join(':');
  const [load, setLoad] = useState<Load>({ key: '', activities: [], status: 'ready' });
  // 분석을 기다리며 상세를 다시 받아도 활동은 다시 부르지 않도록, 처음 받은 상세를 key로 묶어 둔다.
  const [scoped, setScoped] = useState({ key, detail });
  if (scoped.key !== key) setScoped({ key, detail });
  const target = scoped.key === key ? scoped.detail : detail;

  useEffect(() => {
    if (!token || !target || (role !== 'TUTOR' && role !== 'PARENT')) return;
    const controller = new AbortController();
    loadReadingActivities(token, role, target, controller.signal)
      .then((activities) => {
        if (!controller.signal.aborted) setLoad({ key, activities, status: 'ready' });
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoad({ key, activities: [], status: 'error' });
      });
    return () => controller.abort();
  }, [token, role, target, key]);

  const enabled = Boolean(token && detail && (role === 'TUTOR' || role === 'PARENT'));
  return {
    activities: enabled && load.key === key ? load.activities : [],
    status: !enabled ? 'ready' as const : load.key === key ? load.status : 'loading' as const,
    retry: () => setAttempt(value => value + 1),
  };
}

/** 훅 없이 한 번 불러온다. 인쇄 화면처럼 다 모은 뒤 그려야 하는 곳에서 쓴다. 실패하면 던지므로 부르는 쪽이 빈 목록으로 받는다. */
export async function loadReadingActivities(token: string, role: string | null, detail: StoryCompletionDetail, signal: AbortSignal): Promise<ReadingActivity[]> {
  if (role !== 'TUTOR' && role !== 'PARENT') return [];
  const trialResults = role === 'PARENT' ? await trialActivitiesForCompletion(detail.id, token) : [];
  signal.throwIfAborted();
  const sources = await loadSources(token, role, detail, signal);
  const scope = { completedAt: detail.completedAt, durationSeconds: detail.durationSeconds, lessonId: detail.lessonId, tutorStudentId: detail.tutorStudentId };
  const selected = selectReadingActivities(sources, scope);
  const activities = await Promise.all(selected.map(async (activity) => {
    const sessionId = activity.activityType === 'REPORTER' && !activity.mail ? reporterSessionId(sources, activity.id) : null;
    if (!sessionId) return activity;
    const session = await getActivitySession(sessionId, signal).catch(() => null);
    return { ...activity, mail: session?.works?.at(-1)?.mail };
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
  const sessions = pickParentSessions(await listActivitySessions(signal), detail);
  const details = await Promise.all(sessions.map((session) => getActivitySession(session.id, signal).catch(() => null)));
  return details.flatMap((session) => (session ? sessionToSource(session) ?? [] : []));
}

function fromRecord(row: StoryActivityRecord & { lessonId?: string | null; tutorStudentId?: string | null }): ActivitySource {
  return { id: row.id, activityType: row.activityType, createdAt: row.createdAt, payload: row.payload, lessonId: row.lessonId, tutorStudentId: row.tutorStudentId };
}

function reporterSessionId(sources: ActivitySource[], id: string): string | null {
  const sessionId = sources.find((source) => source.id === id)?.payload.sessionId;
  return typeof sessionId === 'string' && sessionId ? sessionId : null;
}
