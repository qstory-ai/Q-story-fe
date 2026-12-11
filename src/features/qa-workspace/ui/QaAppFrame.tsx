import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Copy, RotateCcw } from 'lucide-react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { loadStoryPackage } from '@/entities/story';
import { QA_ACCOUNT_SANDBOX_NAME, QA_SERVERS, qaAppUrl, qaPath, qaSandboxAuth, qaServerForHost, resetQaSandboxAuth, type QaAppActivity, type QaAppCheckpoint, type QaScreen } from '@/shared/qa';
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

/** 단계 고르기 목록. group이 있으면 묶어서 보여 준다. */
function groupsOf(points: QaAppCheckpoint[]) {
  const groups = new Map<string, QaAppCheckpoint[]>();
  for (const item of points) groups.set(item.group ?? '', [...(groups.get(item.group ?? '') ?? []), item]);
  return [...groups];
}

/** 무료 체험 QA에서 고른 책의 제목과 마지막 장면. 불러오지 못하면 책 ID와 처음 장면으로 연다. */
function useTrialStory(activity: QaAppActivity) {
  const [story, setStory] = useState<{ title: string; lastSceneId: string | null } | null>(null);
  useEffect(() => {
    if (activity.id !== 'trial') return;
    let active = true;
    loadStoryPackage(activity.storyId)
      .then(item => { if (active) setStory({ title: item.manifest.title, lastSceneId: item.presentation.scenes.at(-1)?.id ?? null }); })
      .catch(() => { if (active) setStory({ title: activity.storyId, lastSceneId: null }); });
    return () => { active = false; };
  }, [activity.id, activity.storyId]);
  return activity.id === 'trial' ? story : { title: activity.title, lastSceneId: null };
}

/**
 * 책 활동이 아닌 앱 화면 QA(로그인·회원가입, 앱 화면 둘러보기, 무료 체험). 실제 앱을 같은 주소의 iframe에 띄운다.
 * iframe 안의 앱은 로그인 정보를 바깥 창 메모리에 둬서(shared/qa/sandbox) 바깥 QA 로그인과 섞이지 않는다.
 */
export function QaAppFrame({ activity }: { activity: QaAppActivity }) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const points = activity.checkpoints;
  qaSandboxAuth();
  const checkpoint = points.find(item => item.id === (params.get('step') ?? points[0].id));
  const frame = useRef<HTMLIFrameElement>(null);
  const [run, setRun] = useState(0);
  const [path, setPath] = useState('');
  const [width, setWidth] = useState<(typeof WIDTHS)[number]['id']>('full');
  const [notice, setNotice] = useState('');
  const story = useTrialStory(activity);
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
  const trial = activity.id === 'trial';
  // 무료 체험은 책 정보를 불러온 뒤 연다. 마지막 장면 주소를 채워야 해서다.
  const url = story ? qaAppUrl(checkpoint.url, activity.storyId, story.lastSceneId) : null;
  const index = points.indexOf(checkpoint);
  const move = (step: string) => navigate(qaPath(activity.storyId, activity.id, step), { state: { qaReturnTo: returnTo } });
  const screen: QaScreen = { storyId: activity.storyId, storyTitle: trial ? story?.title ?? activity.storyId : activity.title, activity: activity.id, step: checkpoint.id, scenario: 'normal', runtimeStage: (path || url || checkpoint.url).slice(0, 80) };
  const frameWidth = WIDTHS.find(item => item.id === width)?.width ?? null;
  const copy = async () => {
    try { await navigator.clipboard.writeText(new URL(qaPath(activity.storyId, activity.id, checkpoint.id), window.location.origin).href); setNotice('현재 단계 링크를 복사했어요.'); }
    catch { setNotice('복사하지 못했어요. 다시 시도해 주세요.'); }
  };

  return <div className="qa-runner qa-shell">
    <header className="qa-toolbar">
      <div className="qa-run-heading">
        <Link className="qa-back" to={returnTo}><ArrowLeft size={16} aria-hidden="true" />{returnTo.startsWith('/admin/issues') ? '제보로 돌아가기' : 'QA 목록'}</Link>
        <div className="qa-run-context"><small>{trial ? `${screen.storyTitle} · ${activity.label}` : `${activity.title} · ${activity.label}`}</small><strong>현재 화면: {checkpoint.label}</strong></div>
        <span className="qa-environment">{server.label}</span>
        <div className="qa-step-navigation"><button className="qa-icon-button" title="이전 단계 열기" aria-label="이전 단계 열기" disabled={index <= 0} onClick={() => move(points[index - 1].id)}><ChevronLeft size={18} aria-hidden="true" /></button><span>{index + 1} / {points.length}</span><button className="qa-icon-button" title="다음 단계 열기" aria-label="다음 단계 열기" disabled={index >= points.length - 1} onClick={() => move(points[index + 1].id)}><ChevronRight size={18} aria-hidden="true" /></button></div>
      </div>
      <div className="qa-account-run-settings">
        <label>단계<select aria-label={`${activity.label} 단계`} value={checkpoint.id} onChange={event => move(event.target.value)}>
          {groupsOf(points).map(([group, items]) => group
            ? <optgroup key={group} label={group}>{items.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</optgroup>
            : items.map(item => <option key={item.id} value={item.id}>{item.label}</option>))}
        </select></label>
        <label>화면 폭<select aria-label="화면 폭" value={width} onChange={event => setWidth(event.target.value as typeof width)}>
          {WIDTHS.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select></label>
        <button onClick={() => { resetQaSandboxAuth(); setPath(''); setRun(value => value + 1); }} title={trial ? '화면 안 로그인과 체험 기록을 지우고 이 단계부터 다시' : '화면 안 로그인을 지우고 이 단계부터 다시'}><RotateCcw size={15} aria-hidden="true" />처음부터 다시</button>
        <span className="qa-account-path" title="화면 안의 현재 주소">{path || url || checkpoint.url}</span>
      </div>
      <p className="qa-account-note">
        {checkpoint.hint && <strong>{checkpoint.hint} </strong>}
        {checkpoint.login && <strong>{checkpoint.login === '아무 역할' ? '로그인해야' : `${checkpoint.login} 계정으로 로그인해야`} 보이는 화면이에요. </strong>}
        {trial ? '이 칸 안의 로그인과 체험 기록은 QA 창과 따로예요.' : '이 칸 안의 로그인은 QA 로그인과 따로예요.'} 단계를 옮겨도 유지되고 처음부터 다시를 누르면 지워져요. 가입하면 {server.label}에 실제 계정이 만들어지니 테스트용 아이디를 써 주세요.
      </p>
      <div className="qa-run-action-row">
        <QaRunTools screen={screen} messages={[]} conversation={false} />
        <button className="qa-copy-current" onClick={() => void copy()}><Copy size={15} aria-hidden="true" />링크 복사</button>
      </div>
      <span className={notice ? 'qa-toast' : 'qa-sr-only'} role="status">{notice}</span>
    </header>
    <div className="qa-stage qa-account-stage">
      {url ? <iframe
        key={`${checkpoint.id}:${run}`}
        ref={frame}
        name={QA_ACCOUNT_SANDBOX_NAME}
        title={`${checkpoint.label} 화면`}
        src={url}
        className="qa-account-frame"
        style={frameWidth ? { width: frameWidth, flex: '0 0 auto' } : undefined}
      /> : <p className="qa-center">책 정보를 불러오고 있어요.</p>}
    </div>
  </div>;
}
