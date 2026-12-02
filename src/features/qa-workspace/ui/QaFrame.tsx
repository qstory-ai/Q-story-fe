import { useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { getActivityContext, type ActivityContext } from '@/entities/story-activity';
import { QA_ACTIVITIES, QaSessionContext, qaActivityEnabled, qaCheckpointEnabled, qaPath, qaSelection, type QaActivity } from '@/shared/qa';
import './qa-workspace.css';

export function QaFrame({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const { storyId, activity } = useParams();
  const [params, setParams] = useSearchParams();
  const selection = qaSelection(activity, params.get('step'));
  const validSelection = Boolean(selection);
  const [context, setContext] = useState<ActivityContext | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [run, setRun] = useState(0);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!storyId || !validSelection) return;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20_000);
    let active = true;
    getActivityContext(storyId, controller.signal).then(value => { if (active) setContext(value); })
      .catch(() => { if (active) setError('활동 정보를 불러오지 못했어요.'); })
      .finally(() => clearTimeout(timer));
    return () => { active = false; controller.abort(); clearTimeout(timer); };
    // A checkpoint change must remount the activity, but does not change its content.
  }, [storyId, activity, attempt, validSelection]);

  if (!selection || !storyId) return <main className="qa-shell qa-center"><h1>없는 QA 단계예요</h1><Link to="/admin">QA 목록으로</Link></main>;
  const { group, checkpoint } = selection;
  const enabled = context?.activities ?? [];
  const available = qaActivityEnabled(group.id, enabled) && qaCheckpointEnabled(checkpoint, enabled);
  const guest = context?.characters.find(person => !person.id.endsWith('-GUIDE') && person.id !== context.narratorId) ?? null;
  const ready = context && available && (group.id !== 'reporter' || guest);
  const copy = async () => {
    try { await navigator.clipboard.writeText(window.location.href); setNotice('시작 단계 링크를 복사했어요.'); }
    catch { setNotice('복사하지 못했어요. 주소창의 링크를 복사해 주세요.'); }
  };

  return <div className="qa-runner">
    <header className="qa-toolbar">
      <Link className="qa-back" to={`/admin?story=${encodeURIComponent(storyId)}&activity=${group.id}`}>QA 목록</Link>
      <span className="qa-environment">개발</span>
      <strong>{context?.title ?? storyId} · {group.label}</strong>
      <label>활동<select aria-label="QA 활동 이동" value={group.id} disabled={!context} onChange={event => navigate(qaPath(storyId, event.target.value as QaActivity))}>
        {QA_ACTIVITIES.filter(item => item.id === group.id || qaActivityEnabled(item.id, enabled)).map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select></label>
      <label>시작 단계<select aria-label="QA 시작 단계" value={checkpoint.id} onChange={event => { setNotice(''); setParams({ step: event.target.value }); }}>
        {group.checkpoints.filter(item => item.id === checkpoint.id || qaCheckpointEnabled(item, enabled)).map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select></label>
      <button onClick={() => { setRun(value => value + 1); setNotice('선택한 시작 단계로 돌아왔어요.'); }}>이 단계 다시 시작</button>
      <button onClick={() => void copy()}>링크 복사</button>
      <span className="qa-status" role="status">{notice || (checkpoint.sample ? '예시 대화·결과로 시작 · 이후 조작은 개발서버에 반영' : '실제 활동 화면 · 개발서버 연결')}</span>
    </header>
    <div className="qa-stage">
      {error ? <div className="qa-shell qa-center" role="alert"><p>{error}</p><button onClick={() => { setError(''); setAttempt(value => value + 1); }}>다시 불러오기</button></div>
        : !context ? <div className="qa-shell qa-center" role="status">활동을 준비하고 있어요…</div>
          : !ready ? <div className="qa-shell qa-center"><p>이 책에서 확인할 수 없는 활동이에요.</p><Link to={`/admin?story=${encodeURIComponent(storyId)}&activity=${group.id}`}>다른 책에서 이 활동 확인하기</Link></div>
            : <QaSessionContext.Provider key={`${storyId}:${group.id}:${checkpoint.id}:${run}`} value={{ activity: group.id, step: checkpoint.id, guest, imageUrl: context.coverImageUrl }}>
              {children}
            </QaSessionContext.Provider>}
    </div>
  </div>;
}
