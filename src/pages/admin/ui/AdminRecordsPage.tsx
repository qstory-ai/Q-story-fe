import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AdminRecordsApiError, listRecords, normalizeSessionCode, sessionJourney, sessionTurns,
  type RecordCell, type RecordFilter, type RecordKind, type RecordTable,
} from '@/entities/admin-records';
import { useAuth } from '@/entities/auth';
import { AdminSidebar, useQaAccess } from '@/features/qa-workspace';
import { QA_SERVERS, qaServerForHost } from '@/shared/qa';

/**
 * 관리자 기록 열람. 가입자 연락처, 후기 원문, 체험 회차 대화처럼 사람 한 명 한 명의 기록을 본다.
 * 예전에는 그라파나 대시보드에 있었고 12-20에 여기로 옮겼다. 그라파나에는 건수와 비율 같은 지표만 남았다.
 * 서버가 그라파나와 같은 운영 DB 뷰(grafana.*)를 읽기만 하므로 여기서 바뀌는 데이터는 없다.
 */
type Tab = { kind: RecordKind; label: string; help: string; contacts?: string };
// 칸은 서버(BE AdminRecordsService)가 정한다. 가입·1분 후기 양식이 바뀌면 BE ADR 2026-12-22-기록-열람-가입-후기-칸-맞추기의 목록을 같이 본다.
// 12-22: "출시 알림" 탭을 뺐다. 무료체험 앞 신청서와 같은 표라 무료체험 신청 탭에서 아이 나이·알게 된 경로까지 본다. API는 남아 있다.
const TABS: Tab[] = [
  { kind: 'SIGNUPS', label: '회원가입', help: '회원 가입한 계정. 가입 방식, 보호자가 등록한 아이 출생 연월, 유입 경로까지 보여요. 기본은 마케팅 수신 동의한 사람만 보여요.', contacts: '마케팅 수신 동의 안 한 사람도 보기' },
  { kind: 'SURVEYS', label: '1분 후기', help: '체험 끝에 남긴 1분 후기. 칸은 문항 순서예요. 즐거움·도움은 아이와 함께 한 경우만 있어요.', contacts: '연락 동의 안 한 사람도 보기' },
  { kind: 'TRIAL_SIGNUPS', label: '무료체험 신청', help: '무료체험 시작 전에 받는 신청서. 기본은 소식 받기를 켰거나 회원으로 이어진 사람만 보여요.', contacts: '소식 받기 안 켠 사람도 보기' },
  { kind: 'PARTNERSHIPS', label: '협업 문의', help: '기관·기업 협업 문의.' },
  { kind: 'REVIEWS', label: '한 줄 후기', help: '설문에서 한 줄 후기를 쓴 응답만 모았어요.' },
  { kind: 'RESPONSES', label: '최근 응답', help: '설문, 신청, 문의를 가리지 않고 최근 응답 전체.' },
  { kind: 'SESSIONS', label: '체험 회차', help: '이야기 한 번 진행한 기록. 회차 코드를 누르면 대화와 이동 흐름이 아래에 나와요.' },
];
const DAY_PRESETS = [7, 30, 90, 365];
const message = (cause: unknown, fallback: string) => cause instanceof AdminRecordsApiError && cause.message ? cause.message : fallback;
const cellText = (value: RecordCell) => value === null || value === '' ? '—' : String(value);

function RecordGrid({ table, caption, onCode }: { table: RecordTable; caption: string; onCode?: (code: string) => void }) {
  if (!table.rows.length) return <p>기간 안에 기록이 없어요.</p>;
  const codeColumn = onCode ? table.columns.indexOf('회차 코드') : -1;
  return <>
    <p className="qa-mail-help">{table.rows.length}줄{table.truncated && ' (500줄까지만 보여요. 기간을 줄여 보세요)'}</p>
    <div className="qa-table-wrap"><table className="qa-accounts-table qa-records-table">
      <caption className="qa-sr-only">{caption}</caption>
      <thead><tr>{table.columns.map(column => <th scope="col" key={column}>{column}</th>)}</tr></thead>
      <tbody>{table.rows.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, index) => <td key={index}>
        {index === codeColumn && typeof cell === 'string' && onCode
          ? <button type="button" className="qa-records-code" onClick={() => onCode(cell)}>{cell}</button>
          : cellText(cell)}
      </td>)}</tr>)}</tbody>
    </table></div>
  </>;
}

function SessionDetail({ token, code }: { token: string; code: string }) {
  // 결과에 어느 회차 것인지 같이 적어 두고, 지금 코드와 다르면 아직 불러오는 중으로 본다.
  const [result, setResult] = useState<{ code: string; turns?: RecordTable; journey?: RecordTable; error?: string } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    Promise.all([sessionTurns(token, code, controller.signal), sessionJourney(token, code, controller.signal)])
      .then(([turns, journey]) => setResult({ code, turns, journey }))
      .catch(cause => { if (!controller.signal.aborted) setResult({ code, error: message(cause, '회차 기록을 불러오지 못했어요.') }); });
    return () => controller.abort();
  }, [token, code]);
  const current = result?.code === code ? result : null;
  const turns = current?.turns ?? null;
  const journey = current?.journey ?? null;
  const error = current?.error ?? '';
  return <section className="qa-records-detail" aria-label={`회차 ${code}`}>
    <h2>회차 {code}</h2>
    {error && <p role="alert">{error}</p>}
    {!error && !turns && <p role="status">회차 기록을 불러오고 있어요…</p>}
    {turns && <><h3>대화</h3><RecordGrid table={turns} caption={`회차 ${code} 대화`} /></>}
    {journey && <><h3>같은 계정의 이동 흐름</h3><p className="qa-mail-help">로그인한 회차만 나와요. 체험 계정은 비어 있을 수 있어요.</p><RecordGrid table={journey} caption={`회차 ${code} 이동 흐름`} /></>}
  </section>;
}

