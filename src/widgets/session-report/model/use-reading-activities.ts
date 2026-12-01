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

import { selectReadingActivities, sessionToSource, type ActivitySource, type ReadingActivity } from '../lib/reading-activities';

type Load = { key: string; activities: ReadingActivity[] };

/**
 * 리포트 회차와 이어진 읽기 전 · 읽은 뒤 활동을 불러온다.
 * - 선생님: 선생님 활동 기록(tutor_story_activity)에서 이 학생 · 이 수업 것.
 * - 집에서 읽은 보호자: 이 아이의 활동 기록(child_story_activity).
 * - 선생님 수업을 보는 보호자: 활동 세션 원장. 연결된 학생 것을 서버가 함께 준다. 읽기 전 활동은 원장에 없어서 빠진다.
 * - 반 수업은 선생님에게만 보여 준다. 같은 수업의 학생 기록을 학생 이름과 함께 모은다. 보호자에게는 한 아이 활동으로 나눌 수 없어 부르지 않는다.
 * 꼬마 기자단은 세션 원장에서 기사 메일 상태를 함께 읽는다. 실패하면 조용히 빈 목록으로 둔다(리포트 본문을 막지 않는다).
 */
export function useReadingActivities(token: string, role: string | null, detail: StoryCompletionDetail): ReadingActivity[] {
  const key = [role, detail.id, detail.storyId, detail.childId, detail.tutorStudentId, detail.lessonId].join(':');
  const [load, setLoad] = useState<Load>({ key: '', activities: [] });
  // 분석을 기다리며 상세를 다시 받아도 활동은 다시 부르지 않도록, 처음 받은 상세를 key로 묶어 둔다.
  const [scoped, setScoped] = useState({ key, detail });
  if (scoped.key !== key) setScoped({ key, detail });
  const target = scoped.key === key ? scoped.detail : detail;

  useEffect(() => {
    if (target.sessionKind === 'CLASS' && role !== 'TUTOR') return;
    const controller = new AbortController();
    const scope = { completedAt: target.completedAt, durationSeconds: target.durationSeconds, lessonId: target.lessonId, tutorStudentId: target.tutorStudentId };
    loadSources(token, role, target, controller.signal)
      .then(async (sources) => {
        const selected = selectReadingActivities(sources, scope);
        const withMail = await Promise.all(selected.map(async (activity) => {
          const sessionId = activity.activityType === 'REPORTER' && !activity.mail ? reporterSessionId(sources, activity.id) : null;
          if (!sessionId) return activity;
          const session = await getActivitySession(sessionId, controller.signal).catch(() => null);
          return { ...activity, mail: session?.works?.at(-1)?.mail };
        }));
        if (!controller.signal.aborted) setLoad({ key, activities: withMail });
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoad({ key, activities: [] });
      });
    return () => controller.abort();
  }, [token, role, target, key]);

  return load.key === key ? load.activities : [];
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
  if (!detail.tutorStudentId) return [];
  const sessions = (await listActivitySessions(signal, { tutorStudentId: detail.tutorStudentId })).filter((session) => session.storyId === detail.storyId);
  // 활동마다 최근 세 개만 펼쳐 본다. 범위 밖이면 고르는 단계에서 빠진다.
  const seen = new Map<string, number>();
  const recent = sessions.filter((session) => {
    const count = seen.get(session.activity) ?? 0;
    seen.set(session.activity, count + 1);
    return count < 3;
  });
  const details = await Promise.all(recent.map((session) => getActivitySession(session.id, signal).catch(() => null)));
  return details.flatMap((session) => (session ? sessionToSource(session) ?? [] : []));
}

function fromRecord(row: StoryActivityRecord & { lessonId?: string | null; tutorStudentId?: string | null }): ActivitySource {
  return { id: row.id, activityType: row.activityType, createdAt: row.createdAt, payload: row.payload, lessonId: row.lessonId, tutorStudentId: row.tutorStudentId };
}

function reporterSessionId(sources: ActivitySource[], id: string): string | null {
  const sessionId = sources.find((source) => source.id === id)?.payload.sessionId;
  return typeof sessionId === 'string' && sessionId ? sessionId : null;
}
