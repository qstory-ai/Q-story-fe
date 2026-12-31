import { useLocation, useNavigate, useParams } from 'react-router-dom';

import { afterReadingKinds, useStoryEntryQuietly } from '@/entities/story';
import { useQaSession } from '@/shared/qa';

import { afterReadingPath, moreActivitiesState, type AfterReadingActivity } from '../lib/more-activities';

/**
 * 활동 완료 화면의 [다른 독후활동 하기]. 누르면 활동 고르기 화면으로 돌아가고 마친 활동에는 완료 표시가 붙는다.
 * 이야기 정보를 받기 전, QA 미리보기, 모험대 동화, 남은 활동이 없을 때는 null이라 버튼이 안 보인다.
 */
export function useMoreActivities(current: AfterReadingActivity, beforeLeave?: () => void): (() => void) | null {
  const qa = useQaSession();
  const { storyId } = useParams<{ storyId: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const story = useStoryEntryQuietly(storyId);
  if (qa || !storyId || !story) return null;
  const next = moreActivitiesState(current, location.state, { allowed: afterReadingKinds(story), program: story.adventurePass === true });
  if (!next) return null;
  return () => {
    beforeLeave?.();
    navigate(afterReadingPath(storyId, location.search), { state: next });
  };
}
