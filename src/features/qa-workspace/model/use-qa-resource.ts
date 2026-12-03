import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/entities/auth';
import { qaRequest } from './toolkit-api';

export function useQaResource<T>(path: string | null) {
  const { state } = useAuth();
  const token = state.status === 'authenticated' ? state.token : '';
  const key = token + ':' + path;
  const [result, setResult] = useState<{ key: string; data?: T; error?: string }>({ key: '' });
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision(value => value + 1), []);
  useEffect(() => {
    if (!token || path === null) return;
    const controller = new AbortController();
    void qaRequest<T>(token, path, undefined, 'GET', controller.signal)
      .then(data => setResult({ key, data }))
      .catch(error => { if (!controller.signal.aborted) setResult({ key, error: error instanceof Error ? error.message : '불러오지 못했어요.' }); });
    return () => controller.abort();
  }, [token, path, key, revision]);
  useEffect(() => {
    const focus = () => { if (document.visibilityState === 'visible') refresh(); };
    const timer = setInterval(focus, 30_000);
    window.addEventListener('focus', focus);
    return () => { clearInterval(timer); window.removeEventListener('focus', focus); };
  }, [refresh]);
  return { token, data: result.key === key ? result.data : undefined, error: result.key === key ? result.error : undefined, refresh };
}
