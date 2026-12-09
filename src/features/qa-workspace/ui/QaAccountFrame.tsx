import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Copy, RotateCcw } from 'lucide-react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { QA_ACCOUNT_ACTIVITY, QA_ACCOUNT_SANDBOX_NAME, QA_ACCOUNT_STORY_ID, QA_ACCOUNT_TITLE, QA_SERVERS, qaPath, qaServerForHost, type QaScreen } from '@/shared/qa';
import { QaRunTools } from './QaRunTools';
import './qa-workspace.css';

const WIDTHS = [
  { id: 'full', label: '창 전체', width: null },
  { id: '1024', label: '1024 태블릿 가로', width: 1024 },
  { id: '768', label: '768 태블릿 세로', width: 768 },
  { id: '390', label: '390 휴대폰', width: 390 },
] as const;

/** iframe 안 주소. 같은 출처라 읽을 수 있고, 읽지 못하면 빈 값으로 둔다. */
function framePath(frame: HTMLIFrameElement | null) {
  try {
    const location = frame?.contentWindow?.location;
    return location ? location.pathname + location.search : '';
  } catch {
    return '';
  }
}

/**
 * 로그인·회원가입 QA. 실제 앱을 같은 주소의 iframe에 띄운다.
 * iframe 안의 앱은 로그인 정보를 메모리에만 둬서(shared/qa/sandbox) 바깥 QA 로그인과 섞이지 않는다.
 */
export function QaAccountFrame() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const points = QA_ACCOUNT_ACTIVITY.checkpoints;
  const checkpoint = points.find(item => item.id === (params.get('step') ?? points[0].id));
  const frame = useRef<HTMLIFrameElement>(null);
  const [run, setRun] = useState(0);
  const [path, setPath] = useState('');
  const [width, setWidth] = useState<(typeof WIDTHS)[number]['id']>('full');
  const [notice, setNotice] = useState('');
  const server = QA_SERVERS[qaServerForHost(window.location.hostname)];
  const returnTo = location.state && typeof location.state === 'object' && 'qaReturnTo' in location.state
    && typeof location.state.qaReturnTo === 'string' && /^\/admin(?:\/issues)?(?:\?[^#]*)?$/.test(location.state.qaReturnTo)
    ? location.state.qaReturnTo : '/admin';

  useEffect(() => {
    const timer = setInterval(() => setPath(previous => { const next = framePath(frame.current); return next === previous ? previous : next; }), 800);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  if (!checkpoint) return <main className="qa-shell qa-center"><h1>없는 QA 단계예요</h1><Link to="/admin">QA 목록으로</Link></main>;
  const index = points.indexOf(checkpoint);
  const move = (step: string) => navigate(qaPath(QA_ACCOUNT_STORY_ID, 'account', step), { state: { qaReturnTo: returnTo } });
  const screen: QaScreen = { storyId: QA_ACCOUNT_STORY_ID, storyTitle: QA_ACCOUNT_TITLE, activity: 'account', step: checkpoint.id, scenario: 'normal', runtimeStage: (path || checkpoint.url).slice(0, 80) };
  const frameWidth = WIDTHS.find(item => item.id === width)?.width ?? null;
  const copy = async () => {
    try { await navigator.clipboard.writeText(new URL(qaPath(QA_ACCOUNT_STORY_ID, 'account', checkpoint.id), window.location.origin).href); setNotice('현재 단계 링크를 복사했어요.'); }
    catch { setNotice('복사하지 못했어요. 다시 시도해 주세요.'); }
  };

  return <div className="qa-runner qa-shell">
    <header className="qa-toolbar">
      <div className="qa-run-heading">
        <Link className="qa-back" to={returnTo}><ArrowLeft size={16} aria-hidden="true" />{returnTo.startsWith('/admin/issues') ? '제보로 돌아가기' : 'QA 목록'}</Link>
        <div className="qa-run-context"><small>{QA_ACCOUNT_TITLE} · {QA_ACCOUNT_ACTIVITY.label}</small><strong>현재 화면: {checkpoint.label}</strong></div>
        <span className="qa-environment">{server.label}</span>
        <div className="qa-step-navigation"><button className="qa-icon-button" title="이전 단계 열기" aria-label="이전 단계 열기" disabled={index <= 0} onClick={() => move(points[index - 1].id)}><ChevronLeft size={18} aria-hidden="true" /></button><span>{index + 1} / {points.length}</span><button className="qa-icon-button" title="다음 단계 열기" aria-label="다음 단계 열기" disabled={index >= points.length - 1} onClick={() => move(points[index + 1].id)}><ChevronRight size={18} aria-hidden="true" /></button></div>
      </div>
      <div className="qa-account-run-settings">
        <label>단계<select aria-label="QA 계정 화면 단계" value={checkpoint.id} onChange={event => move(event.target.value)}>
          {points.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select></label>
        <label>화면 폭<select aria-label="화면 폭" value={width} onChange={event => setWidth(event.target.value as typeof width)}>
          {WIDTHS.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select></label>
        <button onClick={() => { setPath(''); setRun(value => value + 1); }} title="로그인 상태를 비우고 이 단계부터 다시"><RotateCcw size={15} aria-hidden="true" />처음부터 다시</button>
        <span className="qa-account-path" title="화면 안의 현재 주소">{path || checkpoint.url}</span>
      </div>
      <p className="qa-account-note">이 칸에서 로그인하거나 가입해도 QA 로그인은 그대로예요. 가입하면 {server.label}에 실제 계정이 만들어지니 테스트용 아이디를 써 주세요.</p>
      <div className="qa-run-action-row">
        <QaRunTools screen={screen} messages={[]} conversation={false} />
        <button className="qa-copy-current" onClick={() => void copy()}><Copy size={15} aria-hidden="true" />링크 복사</button>
      </div>
      <span className={notice ? 'qa-toast' : 'qa-sr-only'} role="status">{notice}</span>
    </header>
    <div className="qa-stage qa-account-stage">
      <iframe
        key={`${checkpoint.id}:${run}`}
        ref={frame}
        name={QA_ACCOUNT_SANDBOX_NAME}
        title={`${checkpoint.label} 화면`}
        src={checkpoint.url}
        className="qa-account-frame"
        style={frameWidth ? { width: frameWidth, flex: '0 0 auto' } : undefined}
      />
    </div>
  </div>;
}
