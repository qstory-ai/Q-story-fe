import { useLocation, useParams } from 'react-router-dom';

import { libraryPathForAuth, useAuth } from '@/entities/auth';
import { useQaSession } from '@/shared/qa';

import { activityExit } from '../lib/reading-flow';

export function useActivityExit(beforeReading = false) {
  const qa = useQaSession();
  const { search } = useLocation();
  const { storyId } = useParams<{ storyId: string }>();
  const { state: auth } = useAuth();
  if (qa) return { path: `/admin?story=${encodeURIComponent(storyId ?? '')}&activity=${qa.activity}`, label: 'QA 목록으로' };
  return activityExit(search, libraryPathForAuth(auth), beforeReading, {
    storyId,
    // 로그인 확인 중(loading)에는 서재로 둔다. 확인이 끝나면 다시 그린다.
    anonymous: auth.status === 'anonymous',
  });
}
