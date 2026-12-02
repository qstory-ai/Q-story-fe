import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { qaScreenLabel, qaScreenPath, type QaMessage, type QaScreen } from '@/shared/qa';
import { qaRequest, type QaIssue } from '../model/toolkit-api';
import { qaRelease } from './QaBuildInfo';

export function QaReportForm({ screen, messages, token, onSaved }: {
  screen: QaScreen; messages: QaMessage[]; token: string; onSaved: () => void;
}) {
  // Freeze the screen and transcript at button press, even if the running activity advances.
  const [snapshot] = useState(() => ({ screen, messages: messages.slice(-100), id: crypto.randomUUID() }));
  const [description, setDescription] = useState('');
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState<QaIssue | null>(null);
  const submit = async (event: FormEvent) => {
    event.preventDefault(); if (busy || !description.trim()) return;
    setBusy(true); setError('');
    try {
      const result = await qaRequest<QaIssue>(token, 'issues', { id: snapshot.id, screen: snapshot.screen, description: description.trim(),
        transcript: snapshot.messages.filter(message => selected.has(message.id)), release: qaRelease() });
      setSaved(result); onSaved();
    } catch (failure) { setError(failure instanceof Error ? failure.message : '제보를 저장하지 못했어요.'); }
    finally { setBusy(false); }
  };
  if (saved) return <div role="status"><h2>버그를 제보했어요</h2><p>이 화면의 체크리스트에도 ‘문제 있음’으로 표시했어요.</p><Link className="qa-primary" to={`/admin/issues?issue=${saved.id}`}>제보 확인하기</Link></div>;
  return <form className="qa-report-form" onSubmit={event => void submit(event)}>
    <h2>버그 제보</h2><p>{qaScreenLabel(snapshot.screen)}</p>
    <small>화면 링크·현재 단계·배포 버전이 함께 저장됩니다. 다시 열면 해당 단계의 예시 상태로 시작하며, 실제 대화는 아래에서 첨부할 수 있어요.</small>
    <code className="qa-wrap">{qaScreenPath(snapshot.screen)}</code>
    <label>어떤 문제가 있나요?<textarea autoFocus required maxLength={4000} rows={5} placeholder="예: 다음 버튼을 눌러도 화면이 넘어가지 않아요." value={description} onChange={event => setDescription(event.target.value)} /></label>
    {snapshot.messages.length > 0 && <fieldset><legend>첨부할 AI 대화 선택 · {selected.size}줄</legend>
      <button type="button" onClick={() => setSelected(selected.size === snapshot.messages.length ? new Set() : new Set(snapshot.messages.map(message => message.id)))}>{selected.size === snapshot.messages.length ? '전체 해제' : '전체 선택'}</button>
      <div className="qa-transcript">{snapshot.messages.map(message => <label key={message.id} className="qa-message">
        <input type="checkbox" checked={selected.has(message.id)} onChange={event => setSelected(previous => { const next = new Set(previous); if (event.target.checked) next.add(message.id); else next.delete(message.id); return next; })} />
        <span><strong>{message.role === 'CHILD' ? '테스트 입력' : message.role === 'ERROR' ? '오류' : 'AI'}{message.sample ? ' · 예시' : ''}</strong><span>{message.text}</span></span>
      </label>)}</div>
    </fieldset>}
    {error && <p role="alert">{error}</p>}
    <button className="qa-primary" disabled={busy || !description.trim()}>{busy ? '저장 중…' : '제보 등록'}</button>
  </form>;
}
