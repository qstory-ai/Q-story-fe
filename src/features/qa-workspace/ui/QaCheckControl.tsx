import { useState } from 'react';
import { QA_STATUSES, type QaCheckStatus, type QaScreen } from '@/shared/qa';
import { qaRequest, type QaCheck } from '../model/toolkit-api';
import { qaDate, qaRelease } from './QaBuildInfo';

export function QaCheckControl({ screen, check, token, onChange, disabled = false, compact = false, release = qaRelease() }: {
  screen: QaScreen; check?: QaCheck; token: string; onChange: () => void; disabled?: boolean; compact?: boolean;
  /** 상태와 함께 남길 배포 정보. 운영서버에서 확인했다면 그 표시를 넘긴다. */
  release?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const change = async (status: QaCheckStatus) => {
    setBusy(true); setError('');
    try { await qaRequest(token, 'checks', { screen, status, expectedVersion: check?.version ?? 0, release }); onChange(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : '저장하지 못했어요.'); onChange(); }
    finally { setBusy(false); }
  };
  return <div className={`qa-check-control${compact ? ' qa-check-compact' : ''}`}>
    <label><span className={compact ? 'qa-sr-only' : ''}>확인 상태</span><select className={`qa-check-select qa-status-${(check?.status ?? 'UNREVIEWED').toLowerCase()}`} aria-label="확인 상태" disabled={disabled || busy || !token} value={check?.status ?? 'UNREVIEWED'} onChange={event => void change(event.target.value as QaCheckStatus)}>
      {Object.entries(QA_STATUSES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select></label>
    {check && <small title={`${check.updatedBy} · ${qaDate(check.updatedAt)}${check.release ? ' · ' + check.release : ''}`}>{compact ? check.updatedBy : <>{check.updatedBy} · {qaDate(check.updatedAt)}{check.release ? ' · ' + check.release : ''}</>}</small>}
    {error && <p role="alert">{error}</p>}
  </div>;
}
