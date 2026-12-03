import { useEffect, useState } from 'react';
import { readEnv } from '@/shared/config';

export const qaRelease = () => readEnv('VITE_QSTORY_RELEASE') || 'local';
export function qaDate(value: string | null | undefined) {
  return value && !Number.isNaN(Date.parse(value)) ? new Date(value).toLocaleString('ko-KR', { hour12: false }) : '—';
}
export function QaBuildInfo() {
  const [latest, setLatest] = useState('');
  const [failed, setFailed] = useState(false);
  const builtAt = readEnv('VITE_QSTORY_BUILD_TIME');
  useEffect(() => {
    const controller = new AbortController();
    const check = () => {
      void fetch('/qa-build.json', { cache: 'no-store', signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10_000)]) })
        .then(response => { if (!response.ok) throw new Error(); return response.json() as Promise<{ release: string }>; })
        .then(info => { setLatest(info.release); setFailed(false); })
        .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    };
    check();
    const timer = setInterval(check, 60_000);
    return () => { controller.abort(); clearInterval(timer); };
  }, []);
  return <div className="qa-build" aria-label="배포 정보">
    <span>현재 화면 <code>{qaRelease()}</code> · 빌드 {qaDate(builtAt)}</span>
    {latest && latest !== qaRelease() ? <button onClick={() => window.location.reload()}>새 배포 {latest} 반영하기</button>
      : <small>{failed ? '최신 배포 확인 중 연결이 끊겼어요.' : latest ? '최신 배포와 같아요' : '최신 배포 확인 중…'}</small>}
  </div>;
}
