import { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { useParams } from 'react-router-dom';

import { clearLocalStoryProgress } from '@/entities/analytics';
import { describeStoryLoadFailure, loadStoryPackage, type StoryRuntimePackage } from '@/entities/story';
import { useQaSession } from '@/shared/qa';
import { LoadingState, SafeAreaView } from '@/shared/ui';

import { qaReaderEntry } from '../model/qa';
import { OneStoryPage } from './OneStoryPage';

/**
 * QA 작업 공간의 독서 중 플레이어(/admin/qa/:storyId/reading). 실제 플레이어를 그대로 띄우고,
 * 고른 단계에 맞춰 시작 화면에 두거나 그 장면부터 바로 읽는다.
 */
export function QaStoryPlayer() {
  const qa = useQaSession();
  const { storyId } = useParams<{ storyId: string }>();
  const [state, setState] = useState<{ storyPackage: StoryRuntimePackage } | { error: string } | null>(null);

  useEffect(() => {
    if (!storyId) return;
    let active = true;
    // 단계마다 같은 화면에서 시작하도록 이 기기에 남은 이어 읽기 기록을 지운다.
    clearLocalStoryProgress();
    loadStoryPackage(storyId)
      .then((storyPackage) => { if (active) setState({ storyPackage }); })
      .catch((error: unknown) => { if (active) setState({ error: describeStoryLoadFailure(error).message }); });
    return () => { active = false; };
  }, [storyId]);

  if (!state) {
    return <SafeAreaView style={{ flex: 1, justifyContent: 'center' }}><LoadingState label="이야기를 준비하고 있어요." /></SafeAreaView>;
  }
  if ('error' in state) {
    return <SafeAreaView style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}><Text accessibilityLiveRegion="assertive">{state.error}</Text></SafeAreaView>;
  }
  const { entry, startSceneId } = qaReaderEntry(state.storyPackage.presentation.scenes, qa?.step ?? 'start');
  return <OneStoryPage storyPackage={state.storyPackage} entry={entry} startSceneId={startSceneId} />;
}
