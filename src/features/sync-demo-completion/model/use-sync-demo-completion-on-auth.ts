import { useEffect, useRef, useState } from 'react';
import { claimTrials, loadTrials } from '@/entities/trial-session';
import { useAuth } from '@/entities/auth';
import { clearAnonymousLocalStoryProgress, getBetaSessionId, loadAnonymousLocalStoryProgress } from '@/entities/analytics';
import { listChildren } from '@/entities/child';
import { recordStoryCompletion } from '@/entities/story-completion';
import { decideDemoSync } from './sync-guard';

/** Claim only after authentication; failed uploads remain on this browser for retry. */
export function useSyncDemoCompletionOnAuth() {
  const { state } = useAuth();
  const syncingRef = useRef(false);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const retry = () => setAttempt(value => value + 1);
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, []);
  useEffect(() => {
    if (state.status !== 'authenticated' || syncingRef.current) return;
    const progress = loadAnonymousLocalStoryProgress();
    const trials = state.user.role === 'PARENT' ? loadTrials() : [];
    if (!trials.length && (!progress || progress.state.status !== 'complete')) return;
    syncingRef.current = true;
    const sync = async () => {
      if (trials.length) {
        const claimed = await claimTrials(state.token);
        if (claimed.length) window.dispatchEvent(new Event('qstory:trial-claimed'));
        if (progress?.sessionId && claimed.includes(progress.sessionId)) {
          clearAnonymousLocalStoryProgress();
          return;
        }
      }
      if (!progress || progress.state.status !== 'complete') return;
      const ids = progress.childId && state.user.role === 'PARENT'
        ? (await listChildren(state.token)).map(child => child.id) : [];
      if (decideDemoSync(progress, ids) === 'discard') { clearAnonymousLocalStoryProgress(); return; }
      await recordStoryCompletion(state.token, {
        storyId: progress.storyId, durationSeconds: progress.elapsedSeconds, outcomes: progress.questionOutcomes,
        ...(progress.sessionId ? { companionConversationId: progress.sessionId, betaSessionId: getBetaSessionId() } : {}),
        ...(progress.childId ? { childId: progress.childId } : {}),
        ...(progress.readFromSceneId ? { readFromSceneId: progress.readFromSceneId } : {}),
        ...(progress.readThroughSceneId ? { readThroughSceneId: progress.readThroughSceneId } : {}),
        endStatus: 'COMPLETED',
      });
      clearAnonymousLocalStoryProgress();
      window.dispatchEvent(new Event('qstory:trial-claimed'));
    };
    void sync().then(() => setError(false)).catch(() => setError(true)).finally(() => { syncingRef.current = false; });
  }, [state, attempt]);
  return { error: state.status === 'authenticated' && error, retry: () => setAttempt(value => value + 1) };
}
