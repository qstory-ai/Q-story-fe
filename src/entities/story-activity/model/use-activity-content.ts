import { useEffect, useState } from 'react';

import { createPromiseCache } from '@/shared/lib';

import { activityGuideVoice, activityRequest } from '../api/activity-work-api';
import { parseActivityContent, type ActivityContent } from './activity-copy';

// 활동 문구는 자주 안 바뀌니 이야기마다 5분 들고 있는다. 독서 전 → 독서 후 → 활동 화면이 같은 응답을 쓴다.
type LoadedContext = { content: ActivityContent; guideVoice: string | null };
const cache = createPromiseCache<LoadedContext>(5 * 60_000);

function loadContext(storyId: string): Promise<LoadedContext> {
  return cache.get(storyId, async () => {
    const context = await activityRequest<{ content?: unknown; narratorId?: string; guideId?: string | null; characters?: { id: string }[] }>(
      `/v1/stories/${encodeURIComponent(storyId)}/activity-context`,
      new AbortController().signal,
    );
    const guideVoice = context.narratorId
      ? activityGuideVoice({ narratorId: context.narratorId, guideId: context.guideId, characters: (context.characters ?? []).map((person) => ({ id: person.id, name: '' })) })
      : null;
    return { content: parseActivityContent(context.content), guideVoice };
  });
}

export function loadActivityContent(storyId: string): Promise<ActivityContent> {
  return loadContext(storyId).then((loaded) => loaded.content);
}

/** 활동 안내를 읽는 큐돌이 목소리(speakerId). 같은 activity-context 응답을 쓴다. 받기 전이나 실패하면 null. */
export function useActivityGuideVoice(storyId: string | null | undefined): string | null {
  const [loaded, setLoaded] = useState<{ storyId: string; voice: string | null } | null>(null);
  useEffect(() => {
    if (!storyId) return;
    let alive = true;
    loadContext(storyId)
      .then((value) => {
        if (alive) setLoaded({ storyId, voice: value.guideVoice });
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [storyId]);
  return loaded && loaded.storyId === storyId ? loaded.voice : null;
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
