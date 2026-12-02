import { useEffect, useState, type ReactNode } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';

import { fetchStoryEntry, hasPreReading } from '@/entities/story';
import { ActionButton, LoadingState, SafeAreaView } from '@/shared/ui';

import { beforeReadingNavigation, needsPreReading } from '../lib/reading-flow';
import { useActivityExit } from '../model/use-activity-exit';

/** Shared by every player entry, including kiosk, direct links and /demo. */
export function StoryReadingGate({ storyId, children }: { storyId: string; children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const exit = useActivityExit(true);
  const needsCheck = needsPreReading(storyId, location.search, location.state);
  const [checked, setChecked] = useState<{ storyId: string; enabled: boolean } | null>(null);

  useEffect(() => {
    if (!needsCheck) return;
    const controller = new AbortController();
    fetchStoryEntry(storyId, { fetchImpl: (input, init) => fetch(input, { ...init, signal: controller.signal }) })
      .then(entry => { if (!controller.signal.aborted) setChecked({ storyId, enabled: hasPreReading(entry) }); })
      // Older servers may not return activity configuration; keep activities available.
      .catch(() => { if (!controller.signal.aborted) setChecked({ storyId, enabled: true }); });
    return () => controller.abort();
  }, [storyId, needsCheck]);

  if (!needsCheck) return children;
  if (checked?.storyId !== storyId) {
    return <SafeAreaView style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 20 }}>
      <LoadingState />
      <ActionButton label={exit.label} variant="secondary" onPress={() => navigate(exit.path)} />
    </SafeAreaView>;
  }
  if (!checked.enabled) return children;
  const next = beforeReadingNavigation(storyId, location.pathname, location.search, location.state);
  return <Navigate to={next.to} state={next.state} replace />;
}
