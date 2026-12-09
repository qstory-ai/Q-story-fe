import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bug, CheckCheck, MessageSquareText, Star, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { QA_SCENARIOS, QA_STATUSES, qaScreenPath, qaSelection, type QaMessage, type QaScreen } from '@/shared/qa';
import { qaRequest, type QaCheck, type QaScreens } from '../model/toolkit-api';
import { useQaResource } from '../model/use-qa-resource';
import { QaReportForm } from './QaReportForm';
import { QaCheckControl } from './QaCheckControl';
import { QaBuildInfo, qaDate } from './QaBuildInfo';

export function QaRunTools({ screen, messages, conversation = true }: { screen: QaScreen; messages: QaMessage[]; conversation?: boolean }) {
  const checks = useQaResource<QaCheck[]>(`checks?storyId=${encodeURIComponent(screen.storyId)}`);
  const screens = useQaResource<QaScreens>('screens');
  const [panel, setPanel] = useState<'report' | 'conversation' | 'check' | null>(null);
  const [report, setReport] = useState<{ screen: QaScreen; messages: QaMessage[]; attachmentsOpen: boolean } | null>(null);
  const [reportSaved, setReportSaved] = useState(false);
  const [favoriteError, setFavoriteError] = useState('');
  const [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const path = qaScreenPath(screen);
  const saved = screens.data?.favorites.some(item => item.path === path) ?? false;
  useEffect(() => {
    if (!screens.token) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      void qaRequest(screens.token, 'screens/visit', screen, 'POST', controller.signal)
        .catch(error => { if (!controller.signal.aborted) setFavoriteError(error instanceof Error ? error.message : '최근 화면을 저장하지 못했어요.'); });
    }, 350);
    return () => { clearTimeout(timer); controller.abort(); };
    // Save checkpoint transitions, not every transient microphone/typing state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screens.token, path]);
  useEffect(() => { if (panel) dialog.current?.showModal(); else dialog.current?.close(); }, [panel]);
  const close = () => { setPanel(null); if (reportSaved) { setReport(null); setReportSaved(false); } };
  const openReport = (attachmentsOpen = false) => {
    if (!report || reportSaved) { setReport({ screen, messages, attachmentsOpen }); setReportSaved(false); }
    setPanel('report');
  };
  const favorite = async () => {
    setBusy(true); setFavoriteError('');
    try { await qaRequest(screens.token, 'screens/favorite', { screen, favorite: !saved }); screens.refresh(); }
    catch (error) { setFavoriteError(error instanceof Error ? error.message : '저장하지 못했어요.'); }
    finally { setBusy(false); }
  };
  return <>
    <div className="qa-tool-actions">
      <button className="qa-report-button" aria-label="버그 제보" title={report && !reportSaved ? '작성 중인 제보 이어 쓰기' : '현재 화면 버그 제보'} onClick={() => openReport()}><Bug size={16} aria-hidden="true" />버그 제보{report && !reportSaved && <span className="qa-draft-dot" aria-hidden="true" />}</button>
      <button onClick={() => setPanel('check')}><CheckCheck size={16} aria-hidden="true" />QA 상태 · {checks.data ? QA_STATUSES[checks.data.find(check => check.path === path)?.status ?? 'UNREVIEWED'] : checks.error ? '다시 확인' : '불러오는 중'}</button>
      <button disabled={busy || !screens.data} aria-label={saved ? '★ 즐겨찾기' : '☆ 즐겨찾기'} aria-pressed={saved} onClick={() => void favorite()}><Star size={16} fill={saved ? 'currentColor' : 'none'} aria-hidden="true" /><span className="qa-favorite-label">즐겨찾기</span></button>
      {conversation && <button onClick={() => setPanel('conversation')}><MessageSquareText size={16} aria-hidden="true" />AI 대화 기록 <span className="qa-count">{messages.length}</span></button>}
      {favoriteError && <span role="alert">{favoriteError}</span>}
    </div>
    {createPortal(<dialog ref={dialog} className="qa-shell qa-dialog" aria-label={panel === 'conversation' ? 'AI 대화 기록' : panel === 'check' ? 'QA 체크리스트' : '버그 제보'} onCancel={close} onClose={close}>
      <div className="qa-dialog-top"><span>{panel === 'conversation' ? '이번 실행의 기록' : panel === 'check' ? '팀과 확인 상태 공유' : '팀에 버그 공유'}</span><button className="qa-icon-button" aria-label="닫기" onClick={close}><X size={20} aria-hidden="true" /></button></div>
      {report && <div hidden={panel !== 'report'}><QaReportForm screen={report.screen} messages={report.messages} attachmentsOpen={report.attachmentsOpen} token={checks.token} onSaved={() => { checks.refresh(); setReportSaved(true); }} onDone={close} onDiscard={() => { setReport(null); setReportSaved(false); setPanel(null); }} /></div>}
      {panel === 'check' && <><h2>QA 체크리스트</h2><p>{qaSelection(screen.activity, screen.step)?.checkpoint.label} · {QA_SCENARIOS[screen.scenario]}</p>
        {checks.error && <p role="alert">{checks.error}</p>}
        <QaCheckControl screen={screen} check={checks.data?.find(check => check.path === path)} token={checks.token} onChange={checks.refresh} disabled={!checks.data} />
        <div className="qa-account-actions"><button onClick={checks.refresh}>최신 상태 불러오기</button><Link className="qa-text-link" to={`/admin/issues?story=${encodeURIComponent(screen.storyId)}`}>{screen.activity === 'account' ? '계정 화면 제보 보기 →' : screen.activity === 'pages' ? '앱 화면 제보 보기 →' : '이 책의 제보 보기 →'}</Link></div><QaBuildInfo /></>}
      {panel === 'conversation' && <><h2>AI 대화 기록</h2><p>이번 실행의 질문·테스트 입력·답변 순서입니다. 최근 100줄을 보관하며, 단계 재시작·새로고침 시 비워져요.</p>
        <button className="qa-primary" onClick={() => openReport(true)}>{report && !reportSaved ? '작성 중인 제보 이어 쓰기' : '이 대화로 버그 제보'}</button>
        {!messages.length && <p>아직 대화가 없어요. 활동에서 말하거나 글로 입력하면 여기에 표시돼요.</p>}
        <ol className="qa-transcript">{messages.map(message => <li className="qa-message" key={message.id}><strong>{message.role === 'CHILD' ? '테스트 입력' : message.role === 'ERROR' ? '오류' : 'AI'}{message.sample ? ' · 예시' : ''}</strong><small>{qaDate(message.at)}</small><span>{message.text}</span></li>)}</ol>
      </>}
    </dialog>, document.body)}
  </>;
}
