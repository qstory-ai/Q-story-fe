import { useEffect, useState, type ClipboardEvent, type FormEvent } from 'react';
import { Camera, CheckCircle2, ImagePlus, Paperclip, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { QA_SCENARIOS, qaSelection, qaScreenPath, type QaMessage, type QaScreen } from '@/shared/qa';
import { qaRequest, type QaIssue } from '../model/toolkit-api';
import { qaRelease } from './QaBuildInfo';
import { captureQaScreen, currentQaEnvironment, shrinkQaImage } from '../model/report-capture';

type Shot = { state: 'capturing' } | { state: 'ready'; url: string; source: 'auto' | 'file' } | { state: 'none'; message: string };

export function QaReportForm({ screen, messages, token, onSaved, onDone, onDiscard, attachmentsOpen = false }: {
  screen: QaScreen; messages: QaMessage[]; token: string; onSaved: () => void; onDone: () => void; onDiscard: () => void; attachmentsOpen?: boolean;
}) {
  // Keep the original context and draft until saved or this QA run ends.
  const [snapshot] = useState(() => ({ screen, messages: messages.slice(-100), id: crypto.randomUUID() }));
  const [description, setDescription] = useState('');
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState<QaIssue | null>(null);
  const [situation, setSituation] = useState('');
  const [environment] = useState(currentQaEnvironment);
  const [shot, setShot] = useState<Shot>({ state: 'capturing' });
  const captured = () => captureQaScreen().then(url => setShot(url ? { state: 'ready', url, source: 'auto' } : { state: 'none', message: '자동 캡처가 안 됐어요. 직접 찍은 그림을 올리거나 붙여 넣어 주세요.' }));
  const capture = () => { setShot({ state: 'capturing' }); void captured(); };
  // 제보 창을 연 순간의 화면을 찍는다. 처음 상태가 이미 capturing이라 결과만 받는다.
  useEffect(() => { void captured(); }, []);
  const attach = async (file: Blob | null | undefined) => {
    if (!file) return;
    try { setShot({ state: 'ready', url: await shrinkQaImage(file), source: 'file' }); }
    catch (failure) { setShot({ state: 'none', message: failure instanceof Error ? failure.message : '그림을 올리지 못했어요.' }); }
  };
  const paste = (event: ClipboardEvent) => {
    const file = [...event.clipboardData.items].find(item => item.kind === 'file' && item.type.startsWith('image/'))?.getAsFile();
    if (file) { event.preventDefault(); void attach(file); }
  };
  const selection = qaSelection(snapshot.screen.activity, snapshot.screen.step);
  const submit = async (event: FormEvent) => {
    event.preventDefault(); if (busy || !description.trim()) return;
    setBusy(true); setError('');
    try {
      const result = await qaRequest<QaIssue>(token, 'issues', { id: snapshot.id, screen: snapshot.screen, description: description.trim(),
        transcript: snapshot.messages.filter(message => selected.has(message.id)), release: qaRelease(),
        situation: situation.trim() || null, environment, screenshot: shot.state === 'ready' ? shot.url : null });
      setSaved(result); onSaved();
    } catch (failure) { setError(failure instanceof Error ? failure.message : '제보를 저장하지 못했어요.'); }
    finally { setBusy(false); }
  };
  if (saved) return <div className="qa-report-success"><div role="status"><CheckCircle2 size={44} aria-hidden="true" /><h2>버그를 제보했어요</h2><p>팀의 제보 목록에 저장했어요.<br />이 화면의 체크리스트도 ‘문제 있음’으로 바뀌었어요.</p></div><div className="qa-account-actions"><button className="qa-primary" onClick={onDone}>QA 계속하기</button><Link to={`/admin/issues?issue=${saved.id}`}>제보 확인하기 →</Link></div></div>;
  return <form className="qa-report-form" onSubmit={event => void submit(event)} onPaste={paste}>
    <div><h2>버그 제보</h2><p>문제만 적어 주세요. 확인 중인 화면 캡처와 접속 환경은 자동으로 첨부해요.</p></div>
    <div className="qa-report-context"><span>{snapshot.screen.storyTitle} · {selection?.group.label}</span><strong>{selection?.checkpoint.label}</strong>{snapshot.screen.scenario !== 'normal' && <small>{QA_SCENARIOS[snapshot.screen.scenario]}</small>}<small>화면 링크 · 단계 · 버전 · 캡처 · 접속 환경 자동 첨부</small></div>
    <label>어떤 문제가 있나요?<textarea autoFocus required maxLength={4000} rows={4} placeholder="예: 다음 버튼을 눌러도 화면이 넘어가지 않아요." value={description} onChange={event => setDescription(event.target.value)} /><span className="qa-field-help"><span>무엇이 잘못됐고 원래 어떻게 돼야 하는지 적어 주세요.</span><span>{description.length.toLocaleString()} / 4,000</span></span></label>
    <label>어떤 상황이었나요? (선택)<textarea maxLength={2000} rows={2} placeholder="예: 2장을 고르고 다음을 눌렀어요. 마이크는 켜 둔 상태였어요." value={situation} onChange={event => setSituation(event.target.value)} /></label>
    <div className="qa-report-shot" aria-live="polite"><div className="qa-report-shot-head"><strong>화면 캡처</strong><small>{shot.state === 'ready' ? (shot.source === 'auto' ? '제보 창을 연 순간의 화면' : '직접 올린 그림') : shot.state === 'capturing' ? '찍는 중…' : '없음'}</small></div>
      {shot.state === 'ready' && <img src={shot.url} alt="제보에 붙일 화면 캡처" />}
      {shot.state === 'none' && <p>{shot.message}</p>}
      <div className="qa-account-actions"><button type="button" disabled={shot.state === 'capturing'} onClick={capture}><Camera size={15} aria-hidden="true" />다시 찍기</button>
        <label className="qa-file-button"><ImagePlus size={15} aria-hidden="true" />그림 올리기<input type="file" accept="image/*" onChange={event => { void attach(event.target.files?.[0]); event.target.value = ''; }} /></label>
        {shot.state === 'ready' && <button type="button" onClick={() => setShot({ state: 'none', message: '캡처 없이 보내요. 붙여 넣기(Ctrl+V)로도 넣을 수 있어요.' })}><X size={15} aria-hidden="true" />빼기</button>}</div>
    </div>
    {snapshot.messages.length > 0 && <details className="qa-attachments" open={attachmentsOpen || undefined}><summary><Paperclip size={16} aria-hidden="true" />AI 대화 첨부 <span>{selected.size ? `${selected.size}줄 선택` : '선택 사항'}</span></summary>
      <p>제보와 관련된 대화만 골라 주세요.</p>
      <button type="button" onClick={() => setSelected(selected.size === snapshot.messages.length ? new Set() : new Set(snapshot.messages.map(message => message.id)))}>{selected.size === snapshot.messages.length ? '전체 해제' : '전체 선택'}</button>
      <div className="qa-transcript">{snapshot.messages.map(message => <label key={message.id} className="qa-message">
        <input type="checkbox" checked={selected.has(message.id)} onChange={event => setSelected(previous => { const next = new Set(previous); if (event.target.checked) next.add(message.id); else next.delete(message.id); return next; })} />
        <span><strong>{message.role === 'CHILD' ? '테스트 입력' : message.role === 'ERROR' ? '오류' : 'AI'}{message.sample ? ' · 예시' : ''}</strong><span>{message.text}</span></span>
      </label>)}</div>
    </details>}
    <details className="qa-report-metadata"><summary>자동 첨부 정보 확인</summary><code className="qa-wrap">{qaScreenPath(snapshot.screen)}</code><small>화면 버전 {qaRelease()}</small><dl className="qa-environment-list">{Object.entries(environment).filter(([key]) => key !== 'userAgent').map(([key, value]) => <div key={key}><dt>{ENVIRONMENT_LABELS[key] ?? key}</dt><dd>{value}</dd></div>)}</dl><p>재현 링크는 같은 단계의 예시 상태로 열려요. 당시 실제 대화가 필요하면 위에서 첨부해 주세요.</p></details>
    {error && <p role="alert">{error}</p>}
    <div className="qa-report-submit"><small>닫아도 이 실행 안에서는 작성 중인 내용이 유지돼요.</small><div className="qa-account-actions"><button type="button" disabled={busy} onClick={onDiscard}>작성 취소</button><button className="qa-primary" disabled={busy || !description.trim() || shot.state === 'capturing'}>{busy ? '저장 중…' : '제보 등록'}</button></div></div>
  </form>;
}

const ENVIRONMENT_LABELS: Record<string, string> = {
  device: '기기', server: '서버', host: '접속 주소', viewport: '화면 크기', screen: '기기 화면', pixelRatio: '픽셀 배율',
  orientation: '방향', browser: '브라우저', os: '운영체제', language: '언어', app: '앱',
};
