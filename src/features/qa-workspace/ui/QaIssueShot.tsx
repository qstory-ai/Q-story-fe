import { useEffect, useState } from 'react';
import { apiBaseUrl } from '@/shared/config';

/** 제보에 붙은 화면 캡처. 그림 주소도 로그인 토큰이 있어야 열려서 fetch로 받아 blob 주소로 보여 준다. */
export function QaIssueShot({ issueId, token }: { issueId: string; token: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!token) return;
    let objectUrl: string | null = null;
    const controller = new AbortController();
    fetch(`${apiBaseUrl}/v1/qa/issues/${encodeURIComponent(issueId)}/screenshot`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal: controller.signal })
      .then(response => { if (!response.ok) throw new Error(String(response.status)); return response.blob(); })
      .then(blob => { objectUrl = URL.createObjectURL(blob); setUrl(objectUrl); })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => { controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [issueId, token]);
  if (failed) return <p>캡처를 불러오지 못했어요.</p>;
  if (!url) return <p role="status">캡처를 불러오고 있어요…</p>;
  return <a href={url} target="_blank" rel="noreferrer"><img className="qa-issue-shot" src={url} alt="제보 당시 화면 캡처" /></a>;
}
