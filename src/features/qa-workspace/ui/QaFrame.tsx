import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { getActivityContext, type ActivityContext } from '@/entities/story-activity';
import { QA_ACTIVITIES, QA_SCENARIOS, QaRuntimeContext, QaSessionContext, qaActivityEnabled, qaCheckpointEnabled, qaPath, qaScenario, qaScenarioStep, qaScreenPath, qaSelection, type QaActivity, type QaMessage, type QaScenario, type QaScreen } from '@/shared/qa';
import { QaRunTools } from './QaRunTools';
import './qa-workspace.css';

export function QaFrame({ children }: { children: ReactNode }) {
  const { storyId, activity } = useParams();
  const [params] = useSearchParams();
  const selection = qaSelection(activity, params.get('step'));
  const scenario = qaScenario(params.get('scenario'));
  const validSelection = Boolean(selection);
  const [context, setContext] = useState<ActivityContext | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [run, setRun] = useState(0);
  useEffect(() => {
    if (!storyId || !validSelection) return;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20_000);
    let active = true;
    getActivityContext(storyId, controller.signal).then(value => { if (active) setContext(value); })
      .catch(() => { if (active) setError('활동 정보를 불러오지 못했어요.'); })
      .finally(() => clearTimeout(timer));
    return () => { active = false; controller.abort(); clearTimeout(timer); };
  }, [storyId, activity, attempt, validSelection]);
  if (!selection || !storyId || !scenario) return <main className="qa-shell qa-center"><h1>없는 QA 단계예요</h1><Link to="/admin">QA 목록으로</Link></main>;
  const { group, checkpoint } = selection;
  const available = context && qaActivityEnabled(group.id, context.activities) && qaCheckpointEnabled(checkpoint, context.activities);
  const guest = context?.characters.find(person => !person.id.endsWith('-GUIDE') && person.id !== context.narratorId) ?? null;
  const scenarioValid = scenario === 'normal' || qaScenarioStep(group.id, checkpoint.id) === checkpoint.id || (group.id === 'before' && checkpoint.id === 'prompt');
  if (error) return <main className="qa-shell qa-center" role="alert"><p>{error}</p><button onClick={() => { setError(''); setAttempt(value => value + 1); }}>다시 불러오기</button><Link to="/admin">QA 목록</Link></main>;
  if (!context) return <main className="qa-shell qa-center" role="status">활동을 준비하고 있어요…</main>;
  if (!available || !scenarioValid || (group.id === 'reporter' && !guest)) return <main className="qa-shell qa-center"><p>이 책에서 확인할 수 없는 활동 또는 오류 상황이에요.</p><Link to={`/admin?story=${encodeURIComponent(storyId)}&activity=${group.id}`}>다른 책에서 이 활동 확인하기</Link></main>;
  return <QaRun key={`${storyId}:${group.id}:${checkpoint.id}:${scenario}:${run}`} storyId={storyId} activity={group.id} step={checkpoint.id} scenario={scenario} context={context} restart={() => setRun(value => value + 1)}>
    <QaSessionContext.Provider value={{ activity: group.id, step: checkpoint.id, guest, imageUrl: context.coverImageUrl }}>{children}</QaSessionContext.Provider>
  </QaRun>;
}

function QaRun({ storyId, activity, step, scenario, context, restart, children }: {
  storyId: string; activity: QaActivity; step: string; scenario: QaScenario; context: ActivityContext; restart: () => void; children: ReactNode;
}) {
  const navigate = useNavigate();
  const selection = qaSelection(activity, step)!;
  const [current, setCurrent] = useState({ step, runtimeStage: step });
  const [messages, setMessages] = useState<QaMessage[]>([]);
  const [notice, setNotice] = useState('');
  const reportStep = useCallback((nextStep: string, runtimeStage: string) => {
    setCurrent(previous => previous.step === nextStep && previous.runtimeStage === runtimeStage ? previous : { step: nextStep, runtimeStage });
  }, []);
  const append = useCallback((message: Omit<QaMessage, 'id' | 'at' | 'sample'> & { sample?: boolean }) => {
    if (!message.text.trim()) return;
    setMessages(previous => [...previous, { ...message, text: message.text.slice(0, 4000), sample: message.sample ?? false, id: crypto.randomUUID(), at: new Date().toISOString() }].slice(-100));
  }, []);
  const runtime = useMemo(() => ({ scenario, reportStep, append }), [scenario, reportStep, append]);
  const screen: QaScreen = { storyId, storyTitle: context.title, activity, step: scenario === 'normal' ? current.step : step, scenario, runtimeStage: current.runtimeStage };
  const currentLabel = qaSelection(activity, current.step)?.checkpoint.label ?? selection.checkpoint.label;
  const copy = async () => {
    try { await navigator.clipboard.writeText(new URL(qaScreenPath(screen), window.location.origin).href); setNotice('현재 단계 링크를 복사했어요.'); }
    catch { setNotice('복사하지 못했어요. 다시 시도해 주세요.'); }
  };
  const changeScenario = (next: QaScenario) => {
    const nextStep = next === 'normal' ? step : qaScenarioStep(activity, current.step);
    if (nextStep) navigate(qaScreenPath({ ...screen, step: nextStep, scenario: next }));
  };
  return <QaRuntimeContext.Provider value={runtime}><div className="qa-runner">
    <header className="qa-toolbar">
      <Link className="qa-back" to={`/admin?story=${encodeURIComponent(storyId)}&activity=${activity}`}>QA 목록</Link><span className="qa-environment">개발</span>
      <strong>{context.title} · {selection.group.label}</strong>
      <label>활동<select aria-label="QA 활동 이동" value={activity} onChange={event => navigate(qaPath(storyId, event.target.value as QaActivity))}>
        {QA_ACTIVITIES.filter(item => qaActivityEnabled(item.id, context.activities)).map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select></label>
      <label>시작 단계<select aria-label="QA 시작 단계" value={step} onChange={event => navigate(qaPath(storyId, activity, event.target.value))}>
        {selection.group.checkpoints.filter(item => qaCheckpointEnabled(item, context.activities)).map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select></label>
      <button onClick={restart}>이 단계 다시 시작</button><button onClick={() => void copy()}>링크 복사</button>
      {activity !== 'after' && <label>오류 상황<select aria-label="오류 상황" value={scenario} onChange={event => changeScenario(event.target.value as QaScenario)}>
        {Object.entries(QA_SCENARIOS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>}
      <span className="qa-status" role="status">{notice || `현재 화면: ${currentLabel} · ${scenario === 'normal' ? '중간 단계는 예시 상태로 시작 · 이후 조작은 개발서버에 반영' : '오류 상황 재현 · 재시도 버튼은 실제 개발서버로 연결'}`}</span>
      <QaRunTools screen={screen} messages={messages} />
    </header>
    <div className="qa-stage">{children}</div>
  </div></QaRuntimeContext.Provider>;
}
