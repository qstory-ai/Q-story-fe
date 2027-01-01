import { useEffect, useRef, useState } from 'react';
import { ArrowRight, BookOpen, Columns2, Copy, Search, SlidersHorizontal } from 'lucide-react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { QaSidebar, QaBuildInfo, QaCheckControl, QaSavedScreens, QaServerDiff, useQaBridge, useQaBridgeChecks, useQaResource, type QaBridge, type QaCheck } from '@/features/qa-workspace';
import { listStories, type StoryCatalogEntry } from '@/entities/story';
import { QA_ACTIVITIES, QA_ADVENTURE_PHASES, QA_ADVENTURE_STORY_ID, QA_SERVERS, QA_STATUSES, qaActivityEnabled, qaCheckpointEnabled, qaPath, qaServerForHost, qaServerSwitchUrl, qaSplitPath, type QaCheckStatus, type QaScreen, type QaServer } from '@/shared/qa';
import { storyQaActivities } from '../model/story-qa';

const SHORT: Record<QaServer, string> = { dev: '개발', prod: '운영' };

/** 다른 주소의 확인 상태. 다리가 없거나 로그인이 없으면 상태 대신 안내를 보여 준다. */
function OtherServerCheck({ bridge, screen, check, ready, onChange }: { bridge: QaBridge; screen: QaScreen; check?: QaCheck; ready: boolean; onChange: () => void }) {
  const server = QA_SERVERS[bridge.server];
  if (bridge.status === 'ready') return <QaCheckControl compact label={SHORT[bridge.server]} screen={screen} check={check} token="" save={bridge.setCheck} onChange={onChange} disabled={!ready} />;
  return <div className="qa-check-fallback"><span className="qa-check-server">{SHORT[bridge.server]}</span>
    {bridge.status === 'connecting' ? <span>연결 중…</span>
      : bridge.status === 'auth-required' ? <a href={`${server.origin}/qa`} target="_blank" rel="noreferrer" title={`${server.host}에서 로그인하고 돌아오면 바로 보여요`}>{SHORT[bridge.server]} 로그인 필요</a>
        : <span title={`${server.host}에 이 기능이 아직 배포되지 않았거나 연결하지 못했어요`}>{SHORT[bridge.server]} 반영 전</span>}
  </div>;
}

