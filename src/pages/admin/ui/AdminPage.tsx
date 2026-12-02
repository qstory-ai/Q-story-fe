import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { QaSidebar, QaBuildInfo, QaCheckControl, QaSavedScreens, useQaResource, type QaCheck } from '@/features/qa-workspace';
import { listStories, type StoryCatalogEntry } from '@/entities/story';
import { QA_ACTIVITIES, QA_STATUSES, qaActivityEnabled, qaCheckpointEnabled, qaPath } from '@/shared/qa';
import { storyQaActivities } from '../model/story-qa';

export function AdminPage() {
  const [params, setParams] = useSearchParams();
  const [stories, setStories] = useState<StoryCatalogEntry[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState('');
  const story = stories.find(item => item.storyId === params.get('story')) ?? stories[0];
  const enabled = story ? storyQaActivities(story) : [];
  const activity = QA_ACTIVITIES.find(item => item.id === params.get('activity'))
    ?? QA_ACTIVITIES.find(item => qaActivityEnabled(item.id, enabled));
  const available = Boolean(activity && qaActivityEnabled(activity.id, enabled));
  const checkpoints = activity?.checkpoints.filter(item => qaCheckpointEnabled(item, enabled) && item.label.includes(query.trim())) ?? [];
  const alternatives = activity ? stories.filter(item => item.storyId !== story?.storyId && qaActivityEnabled(activity.id, storyQaActivities(item))) : [];
  const checks = useQaResource<QaCheck[]>(story ? `checks?storyId=${encodeURIComponent(story.storyId)}` : null);

  useEffect(() => {
    let active = true;
    listStories().then(value => { if (active) { setStories(value); setStatus('ready'); } })
      .catch(() => { if (active) setStatus('error'); });
    return () => { active = false; };
  }, [attempt]);

  const copy = async (path: string) => {
    try { await navigator.clipboard.writeText(new URL(path, window.location.origin).href); setNotice('링크를 복사했어요. 팀원도 같은 단계에서 시작할 수 있어요.'); }
    catch { setNotice('복사하지 못했어요. 화면을 연 뒤 주소창의 링크를 복사해 주세요.'); }
  };

  return <main className="qa-shell qa-dashboard">
    <QaSidebar />
    <section className="qa-content">
      <header className="qa-heading"><div><span className="qa-environment">개발서버</span><h1>원하는 순간부터, QA</h1><p>독서 전·후의 모든 활동을 고르고, 원하는 화면부터 확인하세요.</p></div></header>
      <QaBuildInfo />
      <QaSavedScreens />
      {checks.error && <p role="alert">{checks.error} <button onClick={checks.refresh}>체크리스트 다시 불러오기</button></p>}
      {status === 'loading' && <p role="status">책 목록을 불러오고 있어요…</p>}
      {status === 'error' && <div role="alert"><p>책 목록을 불러오지 못했어요.</p><button onClick={() => { setStatus('loading'); setAttempt(value => value + 1); }}>다시 불러오기</button></div>}
      {status === 'ready' && !story && <p>개발서버에 등록된 책이 없어요.</p>}
      {status === 'ready' && story && <>
        <div className="qa-book-panel">
          {story.coverImageUrl && <img key={story.coverImageUrl} src={story.coverImageUrl} alt="" className="qa-cover" onError={event => { event.currentTarget.style.display = 'none'; }} />}
          <div><label>확인할 책<select aria-label="확인할 책" value={story.storyId} onChange={event => { setQuery(''); setParams({ story: event.target.value, activity: activity?.id ?? 'before' }); }}>
            {stories.map(item => <option key={item.storyId} value={item.storyId}>{item.title}</option>)}
          </select></label><p>{story.storyId} · 콘텐츠 {story.contentVersion}</p></div>
          <div className="qa-book-shortcuts">
            {qaActivityEnabled('before', enabled) && <Link className="qa-text-link" to={qaPath(story.storyId, 'before')}>독서 전 활동 시작</Link>}
            {qaActivityEnabled('after', enabled) && <Link className="qa-text-link" to={qaPath(story.storyId, 'after', 'pick')}>독후활동 선택 화면</Link>}
          </div>
        </div>
        <nav className="qa-activity-groups" aria-label="QA 활동">
          {(['before', 'after'] as const).map(phase => <section className="qa-activity-group" key={phase} aria-labelledby={`qa-group-${phase}`}>
            <h2 id={`qa-group-${phase}`}>{phase === 'before' ? '독서 전 활동' : '독서 후 활동'}</h2>
            <div className="qa-activity-options">{QA_ACTIVITIES.filter(item => phase === 'before' ? item.id === 'before' : item.id !== 'before').map(item => {
              const supported = qaActivityEnabled(item.id, enabled);
              const points = item.checkpoints.filter(point => qaCheckpointEnabled(point, enabled));
              const count = points.length;
              const passed = points.filter(point => checks.data?.some(check => check.path === qaPath(story.storyId, item.id, point.id) && check.status === 'PASSED')).length;
              const activityChecks = checks.data?.filter(check => check.screen.activity === item.id) ?? [];
              const activityStatus = activityChecks.some(check => check.status === 'ISSUE') ? 'ISSUE'
                : activityChecks.some(check => check.status === 'RETEST') ? 'RETEST'
                  : passed === count && count > 0 ? 'PASSED' : 'UNREVIEWED';
              return <button className="qa-activity-option" key={item.id} aria-pressed={item.id === activity?.id} onClick={() => { setQuery(''); setParams({ story: story.storyId, activity: item.id }); }}>
                <strong>{item.id === 'before' ? '표지 보고 상상하기' : item.label}</strong>
                {supported && <span className={`qa-status-badge qa-status-${activityStatus.toLowerCase()}`}>{QA_STATUSES[activityStatus]}</span>}
                <span>{supported ? `${count}개 화면 · 통과 ${passed}/${count}` : '다른 책에서 확인하기'}</span>
              </button>;
            })}</div>
          </section>)}
        </nav>
        {activity ? <><div className="qa-section-heading"><div><h2>{activity.label}</h2><p>{activity.description}</p></div><input type="search" aria-label="단계 검색" placeholder="확인할 단계 검색" value={query} onChange={event => setQuery(event.target.value)} /></div>
          {!available ? <div className="qa-unavailable"><p>「{story.title}」에는 이 활동이 없어요.</p>
            {alternatives.length ? <><p>다음 책에서 확인할 수 있어요.</p><div className="qa-account-actions">{alternatives.map(item => <Link className="qa-primary" key={item.storyId} to={`/admin?story=${encodeURIComponent(item.storyId)}&activity=${activity.id}`} onClick={() => setQuery('')}>{item.title}에서 보기</Link>)}</div></>
              : <p>아직 이 활동을 제공하는 책이 없어요.</p>}
          </div> : <>
          <p className="qa-hint">{activity.id === 'after' ? '책 읽기 완료 인사부터 활동 선택까지 확인할 수 있어요. 활동을 시작하면 QA 화면에서 이어집니다.' : '중간 단계는 예시 대화와 결과를 준비해 시작해요. 이후 음성·대화·생성 동작은 개발서버로 연결됩니다.'}</p>
          <div className="qa-checkpoints">
            {checkpoints.map(item => <article className="qa-checkpoint" key={item.id}>
              <div><span className="qa-step-kind">{item.sample ? '예시 상태' : '실제 화면'}</span><h3>{item.label}</h3></div>
              <QaCheckControl screen={{ storyId: story.storyId, storyTitle: story.title, activity: activity.id, step: item.id, scenario: 'normal', runtimeStage: item.id }}
                check={checks.data?.find(check => check.path === qaPath(story.storyId, activity.id, item.id))} token={checks.token} onChange={checks.refresh} disabled={!checks.data} />
              <div className="qa-card-actions"><Link className="qa-primary" to={qaPath(story.storyId, activity.id, item.id)}>화면 열기</Link><button aria-label={`${item.label} 링크 복사`} onClick={() => void copy(qaPath(story.storyId, activity.id, item.id))}>링크 복사</button></div>
            </article>)}
          </div>{!checkpoints.length && <p>검색한 단계가 없어요.</p>}</>}</>
          : <p>이 책에는 열린 활동이 없어요.</p>}
      </>}
      <p className="qa-notice" role="status">{notice}</p>
    </section>
  </main>;
}
