import { useEffect, useLayoutEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { Text, View } from 'react-native';
import { useAuth } from '@/entities/auth';
import { getBetaSessionId } from '@/entities/analytics';
import { openTrial, TrialContext, type TrialStore } from '@/entities/trial-session';
import { setTrialRequestToken } from '@/shared/api';
import { ActionButton } from '@/shared/ui';

export function TrialSessionGate({ children, defaultStoryId }: { children: ReactNode; defaultStoryId?: string }) {
  const { state } = useAuth();
  const { storyId = defaultStoryId } = useParams();
  if (state.status === 'loading') return null;
  if (state.status !== 'anonymous' || !storyId) return children;
  return <AnonymousTrial key={storyId} storyId={storyId}>{children}</AnonymousTrial>;
}
function AnonymousTrial({ storyId, children }: { storyId: string; children: ReactNode }) {
  const [trial, setTrial] = useState<TrialStore | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => openTrial(storyId, getBetaSessionId())).then(value => { if (active) setTrial(value); }).catch(() => { if (active) setError('체험 기록을 준비하지 못했어요. 연결을 확인하고 다시 시도해 주세요.'); });
    return () => { active = false; };
  }, [storyId, attempt]);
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
