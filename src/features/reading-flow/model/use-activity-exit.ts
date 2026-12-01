import { useLocation } from 'react-router-dom';

import { libraryPathForAuth, useAuth } from '@/entities/auth';

import { activityExit } from '../lib/reading-flow';

export function useActivityExit(beforeReading = false) {
  const { search } = useLocation();
  const { state: auth } = useAuth();
  return activityExit(search, libraryPathForAuth(auth), beforeReading);
}
