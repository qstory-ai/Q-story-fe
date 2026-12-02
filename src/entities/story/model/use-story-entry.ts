import { useEffect, useState } from 'react';

import { fetchStoryEntry, type StoryCatalogEntry } from '../api/story-api';

/**
 * 이야기 한 건을 조용히 받아 온다. 아직 못 받았거나 실패했으면 null이다.
 * 열린 활동(activities)처럼 없어도 화면이 그대로 돌아가는 값을 볼 때 쓴다. storyId가 없으면 부르지 않는다.
 */
export function useStoryEntryQuietly(storyId: string | null | undefined): StoryCatalogEntry | null {
  const [loaded, setLoaded] = useState<{ storyId: string; entry: StoryCatalogEntry } | null>(null);

  useEffect(() => {
    if (!storyId) return undefined;
    let cancelled = false;
    fetchStoryEntry(storyId)
      .then((entry) => {
        if (!cancelled && entry && typeof entry === 'object') setLoaded({ storyId, entry });
      })
      // 못 받으면 호출한 화면이 예전 동작 그대로 간다.
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [storyId]);

  return loaded && loaded.storyId === storyId ? loaded.entry : null;
}
