import { useCallback, useRef, useState } from 'react';

import { useLocation } from 'react-router-dom';

import { useAuth } from '@/entities/auth';
import { useTrialSession } from '@/entities/trial-session';
import { useChildren } from '@/entities/child';
import { createStoryActivity, createTutorStoryActivity, fitsStoryActivityPayload, type StoryActivityPayload, type StoryActivityType } from '@/entities/story-activity';

import { activityChildId } from '../lib/activity-child';

/**
 * 활동이 끝났을 때 결과를 저장하고 저장 상태·재시도 동작을 제공한다.
 * 보호자 로그인과 고른 아이가 있을 때만 보낸다. 같은 대상에 대한 중복 요청을 막고 실패는 명시적으로 재시도한다.
 * 화면은 활동의 마지막 단계에 들어설 때 save를 부르고, 오류 안내에는 같은 결과의 retry/dismissError를 연결한다.
 */
export function useSaveStoryActivity(
  storyId: string | undefined,
  activityType: StoryActivityType,
  /** 주소에 실려 온 아이(?childId=). 없으면 지금 선택된 아이. */
  requestedChildId?: string | null,
) {
  const { state } = useAuth();
  const trial = useTrialSession();
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  const lessonId = params.get('lessonId') ?? undefined;
  const tutorStudentId = params.get('tutorStudentId') ?? undefined;
  const readingSessionId = params.get('readingSessionId') ?? undefined;
  const isTutor = state.status === 'authenticated' && state.user.role === 'TUTOR';
  const { children, selectedChild } = useChildren();
  const attempts = useRef(new Map<string, { payload: StoryActivityPayload; pending: boolean }>());
  const [results, setResults] = useState<Record<string, { status: 'saving' | 'saved' | 'error'; showError: boolean }>>({});

  const isParent = state.status === 'authenticated' && state.user.role === 'PARENT';
  const token = state.status === 'authenticated' ? state.token : null;
  const childId = activityChildId({
    isParent,
    childIds: children.map((child) => child.id),
    selectedChildId: selectedChild?.id,
    requestedChildId,
  });
  const scope = JSON.stringify([state.status === 'authenticated' ? state.user.id : null, childId, lessonId, tutorStudentId, storyId, activityType, readingSessionId]);

  const send = useCallback(
    (payload: StoryActivityPayload) => {
      if ((!trial && (!token || (!childId && !isTutor))) || !storyId || attempts.current.get(scope)?.pending) return;
      const update = (status: 'saving' | 'saved' | 'error') => setResults((previous) => ({
        ...previous, [scope]: { status, showError: status === 'error' || (status === 'saving' && Boolean(previous[scope]?.showError)) },
      }));
      payload = { ...payload, ...(readingSessionId ? { readingSessionId } : {}) };
      const attempt = { payload, pending: false };
      attempts.current.set(scope, attempt);
      if (!fitsStoryActivityPayload(payload)) {
        update('error');
        return;
      }
      update('saving');
      attempt.pending = true;
      if (trial) trial.patch(activityType, { result: payload, completed: true });
      void (trial ? trial.flush() : isTutor ? createTutorStoryActivity(token!, { storyId, activityType, payload, lessonId, tutorStudentId })
        : createStoryActivity(token!, childId!, { storyId, activityType, payload })).then(
        () => { attempt.pending = false; update('saved'); },
        () => { attempt.pending = false; update('error'); },
      );
    },
    [trial, token, childId, isTutor, lessonId, tutorStudentId, readingSessionId, storyId, activityType, scope, setResults],
  );
  const save = useCallback((payload: StoryActivityPayload) => {
    if (!attempts.current.has(scope)) send(payload);
  }, [scope, send]);
  const retry = () => {
    const attempt = attempts.current.get(scope);
    if (attempt && results[scope]?.status === 'error') send(attempt.payload);
  };
  const dismissError = () => setResults((previous) => ({ ...previous, [scope]: { ...previous[scope], showError: false } }));

  return { save, retry, dismissError, status: results[scope]?.status ?? 'idle', showError: results[scope]?.showError ?? false };
}
