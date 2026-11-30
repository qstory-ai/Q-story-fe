import { useCallback, useRef } from 'react';

import { useAuth } from '@/entities/auth';
import { useChildren } from '@/entities/child';
import { createStoryActivity, fitsStoryActivityPayload, type StoryActivityPayload, type StoryActivityType } from '@/entities/story-activity';

import { activityChildId } from '../lib/activity-child';

/**
 * 활동이 끝났을 때 결과를 서버에 한 번 남기는 함수를 돌려준다.
 * 보호자 로그인과 고른 아이가 있을 때만 보낸다. 실패는 조용히 넘기고 다시 보내지 않는다.
 * 화면은 활동의 마지막 단계에 들어설 때 effect에서 부른다. 여러 번 불러도 한 번만 나간다.
 */
export function useSaveStoryActivity(
  storyId: string | undefined,
  activityType: StoryActivityType,
  /** 주소에 실려 온 아이(?childId=). 없으면 지금 선택된 아이. */
  requestedChildId?: string | null,
): (payload: StoryActivityPayload) => void {
  const { state } = useAuth();
  const { children, selectedChild } = useChildren();
  const sentRef = useRef(false);

  const isParent = state.status === 'authenticated' && state.user.role === 'PARENT';
  const token = state.status === 'authenticated' ? state.token : null;
  const childId = activityChildId({
    isParent,
    childIds: children.map((child) => child.id),
    selectedChildId: selectedChild?.id,
    requestedChildId,
  });

  return useCallback(
    (payload: StoryActivityPayload) => {
      if (sentRef.current || !token || !childId || !storyId) return;
      if (!fitsStoryActivityPayload(payload)) return;
      sentRef.current = true;
      void createStoryActivity(token, childId, { storyId, activityType, payload }).catch(() => undefined);
    },
    [token, childId, storyId, activityType],
  );
}
