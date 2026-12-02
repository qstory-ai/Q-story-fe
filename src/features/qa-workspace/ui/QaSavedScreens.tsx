import { useState } from 'react';
import { ArrowUpRight, Bookmark, RefreshCw, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { QA_SCENARIOS, qaSelection } from '@/shared/qa';
import { qaRequest, type QaScreens, type QaSavedScreen } from '../model/toolkit-api';
import { useQaResource } from '../model/use-qa-resource';
import { qaDate } from './QaBuildInfo';

export function QaSavedScreens({ returnTo }: { returnTo?: string }) {
  const resource = useQaResource<QaScreens>('screens');
  const [tab, setTab] = useState<'favorites' | 'recent'>('recent');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const toggle = async (item: QaSavedScreen) => {
    setBusy(item.path); setError('');
    try { await qaRequest(resource.token, 'screens/favorite', { screen: item.screen, favorite: !item.favorite }); resource.refresh(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : '저장하지 못했어요.'); }
    finally { setBusy(''); }
  };
  return <section className="qa-saved" aria-label="내 QA 바로가기">
    <div className="qa-saved-heading"><h2><Bookmark size={17} aria-hidden="true" />내 바로가기</h2><button className="qa-icon-button" aria-label="내 바로가기 새로고침" onClick={resource.refresh}><RefreshCw size={15} aria-hidden="true" /></button></div>
    <div className="qa-saved-tabs"><button aria-pressed={tab === 'recent'} onClick={() => setTab('recent')}>최근 본 화면</button><button aria-pressed={tab === 'favorites'} onClick={() => setTab('favorites')}>내 즐겨찾기</button></div>
    {(resource.error || error) && <p role="alert">{resource.error || error}</p>}
    {!resource.data && !resource.error && <p role="status">내 화면을 불러오는 중…</p>}
    {resource.data && !resource.data[tab].length && <div className="qa-saved-empty"><Bookmark size={24} aria-hidden="true" /><p>{tab === 'favorites' ? '자주 확인하는 단계를 모아두세요.' : '방금 확인한 단계로 돌아오세요.'}</p><small>{tab === 'favorites' ? '활동 화면의 ☆ 즐겨찾기로 저장할 수 있어요.' : '활동을 열면 최근 본 화면이 여기에 남아요.'}</small></div>}
    <ul className="qa-saved-list">{resource.data?.[tab].map(item => {
      const selection = qaSelection(item.screen.activity, item.screen.step);
      return <li key={item.path}><Link to={item.path} state={{ qaReturnTo: returnTo }}><small>{item.screen.storyTitle} · {selection?.group.label}</small><strong>{selection?.checkpoint.label ?? item.screen.step}<ArrowUpRight size={14} aria-hidden="true" /></strong>{item.screen.scenario !== 'normal' && <small>{QA_SCENARIOS[item.screen.scenario]}</small>}<time dateTime={item.visitedAt ?? undefined}>{qaDate(item.visitedAt)}</time></Link>
        <button className="qa-icon-button" disabled={!!busy} aria-pressed={item.favorite} aria-label={item.favorite ? '즐겨찾기 해제' : '즐겨찾기 저장'} onClick={() => void toggle(item)}><Star size={16} fill={item.favorite ? 'currentColor' : 'none'} aria-hidden="true" /></button></li>;
    })}</ul>
  </section>;
}
