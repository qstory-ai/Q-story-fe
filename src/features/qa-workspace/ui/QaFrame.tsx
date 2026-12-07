import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Copy, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { getActivityContext, type ActivityContext } from '@/entities/story-activity';
import { QA_ACTIVITIES, QA_SCENARIOS, QaRuntimeContext, QaSessionContext, qaActivityEnabled, qaCheckpointEnabled, qaPath, qaScenario, qaScenarioStep, qaScreenPath, qaSelection, type QaActivity, type QaMessage, type QaScenario, type QaScreen } from '@/shared/qa';
import { QaRunTools } from './QaRunTools';
import { qaReturnPath } from '../model/navigation';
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
  const [settingsOpen, setSettingsOpen] = useState(false);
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
  return <QaRun key={`${storyId}:${group.id}:${checkpoint.id}:${scenario}:${run}`} storyId={storyId} activity={group.id} step={checkpoint.id} scenario={scenario} context={context} restart={() => setRun(value => value + 1)} settingsOpen={settingsOpen} onSettingsToggle={() => setSettingsOpen(value => !value)}>
    <QaSessionContext.Provider value={{ activity: group.id, step: checkpoint.id, guest, imageUrl: context.coverImageUrl }}>{children}</QaSessionContext.Provider>
  </QaRun>;
}

function QaRun({ storyId, activity, step, scenario, context, restart, children, settingsOpen, onSettingsToggle }: {
  storyId: string; activity: QaActivity; step: string; scenario: QaScenario; context: ActivityContext; restart: () => void; children: ReactNode; settingsOpen: boolean; onSettingsToggle: () => void;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const returnTo = qaReturnPath(location.state, storyId, activity);
  const move = (path: string) => navigate(path, { state: { qaReturnTo: returnTo } });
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
  const points = selection.group.checkpoints.filter(item => qaCheckpointEnabled(item, context.activities));
  const currentIndex = points.findIndex(item => item.id === current.step);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 4000);
    return () => clearTimeout(timer);
  }, [notice]);
  const copy = async () => {
    try { await navigator.clipboard.writeText(new URL(qaScreenPath(screen), window.location.origin).href); setNotice('현재 단계 링크를 복사했어요.'); }
    catch { setNotice('복사하지 못했어요. 다시 시도해 주세요.'); }
  };
  const changeScenario = (next: QaScenario) => {
    const nextStep = next === 'normal' ? step : qaScenarioStep(activity, current.step);
    if (nextStep) move(qaScreenPath({ ...screen, step: nextStep, scenario: next }));
  };
  return <QaRuntimeContext.Provider value={runtime}><div className="qa-runner">
    <header className="qa-toolbar">
      <div className="qa-run-heading">
        <Link className="qa-back" to={returnTo}><ArrowLeft size={16} aria-hidden="true" />{returnTo.startsWith('/admin/issues') ? '제보로 돌아가기' : 'QA 목록'}</Link>
        <div className="qa-run-context"><small>{context.title} · {selection.group.label}</small><strong>현재 화면: {currentLabel}</strong></div>
        <span className="qa-environment">{scenario === 'normal' ? '개발서버' : QA_SCENARIOS[scenario]}</span>
        <div className="qa-step-navigation"><button className="qa-icon-button" title="이전 단계 열기" aria-label="이전 단계 열기" disabled={currentIndex <= 0} onClick={() => move(qaPath(storyId, activity, points[currentIndex - 1].id))}><ChevronLeft size={18} aria-hidden="true" /></button><span>{currentIndex + 1} / {points.length}</span><button className="qa-icon-button" title="다음 단계 열기" aria-label="다음 단계 열기" disabled={currentIndex < 0 || currentIndex >= points.length - 1} onClick={() => move(qaPath(storyId, activity, points[currentIndex + 1].id))}><ChevronRight size={18} aria-hidden="true" /></button></div>
        <button className="qa-settings-toggle" aria-expanded={settingsOpen} aria-controls="qa-run-settings" onClick={onSettingsToggle}><SlidersHorizontal size={16} aria-hidden="true" />이동·오류 설정</button>
      </div>
      <div className="qa-run-settings" id="qa-run-settings" hidden={!settingsOpen}>
        <label>활동<select aria-label="QA 활동 이동" value={activity} onChange={event => move(qaPath(storyId, event.target.value as QaActivity))}>
          {QA_ACTIVITIES.filter(item => qaActivityEnabled(item.id, context.activities)).map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select></label>
        <label>시작 단계<select aria-label="QA 시작 단계" value={step} onChange={event => move(qaPath(storyId, activity, event.target.value))}>
          {points.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select></label>
        {qaScenarioStep(activity, step) !== null && <label>오류 상황<select aria-label="오류 상황" value={scenario} onChange={event => changeScenario(event.target.value as QaScenario)}>
          {Object.entries(QA_SCENARIOS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>}
        <button onClick={restart} title={`${selection.checkpoint.label}에서 다시 시작`}><RotateCcw size={15} aria-hidden="true" />시작 단계 다시 열기</button>
        <p>단계를 옮기거나 다시 열면 예시 상태에서 시작해요. 이번 실행의 대화와 작성 중 제보는 비워집니다.{scenario !== 'normal' && ' 오류 재현 후 재시도는 실제 개발서버로 연결돼요.'}</p>
      </div>
      <div className="qa-run-action-row">
      <QaRunTools screen={screen} messages={messages} />
      <button className="qa-copy-current" onClick={() => void copy()}><Copy size={15} aria-hidden="true" />링크 복사</button>
      </div>
      <span className={notice ? 'qa-toast' : 'qa-sr-only'} role="status">{notice}</span>
    </header>
    <div className="qa-stage">{children}</div>
  </div></QaRuntimeContext.Provider>;
}
