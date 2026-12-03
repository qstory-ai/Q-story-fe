import { createContext, useContext, useEffect } from 'react';
import type { Snapshot, TrialActivity, TrialStore } from './trial-store';
export const TrialContext = createContext<TrialStore | null>(null);
export const useTrialSession = () => useContext(TrialContext);
export function useTrialCheckpoint(activity: TrialActivity, snapshot: Snapshot) {
  const trial = useTrialSession();
  const serialized = JSON.stringify(snapshot);
  useEffect(() => { trial?.patch(activity, JSON.parse(serialized) as Snapshot); }, [trial, activity, serialized]);
}
