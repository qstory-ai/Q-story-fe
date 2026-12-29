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
  /**
   * 마지막 단계 전에 미리 저장하고, 내용이 바뀌면 다시 저장한다. 같은 내용이면 보내지 않는다.
   * 아이가 마지막 버튼을 누르지 않고 나가도 리포트에 결과가 남게 하려는 것이다. 리포트는 같은 활동의 가장 최근 기록을 쓴다.
   * 무료체험은 저장이 곧 활동 완료 표시라 미리 저장하지 않고, 마지막 단계(final)에서 save처럼 한 번만 저장한다.
   */
  const update = useCallback((payload: StoryActivityPayload, final = false) => {
    if (trial) {
      if (final && !attempts.current.has(scope)) send(payload);
      return;
    }
    const withSession = { ...payload, ...(readingSessionId ? { readingSessionId } : {}) };
    const attempt = attempts.current.get(scope);
    // 같은 내용이 실패했으면 여기서 다시 보내지 않는다(화면이 다시 그려질 때마다 부르므로). 다시 시도는 retry로 한다.
    if (attempt && JSON.stringify(attempt.payload) === JSON.stringify(withSession)) return;
    // 저장 중이면 이번 것은 건너뛴다. 저장이 끝나 화면이 다시 그려질 때 화면이 최신 내용으로 다시 부른다.
    if (attempt?.pending) return;
    send(payload);
  }, [trial, readingSessionId, scope, send]);
  const retry = () => {
    const attempt = attempts.current.get(scope);
    if (attempt && results[scope]?.status === 'error') send(attempt.payload);
  };
  const dismissError = () => setResults((previous) => ({ ...previous, [scope]: { ...previous[scope], showError: false } }));

  return { save, update, retry, dismissError, status: results[scope]?.status ?? 'idle', showError: results[scope]?.showError ?? false };
}