function RecordsWorkspace({ token }: { token: string }) {
  const [tab, setTab] = useState<Tab>(TABS[0]);
  const [filter, setFilter] = useState<RecordFilter>({ days: 30, allContacts: false, includeTest: false });
  const [daysInput, setDaysInput] = useState('30');
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<{ key: string; table?: RecordTable; error?: string } | null>(null);
  const [codeInput, setCodeInput] = useState('');
  const [code, setCode] = useState<string | null>(null);
  const [codeError, setCodeError] = useState('');

  // 요청 조건을 결과에 같이 적어 두고, 지금 조건과 다르면 아직 불러오는 중으로 본다(이전 탭 표가 잠깐 보이지 않게).
  const requestKey = `${tab.kind}|${filter.days}|${filter.allContacts}|${filter.includeTest}|${version}`;
  useEffect(() => {
    const controller = new AbortController();
    listRecords(token, tab.kind, filter, controller.signal).then(table => setResult({ key: requestKey, table }))
      .catch(cause => { if (!controller.signal.aborted) setResult({ key: requestKey, error: message(cause, '기록을 불러오지 못했어요.') }); });
    return () => controller.abort();
  }, [token, tab, filter, requestKey]);
  const current = result?.key === requestKey ? result : null;
  const table = current?.table ?? null;
  const error = current?.error ?? '';

  const switchTab = (next: Tab) => {
    if (next === tab) return;
    setTab(next); setCode(null); setCodeError('');
    setFilter(value => ({ ...value, allContacts: false }));
  };
  const applyDays = (value: number) => { setDaysInput(String(value)); setFilter(current => ({ ...current, days: value })); };
  const submitDays = () => {
    const value = Number(daysInput);
    if (Number.isInteger(value) && value >= 1 && value <= 365) applyDays(value);
    else setDaysInput(String(filter.days));
  };
  const openCode = (value: string) => {
    const normalized = normalizeSessionCode(value);
    if (!normalized) { setCodeError('회차 코드는 숫자와 A~F로 된 6자리예요.'); return; }
    setCodeError(''); setCodeInput(normalized); setCode(normalized);
  };

  return <>
    <div className="qa-mail-tabs qa-records-tabs" role="group" aria-label="기록 종류">
      {TABS.map(item => <button key={item.kind} aria-pressed={tab === item} onClick={() => switchTab(item)}>{item.label}</button>)}
    </div>
    <p className="qa-mail-help">{tab.help}</p>
    <form className="qa-records-filter" onSubmit={event => { event.preventDefault(); submitDays(); }}>
      <label className="qa-field-label" htmlFor="qa-records-days">최근 며칠 (1~365일)</label>
      <div className="qa-subs-days">
        <input id="qa-records-days" type="number" min={1} max={365} value={daysInput} onChange={event => setDaysInput(event.target.value)} onBlur={submitDays} />
        {DAY_PRESETS.map(value => <button type="button" key={value} aria-pressed={filter.days === value} onClick={() => applyDays(value)}>{value}일</button>)}
        <button type="button" onClick={() => setVersion(value => value + 1)}>새로고침</button>
      </div>
      {tab.contacts && <label className="qa-records-check"><input type="checkbox" checked={filter.allContacts} onChange={event => setFilter(value => ({ ...value, allContacts: event.target.checked }))} />{tab.contacts}</label>}
      {tab.kind !== 'SESSIONS' && <label className="qa-records-check"><input type="checkbox" checked={filter.includeTest} onChange={event => setFilter(value => ({ ...value, includeTest: event.target.checked }))} />테스트로 보이는 응답도 보기</label>}
    </form>
    {tab.kind === 'SESSIONS' && <form className="qa-subs-search" role="search" onSubmit={event => { event.preventDefault(); openCode(codeInput); }}>
      <label className="qa-sr-only" htmlFor="qa-records-code">회차 코드</label>
      <input id="qa-records-code" maxLength={6} value={codeInput} placeholder="회차 코드 6자리 (예: 3FA9C2)" onChange={event => setCodeInput(event.target.value)} />
      <button type="submit">회차 열기</button>
    </form>}
    {codeError && <p role="alert">{codeError}</p>}
    {tab.kind === 'SESSIONS' && code && <SessionDetail token={token} code={code} />}
    {error && <p role="alert">{error}</p>}
    {!table && !error && <p role="status">기록을 불러오고 있어요…</p>}
    {table && <RecordGrid table={table} caption={`${tab.label} 목록`} onCode={tab.kind === 'SESSIONS' ? openCode : undefined} />}
  </>;
}

export function AdminRecordsPage() {
  const { state } = useAuth();
  const { canManageAccounts } = useQaAccess();
  const server = QA_SERVERS[qaServerForHost(window.location.hostname)];
  return <main className="qa-shell qa-dashboard"><AdminSidebar /><section className="qa-content">
    <span className="qa-environment">{server.label}</span><h1>기록 열람</h1>
    {server === QA_SERVERS.prod
      ? <p className="qa-mail-warning">운영서버예요. 실제 회원의 연락처와 응답이 나와요. 화면 공유나 캡처할 때 조심해 주세요.</p>
      : <p className="qa-mail-help">개발서버예요. 개발서버에 쌓인 기록만 나와요.</p>}
    {canManageAccounts && state.status === 'authenticated' ? <RecordsWorkspace key={state.token} token={state.token} />
      : <><p>승인 관리자만 이용할 수 있어요.</p><Link to="/qa">화면 QA로 돌아가기</Link></>}
  </section></main>;
}
