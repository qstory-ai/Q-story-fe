import { useEffect, useState } from 'react';

import { createPromiseCache } from '@/shared/lib';

import { activityRequest } from '../api/activity-work-api';
import { parseActivityContent, type ActivityContent } from './activity-copy';

// 활동 문구는 자주 안 바뀌니 이야기마다 5분 들고 있는다. 독서 전 → 독서 후 → 활동 화면이 같은 응답을 쓴다.
const cache = createPromiseCache<ActivityContent>(5 * 60_000);

export function loadActivityContent(storyId: string): Promise<ActivityContent> {
  return cache.get(storyId, async () => {
    const context = await activityRequest<{ content?: unknown }>(
      `/v1/stories/${encodeURIComponent(storyId)}/activity-context`,
      new AbortController().signal,
    );
    return parseActivityContent(context.content);
  });
}

/** 그 이야기의 활동 문구. 받기 전이나 실패하면 null이고 화면은 기본 문구를 쓴다. */
export function useActivityContent(storyId: string | null | undefined): ActivityContent | null {
  const [loaded, setLoaded] = useState<{ storyId: string; content: ActivityContent } | null>(null);
  useEffect(() => {
    if (!storyId) return;
    let alive = true;
    loadActivityContent(storyId)
      .then((content) => {
        if (alive) setLoaded({ storyId, content });
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [storyId]);
  return loaded && loaded.storyId === storyId ? loaded.content : null;
}
