import { useState } from 'react';
import { Link } from 'react-router-dom';
import { qaScreenLabel } from '@/shared/qa';
import { qaRequest, type QaScreens, type QaSavedScreen } from '../model/toolkit-api';
import { useQaResource } from '../model/use-qa-resource';
import { qaDate } from './QaBuildInfo';

export function QaSavedScreens() {
  const resource = useQaResource<QaScreens>('screens');
  const [tab, setTab] = useState<'favorites' | 'recent'>('favorites');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const toggle = async (item: QaSavedScreen) => {
    setBusy(item.path); setError('');
    try { await qaRequest(resource.token, 'screens/favorite', { screen: item.screen, favorite: !item.favorite }); resource.refresh(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : '저장하지 못했어요.'); }
    finally { setBusy(''); }
  };
  return <section className="qa-saved">
    <div className="qa-account-actions"><button aria-pressed={tab === 'favorites'} onClick={() => setTab('favorites')}>내 즐겨찾기</button><button aria-pressed={tab === 'recent'} onClick={() => setTab('recent')}>최근 본 화면</button><button onClick={resource.refresh}>새로고침</button></div>
    {(resource.error || error) && <p role="alert">{resource.error || error}</p>}
    {!resource.data && !resource.error && <p role="status">내 화면을 불러오는 중…</p>}
    {resource.data && !resource.data[tab].length && <p>{tab === 'favorites' ? '활동 화면에서 ☆ 즐겨찾기를 눌러 저장하세요.' : '확인한 단계가 여기에 남아요.'}</p>}
    <ul className="qa-saved-list">{resource.data?.[tab].map(item => <li key={item.path}><Link to={item.path}><strong>{qaScreenLabel(item.screen)}</strong><small>{qaDate(item.visitedAt)}</small></Link>
      <button disabled={!!busy} aria-label={item.favorite ? '즐겨찾기 해제' : '즐겨찾기 저장'} onClick={() => void toggle(item)}>{item.favorite ? '★' : '☆'}</button></li>)}</ul>
  </section>;
}
