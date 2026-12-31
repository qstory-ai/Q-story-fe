import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Copy, RotateCcw } from 'lucide-react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { loadStoryPackage } from '@/entities/story';
import { clearQaSandboxSession, fetchQaTestSession, qaSandboxSessionOwner, seedQaSandboxSession, useAuth } from '@/entities/auth';
import { messageForError } from '@/shared/api';
import { QA_ACCOUNT_SANDBOX_NAME, QA_SERVERS, provideQaTestLogin, qaAppUrl, qaPath, qaSandboxAuth, qaSandboxStorages, qaServerForHost, resetQaSandboxAuth, type QaAppActivity, type QaAppCheckpoint, type QaScreen, type QaServer, type QaTestRole } from '@/shared/qa';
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

const LOGIN_ROLES: Record<string, QaTestRole> = { 보호자: 'PARENT', '보호자(이용권)': 'PARENT_PASS', 선생님: 'TUTOR', 기관: 'DIRECTOR' };
const TEST_ROLE_LABELS: Record<QaTestRole, string> = { PARENT: '보호자', PARENT_PASS: '보호자(이용권)', TUTOR: '선생님', DIRECTOR: '기관' };
/**
 * 공용 보호자 계정에 정해 둔 리포트 비밀번호. 리포트 탭과 모험 리포트를 열 때 물어본다.
 * 운영서버는 보호자 계정에, 개발서버는 보호자와 보호자(이용권) 계정에 정해 두었다(2026-12-31).
 */
const QA_PARENT_REPORT_PIN = '000000';
const REPORT_PIN_ROLES: Record<QaServer, QaTestRole[]> = { prod: ['PARENT'], dev: ['PARENT', 'PARENT_PASS'] };
/** dev.qstory.ai.kr은 보안 헤더(X-Frame-Options: DENY)가 iframe을 막아 앱 화면이 비어 보인다. */
const FRAME_BLOCKED_HOSTS = ['dev.qstory.ai.kr'];

/** 이 QA 창에서 받은 역할별 테스트 계정 id. iframe 안 로그인이 테스트 계정인지 볼 때 쓴다. */
const testUserIds = new Map<QaTestRole, string>();

/**
 * 이 단계에서 iframe에 넣을 테스트 계정 역할. 로그인이 필요 없는 단계는 null.
 * "아무 역할"이면 지금 들어가 있는 테스트 계정을 그대로 쓰고, 없으면 보호자로 연다.
 */
function qaFrameRole(login: string | undefined, current: { userId: string; role: string } | null): QaTestRole | null {
  if (!login) return null;
  const role = LOGIN_ROLES[login];
  if (role) return role;
  const currentRole = current?.role as QaTestRole | undefined;
  return currentRole && currentRole in TEST_ROLE_LABELS && testUserIds.get(currentRole) === current?.userId ? currentRole : 'PARENT';
}

/**
 * iframe을 띄우기 전에 그 단계에 맞는 테스트 계정으로 로그인해 둔다. 준비가 끝난 단계 키를 돌려준다.
 * 로그인이 필요 없는 단계(가입·로그인 화면, 무료 체험)는 로그인을 지운다. 체험 기록은 그대로 둔다.
 */
function useFrameLogin(checkpoint: QaAppCheckpoint | undefined, run: number) {
  const { state } = useAuth();
  const token = state.status === 'authenticated' ? state.token : null;
  const [result, setResult] = useState<{ key: string; role: QaTestRole | null; error: string } | null>(null);

  // iframe 안 가입 화면이 "가입 완료"를 누르면 이 함수로 테스트 계정 로그인을 받는다.
  useEffect(() => token ? provideQaTestLogin(async role => {
    const session = await fetchQaTestSession(token, role);
    testUserIds.set(role, session.auth.user.id);
    return session.auth;
  }) : undefined, [token]);

  const login = checkpoint?.login;
  const key = checkpoint ? `${checkpoint.id}:${run}` : '';
  useEffect(() => {
    if (!key || !token) return;
    let active = true;
    prepareFrameLogin(token, login)
      .then(role => { if (active) setResult({ key, role, error: '' }); })
      .catch((failure: unknown) => { if (active) setResult({ key, role: null, error: messageForError(failure, '테스트 계정으로 로그인하지 못했어요.') }); });
    return () => { active = false; };
  }, [key, login, token]);

  const current = result?.key === key ? result : null;
  return { ready: current && !current.error ? current : null, error: current?.error ?? '' };
}

