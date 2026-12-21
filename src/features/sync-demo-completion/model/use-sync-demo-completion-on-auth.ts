import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { isTrialClaimDeferred, loadTrials, takeTrialChild } from '@/entities/trial-session';
import { useAuth } from '@/entities/auth';
import { clearAnonymousLocalStoryProgress, getBetaSessionId, loadAnonymousLocalStoryProgress } from '@/entities/analytics';
import { listChildren } from '@/entities/child';
import { recordStoryCompletion } from '@/entities/story-completion';
import { decideDemoSync } from './sync-guard';
import { TRIAL_CHILD_PICK_PATH, TRIAL_SAVED_PATH, claimTrialsInto, isTrialClaimWaitPath } from './claim-trials-into';

/**
 * Claim only after authentication; failed uploads remain on this browser for retry.
 *
 * 보호자 체험 기록(trial)은 어느 아이 기록인지 정해서 옮긴다.
 * - 가입·로그인·아이 등록 화면에서는 기다린다(아이 등록이 끝나면 그 아이로 옮긴다).
 * - 방금 등록한 아이가 있으면 그 아이로, 아이가 없으면 아이 없이 옮기고 보호자 홈(리포트 도착 카드)으로 간다.
 * - 이미 아이가 있으면 아이 선택 화면(TR-S01)으로 보낸다. 거기서 "나중에"를 고르면 이 탭에서는 다시 묻지 않는다.
 */
export function useSyncDemoCompletionOnAuth() {
  const { state } = useAuth();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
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
    if (trials.length && isTrialClaimWaitPath(pathname)) return;
    syncingRef.current = true;
    const sync = async () => {
      if (trials.length && !isTrialClaimDeferred()) {
        const chosen = takeTrialChild();
        const children = await listChildren(state.token);
        const child = chosen ? children.find(row => row.id === chosen) ?? null : null;
        if (!child && children.length) {
          navigate(`${TRIAL_CHILD_PICK_PATH}?next=${encodeURIComponent(pathname + search)}`, { replace: true });
          return;
        }
        const claimed = await claimTrialsInto(state.token, child ? { id: child.id, name: child.name } : null);
        // 이미 홈이면 다시 이동하지 않는다. 홈은 'qstory:trial-claimed'를 듣고 도착 카드를 띄운다.
        if (claimed.length && pathname !== TRIAL_SAVED_PATH) navigate(TRIAL_SAVED_PATH);
        if (progress?.sessionId && claimed.includes(progress.sessionId)) {
          clearAnonymousLocalStoryProgress();
          return;
        }
      }
      // 미뤄 둔 체험 기록은 같은 세션의 익명 진행으로 따로 올리지 않는다(나중에 옮길 때 같이 간다).
      if (progress?.sessionId && trials.some(row => row.id === progress.sessionId)) return;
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
  }, [state, attempt, pathname, search, navigate]);
  return { error: state.status === 'authenticated' && error, retry: () => setAttempt(value => value + 1) };
}
