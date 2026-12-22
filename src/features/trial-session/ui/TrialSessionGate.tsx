import { useEffect, useLayoutEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { Text, View } from 'react-native';
import { useAuth } from '@/entities/auth';
import { getBetaSessionId } from '@/entities/analytics';
import { openTrial, TrialContext, type TrialStore } from '@/entities/trial-session';
import { loadStoryPackage } from '@/entities/story';
import { setTrialRequestToken } from '@/shared/api';
import { ActionButton } from '@/shared/ui';
import { openQaSampleTrial, qaSampleTrialFor } from '../model/qa-sample-trial';

export function TrialSessionGate({ children, defaultStoryId }: { children: ReactNode; defaultStoryId?: string }) {
  const { state } = useAuth();
  const { storyId = defaultStoryId } = useParams();
  if (state.status === 'loading') return null;
  if (state.status !== 'anonymous' || !storyId) return children;
  return <AnonymousTrial key={storyId} storyId={storyId}>{children}</AnonymousTrial>;
}
/** 끝난 체험을 그대로 열어야 하는 화면: 마무리 화면과 부모 리포트(읽기 화면 report=1). */
export function keepsFinishedTrial(pathname: string, search: string): boolean {
  return pathname.endsWith('/finish') || new URLSearchParams(search).get('report') === '1';
}
function AnonymousTrial({ storyId, children }: { storyId: string; children: ReactNode }) {
  const { pathname, search } = useLocation();
  // 화면이 열릴 때 한 번만 정한다. 리포트 안에서 쿼리만 바뀌어도 체험이 바뀌지 않게 한다.
  const [keepFinished] = useState(() => keepsFinishedTrial(pathname, search));
  const [trial, setTrial] = useState<TrialStore | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    // 유저 플로우 QA iframe에서 qaTrial로 열면 서버 회차 대신 예시 체험을 쓴다(체험 종료·보호자 리포트 화면을 바로 보려고).
    const sample = qaSampleTrialFor(storyId);
    const open = () => sample
      ? openQaSampleTrial(storyId, sample, () => loadStoryPackage(storyId).then(story => ({
        sceneIds: story.presentation.scenes.map(scene => scene.id), endingSceneId: story.manifest.endingSceneId ?? null })))
      : openTrial(storyId, getBetaSessionId(), keepFinished);
    void Promise.resolve().then(open).then(value => { if (active) setTrial(value); }).catch(() => { if (active) setError('체험 기록을 준비하지 못했어요. 연결을 확인하고 다시 시도해 주세요.'); });
    return () => { active = false; };
  }, [storyId, attempt, keepFinished]);
  useLayoutEffect(() => { setTrialRequestToken(trial?.local.token ?? null); return () => setTrialRequestToken(null); }, [trial]);
  if (!trial) return <View style={{ padding: 24, gap: 12 }}><Text>{error || '체험을 준비하고 있어요…'}</Text>{error ? <ActionButton label="다시 시도" onPress={() => { setError(''); setAttempt(value => value + 1); }} /> : null}</View>;
  return <TrialContext.Provider value={trial}>{children}<TrialSaveStatus trial={trial} /></TrialContext.Provider>;
}
function TrialSaveStatus({ trial }: { trial: TrialStore }) {
  const status = useSyncExternalStore(trial.subscribe, trial.getStatus);
  useEffect(() => {
    const flush = () => { void trial.flush().catch(() => undefined); };
    window.addEventListener('online', flush);
    window.addEventListener('pagehide', flush);
    return () => { window.removeEventListener('online', flush); window.removeEventListener('pagehide', flush); flush(); };
  }, [trial]);
  if (status !== 'error') return null;
  return <View accessibilityRole="alert" style={{ position: 'absolute', bottom: 12, left: 12, right: 12, padding: 12, backgroundColor: 'white', borderRadius: 12, zIndex: 100 }}><Text>기록을 저장하지 못했어요. 창을 닫기 전에 연결과 브라우저 저장 공간을 확인하고 다시 저장해 주세요.</Text><ActionButton label="다시 저장하기" onPress={() => { void trial.flush().catch(() => undefined); }} /></View>;
}