/** iframe 저장소에 이 단계의 로그인을 맞춰 둔다. 이미 같은 역할의 테스트 계정이면 그대로 쓴다. */
async function prepareFrameLogin(token: string, login: string | undefined): Promise<QaTestRole | null> {
  const storages = qaSandboxStorages();
  const owner = qaSandboxSessionOwner(storages);
  const role = qaFrameRole(login, owner);
  if (!role) {
    clearQaSandboxSession(storages);
    return null;
  }
  if (owner && owner.role === role && testUserIds.get(role) === owner.userId) return role;
  const session = await fetchQaTestSession(token, role);
  testUserIds.set(role, session.auth.user.id);
  seedQaSandboxSession(storages, session.auth);
  return role;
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
  const frameLogin = useFrameLogin(checkpoint, run);
  const serverId = qaServerForHost(window.location.hostname);
  const server = QA_SERVERS[serverId];
  const returnTo = location.state && typeof location.state === 'object' && 'qaReturnTo' in location.state
    && typeof location.state.qaReturnTo === 'string' && /^\/qa(?:\/issues)?(?:\?[^#]*)?$/.test(location.state.qaReturnTo)
    ? location.state.qaReturnTo : '/qa';

  useEffect(() => {
    const timer = setInterval(() => setPath(previous => { const next = framePath(frame.current); return next === previous ? previous : next; }), 800);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  if (!checkpoint) return <main className="qa-shell qa-center"><h1>없는 QA 단계예요</h1><Link to="/qa">QA 목록으로</Link></main>;
  const trial = activity.id === 'trial';
  // 무료 체험은 책 정보를 불러온 뒤 연다. 마지막 장면 주소를 채워야 해서다.
  const url = story ? qaAppUrl(checkpoint.url, activity.storyId, story.lastSceneId, window.location.hostname) : null;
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
        <Link className="qa-back" to={returnTo}><ArrowLeft size={16} aria-hidden="true" />{returnTo.startsWith('/qa/issues') ? '제보로 돌아가기' : 'QA 목록'}</Link>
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
        {FRAME_BLOCKED_HOSTS.includes(window.location.hostname) && <strong>이 주소에서는 앱 화면이 비어 보여요. 개발서버 QA는 {QA_SERVERS.dev.host}/qa에서 열어 주세요. </strong>}
        {checkpoint.hint && <strong>{checkpoint.hint} </strong>}
        {frameLogin.ready?.role && <strong>{TEST_ROLE_LABELS[frameLogin.ready.role]} 테스트 계정으로 로그인한 화면이에요. </strong>}
        {frameLogin.ready?.role && REPORT_PIN_ROLES[serverId].includes(frameLogin.ready.role) && <strong>리포트 비밀번호는 {QA_PARENT_REPORT_PIN}이에요. 다른 숫자로 바꾸지 말아 주세요. </strong>}
        칸은 미리 채워져 있어요. 가입 완료를 누르면 새 계정을 만들지 않고 역할별 테스트 계정으로 들어가요. 아이 등록과 첫 반 만들기, 기관 등록은 미리보기라 저장하지 않아요. 다른 화면에서 저장한 내용은 {server.label}의 공용 테스트 계정에 실제로 남아요.
      </p>
      <div className="qa-run-action-row">
        <QaRunTools screen={screen} messages={[]} conversation={false} />
        <button className="qa-copy-current" onClick={() => void copy()}><Copy size={15} aria-hidden="true" />링크 복사</button>
      </div>
      <span className={notice ? 'qa-toast' : 'qa-sr-only'} role="status">{notice}</span>
    </header>
    <div className="qa-stage qa-account-stage">
      {frameLogin.error ? <p className="qa-center" role="alert">{frameLogin.error}</p> : !frameLogin.ready ? <p className="qa-center">테스트 계정으로 로그인하고 있어요.</p> : url ? <iframe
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