export function AdminPage() {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const returnState = { qaReturnTo: location.pathname + location.search };
  const [stories, setStories] = useState<StoryCatalogEntry[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState('');
  const activityOptions = useRef<HTMLDivElement>(null);
  const query = params.get('q') ?? '';
  const filter = params.get('status') ?? '';
  // 확인 대상 서버는 주소로 정해진다. qa.qstory.ai.kr이면 운영, 나머지는 개발.
  const server = qaServerForHost(window.location.hostname);
  const prod = server === 'prod';
  const select = (next: Record<string, string>) => setParams(next);
  const story = stories.find(item => item.storyId === params.get('story')) ?? stories[0];
  const enabled = story ? storyQaActivities(story) : [];
  const activity = QA_ACTIVITIES.find(item => item.id === params.get('activity'))
    ?? QA_ACTIVITIES.find(item => qaActivityEnabled(item.id, enabled));
  const available = Boolean(activity && qaActivityEnabled(activity.id, enabled));
  const points = activity?.checkpoints.filter(item => qaCheckpointEnabled(item, enabled)) ?? [];
  const alternatives = activity ? stories.filter(item => item.storyId !== story?.storyId && qaActivityEnabled(activity.id, storyQaActivities(item))) : [];
  const checks = useQaResource<QaCheck[]>(story ? `checks?storyId=${encodeURIComponent(story.storyId)}` : null);
  // 다른 서버의 확인 상태는 그 주소의 /qa/bridge를 숨은 iframe으로 띄워 받는다. 로그인도 그 주소 것을 쓴다.
  const other: QaServer = prod ? 'dev' : 'prod';
  const bridge = useQaBridge(other);
  const otherChecks = useQaBridgeChecks(bridge, story?.storyId ?? null);
  const checkFor = (step: string) => checks.data?.find(check => check.path === qaPath(story!.storyId, activity!.id, step));
  const countStatus = (value: QaCheckStatus) => points.filter(point => (checkFor(point.id)?.status ?? 'UNREVIEWED') === value).length;
  const checkpoints = points.filter(item => item.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()) && (!filter || (checkFor(item.id)?.status ?? 'UNREVIEWED') === filter));
  const setFilter = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
  };

  useEffect(() => {
    let active = true;
    listStories().then(value => { if (active) { setStories(value); setStatus('ready'); } })
      .catch(() => { if (active) setStatus('error'); });
    return () => { active = false; };
  }, [attempt]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 4000);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    const options = activityOptions.current;
    const selected = options?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (options && selected) options.scrollLeft = selected.offsetLeft - (options.clientWidth - selected.offsetWidth) / 2;
  }, [activity?.id, story?.storyId]);
  const copy = async (path: string) => {
    try { await navigator.clipboard.writeText(new URL(path, window.location.origin).href); setNotice('링크를 복사했어요. 같은 단계에서 바로 시작할 수 있어요.'); }
    catch { setNotice('복사하지 못했어요. 화면을 연 뒤 주소창의 링크를 복사해 주세요.'); }
  };

  return <main className="qa-shell qa-dashboard">
    <QaSidebar />
    <section className="qa-content">
      <header className="qa-heading qa-home-heading"><div><span className="qa-eyebrow">QA WORKSPACE</span><h1>원하는 순간부터, QA</h1><p>책과 활동을 고르고, 확인할 단계로 바로 이동하세요.</p></div><div className="qa-server-switch" role="group" aria-label="확인할 서버">{(Object.keys(QA_SERVERS) as QaServer[]).map(value => server === value
        ? <span key={value} className="qa-server-current" aria-current="true">{QA_SERVERS[value].label}</span>
        : <a key={value} href={qaServerSwitchUrl(value, location.pathname, location.search)} title={`${QA_SERVERS[value].host}에서 같은 화면 열기`}>{QA_SERVERS[value].label}</a>)}</div></header>
      {prod && <div className="qa-server-notice" role="note"><strong>운영서버에서 확인하고 있어요</strong><p>운영 AI가 실제로 답하고, 진행한 기록은 운영 DB에 남아요. QA 주소와 QA 계정 기록은 이용 통계에서 빠져요. 확인 상태도 운영서버에 따로 저장돼요.</p></div>}
      <QaServerDiff />
      {/* 그림책 모험대는 책을 고르지 않는다. 독서 전·중·후와 따로 모험 순서대로 바로 연다(1/1 지명 요청). */}
      <nav className="qa-activity-groups" aria-label="그림책 모험대 QA">
        <span className="qa-field-label">그림책 모험대 · 이전 버전 화면</span>
        <div className="qa-activity-options">{QA_ADVENTURE_PHASES.map(item => <Link className="qa-activity-option" key={item.step} state={returnState} to={qaPath(QA_ADVENTURE_STORY_ID, 'adventure', item.step)}>
          <span className="qa-activity-phase">{item.phase}</span>
          <strong>{item.title}</strong>
          <span className="qa-activity-progress">화면 열기 <ArrowRight size={13} aria-hidden="true" /></span>
        </Link>)}</div>
      </nav>
      {status === 'loading' && <div className="qa-empty" role="status">책 목록을 불러오고 있어요…</div>}
      {status === 'error' && <div className="qa-empty" role="alert"><p>책 목록을 불러오지 못했어요.</p><button onClick={() => { setStatus('loading'); setAttempt(value => value + 1); }}>다시 불러오기</button></div>}
      {status === 'ready' && !story && <div className="qa-empty">{QA_SERVERS[server].label}에 등록된 책이 없어요.</div>}
      {status === 'ready' && story && <>
        <div className="qa-book-panel">
          <div className="qa-book-art"><BookOpen aria-hidden="true" size={24} />{story.coverImageUrl && <img key={story.coverImageUrl} src={story.coverImageUrl} alt="" className="qa-cover" onError={event => { event.currentTarget.style.display = 'none'; }} />}</div>
          <div className="qa-book-select"><label><span className="qa-field-label">01 · 확인할 책</span><select aria-label="확인할 책" value={story.storyId} onChange={event => select({ story: event.target.value, activity: activity?.id ?? 'before' })}>
            {stories.map(item => <option key={item.storyId} value={item.storyId}>{item.title}</option>)}
          </select></label></div>
          <div className="qa-book-shortcuts">
            {qaActivityEnabled('before', enabled) && <Link className="qa-text-link" state={returnState} to={qaPath(story.storyId, 'before')}>독서 전 활동 시작 <ArrowRight size={14} aria-hidden="true" /></Link>}
            <Link className="qa-text-link" state={returnState} to={qaPath(story.storyId, 'reading')}>독서 중 플레이어 <ArrowRight size={14} aria-hidden="true" /></Link>
            {qaActivityEnabled('after', enabled) && <Link className="qa-text-link" state={returnState} to={qaPath(story.storyId, 'after', 'pick')}>독후활동 선택 화면 <ArrowRight size={14} aria-hidden="true" /></Link>}
            <Link className="qa-text-link" state={returnState} to={qaPath(story.storyId, 'trial', 'start')}>이 책으로 유저 플로우 보기 <ArrowRight size={14} aria-hidden="true" /></Link>
          </div>
        </div>
        <nav className="qa-activity-groups" aria-label="QA 활동">
          <span className="qa-field-label">02 · 활동 선택</span>
          <div className="qa-activity-options" ref={activityOptions}>{QA_ACTIVITIES.map(item => {
            const supported = qaActivityEnabled(item.id, enabled);
            const activityPoints = item.checkpoints.filter(point => qaCheckpointEnabled(point, enabled));
            const passed = activityPoints.filter(point => checks.data?.some(check => check.path === qaPath(story.storyId, item.id, point.id) && check.status === 'PASSED')).length;
            const activityChecks = checks.data?.filter(check => check.screen.activity === item.id) ?? [];
            const activityStatus = activityChecks.some(check => check.status === 'ISSUE') ? 'ISSUE'
              : activityChecks.some(check => check.status === 'RETEST') ? 'RETEST'
                : passed === activityPoints.length && activityPoints.length > 0 ? 'PASSED' : 'UNREVIEWED';
            return <button className={`qa-activity-option${!supported ? ' qa-activity-unavailable' : ''}`} key={item.id} aria-pressed={item.id === activity?.id} onClick={() => select({ story: story.storyId, activity: item.id })}>
              <span className="qa-activity-phase">{item.id === 'before' ? '독서 전' : item.id === 'reading' ? '독서 중' : '독서 후'}</span>
              <strong>{item.id === 'before' ? '표지 보고 상상하기' : item.label}</strong>
              <span className="qa-activity-progress">{supported ? <><i className={`qa-dot qa-status-${activityStatus.toLowerCase()}`} aria-hidden="true" />{checks.data ? `통과 ${passed}/${activityPoints.length}` : '상태 불러오는 중'}</> : '다른 책에서 확인'}{supported && checks.data && <span className="qa-sr-only">{QA_STATUSES[activityStatus]}</span>}</span>
            </button>;
          })}</div>
        </nav>
        <div className="qa-workspace-grid"><section className="qa-screen-browser" aria-label="단계 목록">
          {activity ? <>
            <div className="qa-section-heading"><div><span className="qa-field-label">03 · 단계 바로 열기</span><h2>{activity.label}</h2></div>{available && <span className="qa-total">{points.length}개 화면</span>}</div>
            {!available ? <div className="qa-empty"><BookOpen size={28} aria-hidden="true" /><p>「{story.title}」에는 이 활동이 없어요.</p>
              {alternatives.length ? <><small>활동을 제공하는 책으로 이동해 주세요.</small><div className="qa-account-actions">{alternatives.map(item => <Link className="qa-primary" key={item.storyId} to={`/qa?story=${encodeURIComponent(item.storyId)}&activity=${activity.id}`}>{item.title}에서 보기</Link>)}</div></> : <p>아직 이 활동을 제공하는 책이 없어요.</p>}
            </div> : <>
              <div className="qa-stage-filters">
                <label className="qa-search"><Search size={17} aria-hidden="true" /><input type="search" aria-label="단계 검색" placeholder="확인할 단계 검색" value={query} onChange={event => setFilter('q', event.target.value)} /></label>
                <div className="qa-filter-tabs" aria-label="체크리스트 상태 필터"><button aria-pressed={!filter} onClick={() => setFilter('status', '')}>전체 <span>{points.length}</span></button>
                  {Object.entries(QA_STATUSES).map(([value, label]) => <button key={value} aria-pressed={filter === value} disabled={!checks.data} onClick={() => setFilter('status', value)}>{label} <span>{checks.data ? countStatus(value as QaCheckStatus) : '—'}</span></button>)}
                </div>
              </div>
              {checks.error && <p className="qa-inline-error" role="alert">{checks.error} <button onClick={checks.refresh}>다시 불러오기</button></p>}
              <div className="qa-checkpoints">
                {checkpoints.map(item => {
                  const screen: QaScreen = { storyId: story.storyId, storyTitle: story.title, activity: activity.id, step: item.id, scenario: 'normal', runtimeStage: item.id };
                  const path = qaPath(story.storyId, activity.id, item.id);
                  const own = <QaCheckControl key={server} compact label={SHORT[server]} screen={screen} check={checkFor(item.id)} token={checks.token} onChange={checks.refresh} disabled={!checks.data} />;
                  const remote = <OtherServerCheck key={other} bridge={bridge} screen={screen} check={otherChecks.data?.find(check => check.path === path)} ready={Boolean(otherChecks.data)} onChange={otherChecks.refresh} />;
                  return <article className="qa-checkpoint" key={`${story.storyId}:${activity.id}:${item.id}`}>
                  <span className="qa-step-number" aria-hidden="true">{String(points.indexOf(item) + 1).padStart(2, '0')}</span>
                  <div className="qa-checkpoint-title"><h3>{item.label}</h3><span className="qa-step-kind">{item.sample ? '예시 대화·결과로 시작' : '활동 화면에서 시작'}</span></div>
                  <div className="qa-check-pair">{prod ? [remote, own] : [own, remote]}</div>
                  <div className="qa-card-actions"><Link className="qa-open-screen" state={returnState} to={path}>화면 열기 <ArrowRight size={15} aria-hidden="true" /></Link>
                    <Link className="qa-open-split" title="개발서버와 운영서버 화면을 나란히 열어요" to={qaSplitPath({ storyId: story.storyId, activity: activity.id, step: item.id, scenario: 'normal' })}><Columns2 size={15} aria-hidden="true" />나란히 열기</Link>
                    <button className="qa-icon-button" aria-label={`${item.label} 링크 복사`} title="링크 복사" onClick={() => void copy(path)}><Copy size={16} aria-hidden="true" /></button></div>
                  </article>;
                })}
              </div>
              {!checkpoints.length && <div className="qa-empty"><SlidersHorizontal size={26} aria-hidden="true" /><p>선택한 조건에 맞는 단계가 없어요.</p><button onClick={() => setParams({ story: story.storyId, activity: activity.id }, { replace: true })}>검색·필터 초기화</button></div>}
              <p className="qa-footnote">예시 상태에서 시작한 뒤에는 {QA_SERVERS[server].label}에서 실제로 진행해요. 오류 상황은 화면 안의 ‘이동·오류 설정’에서 선택하세요.</p>
            </>}
          </> : <div className="qa-empty">이 책에는 열린 활동이 없어요.</div>}
        </section><aside className="qa-personal-panel"><QaSavedScreens returnTo={location.pathname + location.search} /><details className="qa-guide"><summary>QA는 이렇게 진행해요</summary><ol><li>확인할 단계를 바로 열어요.</li><li>문제가 있으면 ‘버그 제보’를 눌러요.</li><li>수정된 화면을 확인하고 상태를 바꿔요.</li></ol><p>기본 화면의 상태는 이 목록에서, 오류 상황의 상태는 활동 화면 안에서 확인할 수 있어요.</p><Link className="qa-text-link" to="/qa/issues">팀의 버그 제보 보기 <ArrowRight size={14} aria-hidden="true" /></Link></details></aside></div>
      </>}
      <footer className="qa-workspace-footer"><QaBuildInfo /></footer>
      {bridge.frame}
      <div className={notice ? 'qa-toast' : 'qa-sr-only'} role="status">{notice}</div>
    </section>
  </main>;
}
