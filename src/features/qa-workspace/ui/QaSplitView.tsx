import { useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, ExternalLink, Maximize2 } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { QA_SCENARIOS, QA_SERVERS, qaSelection, qaServerForHost, qaSplitFrameUrl, qaSplitPath, qaSplitTarget, type QaServer } from '@/shared/qa';
import { useQaBridge } from '../model/use-qa-bridge';
import { QaServerDiff } from './QaServerDiff';
import './qa-workspace.css';

const SERVERS: QaServer[] = ['dev', 'prod'];

/**
 * 같은 단계를 개발서버(admin)와 운영서버(qa) QA 화면으로 나란히 띄운다(/qa/split).
 * 두 iframe은 각 주소의 로그인과 저장소를 쓴다. admin과 qa는 같은 사이트라 qa에 한 번 로그인하면 이 iframe에도 남는다.
 */
export function QaSplitView() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const target = qaSplitTarget(params);
  const [wide, setWide] = useState<QaServer | null>(null);
  // 지금 주소가 아닌 쪽 로그인 상태를 다리로 확인해, 그쪽 화면이 로그인 창일 때 안내한다.
  const here = qaServerForHost(window.location.hostname);
  const other: QaServer = here === 'prod' ? 'dev' : 'prod';
  const bridge = useQaBridge(other);

  if (!target) return <main className="qa-shell qa-center"><h1>없는 QA 단계예요</h1><Link to="/qa">QA 목록으로</Link></main>;
  const { group, checkpoint } = qaSelection(target.activity, target.step)!;
  const points = group.checkpoints;
  const index = points.findIndex(item => item.id === checkpoint.id);
  const move = (step: string) => navigate(qaSplitPath({ ...target, step, scenario: 'normal' }));
  const back = `/qa?story=${encodeURIComponent(target.storyId)}&activity=${target.activity}`;

  return <div className="qa-runner qa-shell qa-split">
    <header className="qa-toolbar qa-split-toolbar">
      <div className="qa-run-heading">
        <Link className="qa-back" to={back}><ArrowLeft size={16} aria-hidden="true" />QA 목록</Link>
        <div className="qa-run-context"><small>{target.storyId} · {group.label}{target.scenario === 'normal' ? '' : ` · ${QA_SCENARIOS[target.scenario]}`}</small><strong>나란히 보기: {checkpoint.label}</strong></div>
        <div className="qa-step-navigation"><button className="qa-icon-button" title="이전 단계" aria-label="이전 단계" disabled={index <= 0} onClick={() => move(points[index - 1].id)}><ChevronLeft size={18} aria-hidden="true" /></button><span>{index + 1} / {points.length}</span><button className="qa-icon-button" title="다음 단계" aria-label="다음 단계" disabled={index >= points.length - 1} onClick={() => move(points[index + 1].id)}><ChevronRight size={18} aria-hidden="true" /></button></div>
        <button className="qa-split-wide-toggle" aria-pressed={wide !== null} onClick={() => setWide(value => value ? null : 'dev')}><Maximize2 size={15} aria-hidden="true" />한쪽만 크게</button>
      </div>
      <QaServerDiff open />
      {bridge.status === 'auth-required' ? <p className="qa-split-hint" role="note"><strong>{QA_SERVERS[other].label} 로그인이 필요해요.</strong> {QA_SERVERS[other].label} 화면에서 한 번 로그인하면 같은 기기에서는 계속 유지돼요.</p>
        : bridge.status === 'unavailable' && <p className="qa-split-hint" role="note">{QA_SERVERS[other].label} 화면이 로그인 창이면 거기서 한 번 로그인하세요. 같은 기기에서는 계속 유지돼요.</p>}
    </header>
    <div className={`qa-split-panes${wide ? ` qa-split-wide-${wide}` : ''}`}>
      {SERVERS.map(server => <section key={server} className={`qa-split-pane qa-split-${server}`} aria-label={QA_SERVERS[server].label}>
        <div className="qa-split-label">
          <strong>{QA_SERVERS[server].label}</strong><small>{QA_SERVERS[server].host}</small>
          {wide && wide !== server && <button onClick={() => setWide(server)}>이쪽 크게</button>}
          <a href={qaSplitFrameUrl(server, target)} target="_blank" rel="noreferrer" title="새 탭에서 열기" aria-label={`${QA_SERVERS[server].label} 새 탭에서 열기`}><ExternalLink size={14} aria-hidden="true" /></a>
        </div>
        <iframe key={qaSplitFrameUrl(server, target)} src={qaSplitFrameUrl(server, target)} title={`${QA_SERVERS[server].label} ${checkpoint.label} 화면`} allow="microphone; autoplay; clipboard-write" />
      </section>)}
    </div>
    {bridge.frame}
  </div>;
}
