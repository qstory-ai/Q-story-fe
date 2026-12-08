import { useEffect, useState } from 'react';
import type { ImageSourcePropType } from 'react-native';

import { listStories, type StoryRuntimePackage } from '@/entities/story';

/**
 * 리포트 사이드바 "작품 정보"의 표지. 서재 목록(캐시)의 표지를 먼저 쓰고, 목록을 못 받거나 표지가 없으면
 * 이야기 첫 장면 그림으로 대신한다.
 */
export function useStoryCover(storyPackage: StoryRuntimePackage): ImageSourcePropType | null {
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const storyId = storyPackage.storyId;
  useEffect(() => {
    let cancelled = false;
    listStories()
      .then((stories) => {
        if (cancelled) return;
        setCoverUrl(stories.find((story) => story.storyId === storyId)?.coverImageUrl ?? null);
      })
      .catch(() => {
        if (!cancelled) setCoverUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [storyId]);
  if (coverUrl) return { uri: coverUrl };
  const firstVisual = storyPackage.presentation.scenes[0]?.visuals[0]?.assetId;
  return firstVisual ? (storyPackage.illustrationForAssetId(firstVisual) as ImageSourcePropType) : null;
}
