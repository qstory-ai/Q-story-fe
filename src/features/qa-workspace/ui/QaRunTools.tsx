import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { QA_SCENARIOS, QA_STATUSES, qaScreenPath, type QaMessage, type QaScreen } from '@/shared/qa';
import { qaRequest, type QaCheck, type QaScreens } from '../model/toolkit-api';
import { useQaResource } from '../model/use-qa-resource';
import { QaReportForm } from './QaReportForm';
import { QaCheckControl } from './QaCheckControl';
import { QaBuildInfo, qaDate } from './QaBuildInfo';

export function QaRunTools({ screen, messages }: { screen: QaScreen; messages: QaMessage[] }) {
  const checks = useQaResource<QaCheck[]>(`checks?storyId=${encodeURIComponent(screen.storyId)}`);
  const screens = useQaResource<QaScreens>('screens');
  const [panel, setPanel] = useState<'report' | 'conversation' | 'check' | null>(null);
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
  const favorite = async () => {
    setBusy(true); setFavoriteError('');
    try { await qaRequest(screens.token, 'screens/favorite', { screen, favorite: !saved }); screens.refresh(); }
    catch (error) { setFavoriteError(error instanceof Error ? error.message : '저장하지 못했어요.'); }
    finally { setBusy(false); }
  };
  return <>
    <div className="qa-tool-actions">
      <button className="qa-report-button" onClick={() => setPanel('report')}>버그 제보</button>
      <button onClick={() => setPanel('check')}>QA 상태 · {QA_STATUSES[checks.data?.find(check => check.path === path)?.status ?? 'UNREVIEWED']}</button>
      <button disabled={busy || !screens.data} aria-pressed={saved} onClick={() => void favorite()}>{saved ? '★ 즐겨찾기' : '☆ 즐겨찾기'}</button>
      <button onClick={() => setPanel('conversation')}>AI 대화 기록 ({messages.length})</button>
      <Link to="/admin/issues">제보 목록</Link>
      {favoriteError && <span role="alert">{favoriteError}</span>}
    </div>
    {createPortal(<dialog ref={dialog} className="qa-shell qa-dialog" onCancel={() => setPanel(null)} onClose={() => setPanel(null)}>
      <div className="qa-dialog-top"><span>{panel === 'conversation' ? '이번 QA 대화' : panel === 'check' ? '현재 화면 확인' : '팀에 버그 공유'}</span><button autoFocus onClick={() => setPanel(null)}>닫기</button></div>
      {panel === 'report' && <QaReportForm screen={screen} messages={messages} token={checks.token} onSaved={checks.refresh} />}
      {panel === 'check' && <><h2>QA 체크리스트</h2><p>{QA_SCENARIOS[screen.scenario]} · 현재 단계 {screen.runtimeStage}</p>
        {checks.error && <p role="alert">{checks.error}</p>}
        <QaCheckControl screen={screen} check={checks.data?.find(check => check.path === path)} token={checks.token} onChange={checks.refresh} disabled={!checks.data} />
        <button onClick={checks.refresh}>최신 상태 불러오기</button><QaBuildInfo /></>}
      {panel === 'conversation' && <><h2>AI 대화 기록</h2><p>이번 실행의 질문·테스트 입력·답변 순서입니다. 최근 100줄을 보관하며, 단계 재시작·새로고침 시 비워져요.</p>
        <button onClick={() => setPanel('report')}>이 대화로 버그 제보</button>
        {!messages.length && <p>아직 대화가 없어요. 활동에서 말하거나 글로 입력하면 여기에 표시돼요.</p>}
        <ol className="qa-transcript">{messages.map(message => <li className="qa-message" key={message.id}><strong>{message.role === 'CHILD' ? '테스트 입력' : message.role === 'ERROR' ? '오류' : 'AI'}{message.sample ? ' · 예시' : ''}</strong><small>{qaDate(message.at)}</small><span>{message.text}</span></li>)}</ol>
      </>}
    </dialog>, document.body)}
  </>;
}
