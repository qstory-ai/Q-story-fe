import { useEffect, useRef, useState } from 'react';

import { listReadingProgress, saveReadingProgress, type ReadingProgressEntry, type ReadingProgressInput } from '../api/reading-progress-api';
import { readingProgressReportKey, sanitizeReadingProgress } from './reading-progress';

/**
 * 고른 아이의 서버 진행. 아직 못 받았거나 실패했으면 null이다. 그때 화면은 기기 기록만 쓴다.
 * token이나 childId가 없으면 부르지 않는다.
 */
export function useChildReadingProgress(token: string | null, childId: string | null): ReadingProgressEntry[] | null {
  const [loaded, setLoaded] = useState<{ childId: string; entries: ReadingProgressEntry[] } | null>(null);

  useEffect(() => {
    if (!token || !childId) return undefined;
    let cancelled = false;
    listReadingProgress(token, childId)
      .then((list) => {
        if (!cancelled) setLoaded({ childId, entries: sanitizeReadingProgress(list) });
      })
      // 서버에 아직 없거나(404) 권한이 없어도(401) 화면은 기기 기록으로 그대로 보인다.
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [token, childId]);

  // 다른 아이로 바꾼 직후에 앞 아이 진행이 잠깐 보이지 않게 한다.
  return loaded && loaded.childId === childId ? loaded.entries : null;
}

/**
 * 플레이어의 진행을 서버에 남긴다. 장면이나 상태가 바뀔 때만 한 번 보내고 실패는 조용히 넘긴다.
 * token · childId · report 가운데 하나라도 없으면 보내지 않는다.
 */
export function useReadingProgressSync({
  token,
  childId,
  storyId,
  report,
}: {
  token: string | null;
  childId: string | null;
  storyId: string;
  report: ReadingProgressInput | null;
}) {
  const lastKeyRef = useRef<string | null>(null);
  const status = report?.status ?? null;
  const sceneId = report?.sceneId ?? null;

  useEffect(() => {
    if (!token || !childId || !status) return;
    const input: ReadingProgressInput = { status, ...(sceneId ? { sceneId } : {}) };
    const key = readingProgressReportKey(childId, storyId, input);
    if (lastKeyRef.current === key) return;
    lastKeyRef.current = key;
    // 이어 읽기는 기기 기록으로도 되므로 실패해도 다시 보내지 않는다.
    void saveReadingProgress(token, childId, storyId, input).catch(() => undefined);
  }, [token, childId, storyId, status, sceneId]);
}
