import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/entities/auth';
import { listStories, type StoryCatalogEntry } from '@/entities/story';
import { QA_ACTIVITIES, qaPath } from '@/shared/qa';

export function AdminPage() {
  const { state, logout } = useAuth();
  const [params, setParams] = useSearchParams();
  const [stories, setStories] = useState<StoryCatalogEntry[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState('');
  const story = stories.find(item => item.storyId === params.get('story')) ?? stories[0];
  const activities = QA_ACTIVITIES.filter(item => !story?.activities || (item.id === 'before'
    ? story.activities.preReading : story.activities.afterReading.includes(item.id)));
  const activity = activities.find(item => item.id === params.get('activity')) ?? activities[0];
  const checkpoints = activity?.checkpoints.filter(item => item.label.includes(query.trim())) ?? [];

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
    <aside className="qa-sidebar">
      <Link className="qa-brand" to="/admin">Q STORY <span>ADMIN</span></Link>
      <p className="qa-nav-label">워크스페이스</p>
      <Link className="qa-nav-item qa-nav-active" to="/admin" aria-current="page">화면 QA</Link>
      <Link className="qa-nav-item" to="/staff">이야기 편집</Link>
      <Link className="qa-nav-item" to="/internal/replay">화면 녹화 다시 보기</Link>
      <Link className="qa-nav-item" to="/internal/guardian-contacts">체험 보호자 연락처</Link>
      <Link className="qa-nav-item" to="/internal/ui-kit">UI 컴포넌트</Link>
      <div className="qa-account"><span>{state.status === 'authenticated' ? state.user.displayName : '운영자'}</span><button onClick={logout}>로그아웃</button></div>
    </aside>
    <section className="qa-content">
      <header className="qa-heading"><div><span className="qa-environment">개발서버</span><h1>원하는 순간부터, QA</h1><p>책과 활동을 고르고 확인할 화면을 바로 열어보세요.</p></div></header>
      {status === 'loading' && <p role="status">책 목록을 불러오고 있어요…</p>}
      {status === 'error' && <div role="alert"><p>책 목록을 불러오지 못했어요.</p><button onClick={() => { setStatus('loading'); setAttempt(value => value + 1); }}>다시 불러오기</button></div>}
      {status === 'ready' && !story && <p>개발서버에 등록된 책이 없어요.</p>}
      {status === 'ready' && story && <>
        <div className="qa-book-panel">
          {story.coverImageUrl && <img key={story.coverImageUrl} src={story.coverImageUrl} alt="" className="qa-cover" onError={event => { event.currentTarget.style.display = 'none'; }} />}
          <div><label>확인할 책<select aria-label="확인할 책" value={story.storyId} onChange={event => { setQuery(''); setParams({ story: event.target.value, activity: activity?.id ?? 'before' }); }}>
            {stories.map(item => <option key={item.storyId} value={item.storyId}>{item.title}</option>)}
          </select></label><p>{story.storyId} · 콘텐츠 {story.contentVersion}</p></div>
          <Link className="qa-text-link" to={`/stories/${encodeURIComponent(story.storyId)}/before`}>처음부터 진행하기</Link>
        </div>
        <nav className="qa-tabs" aria-label="QA 활동">
          {activities.map(item => <button key={item.id} aria-pressed={item.id === activity?.id} onClick={() => { setQuery(''); setParams({ story: story.storyId, activity: item.id }); }}>{item.label}</button>)}
        </nav>
        {activity ? <><div className="qa-section-heading"><div><h2>{activity.label}</h2><p>{activity.description}</p></div><input type="search" aria-label="단계 검색" placeholder="확인할 단계 검색" value={query} onChange={event => setQuery(event.target.value)} /></div>
          <p className="qa-hint">중간 단계는 예시 대화와 결과를 준비해 시작해요. 이후 음성·대화·생성 동작은 개발서버로 연결됩니다.</p>
          <div className="qa-checkpoints">
            {checkpoints.map(item => <article className="qa-checkpoint" key={item.id}>
              <div><span className="qa-step-kind">{item.sample ? '예시 상태' : '활동 시작'}</span><h3>{item.label}</h3></div>
              <div className="qa-card-actions"><Link className="qa-primary" to={qaPath(story.storyId, activity.id, item.id)}>화면 열기</Link><button aria-label={`${item.label} 링크 복사`} onClick={() => void copy(qaPath(story.storyId, activity.id, item.id))}>링크 복사</button></div>
            </article>)}
          </div>{!checkpoints.length && <p>검색한 단계가 없어요.</p>}</>
          : <p>이 책에는 열린 활동이 없어요.</p>}
      </>}
      <p className="qa-notice" role="status">{notice}</p>
    </section>
  </main>;
}
