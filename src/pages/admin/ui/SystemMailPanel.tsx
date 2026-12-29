import { useEffect, useMemo, useState } from 'react';
import {
  AdminMailApiError, listSystemMailTemplates, resetSystemMailTemplate, saveSystemMailTemplate, sendSystemMailTest,
  type SystemMailTemplate, type TestTarget,
} from '@/entities/admin-mail';
import {
  PURCHASE_GUIDE_KEY, SYSTEM_MAIL_MAX_BODY, SYSTEM_MAIL_MAX_SUBJECT, defaultDraftOf, draftOf, fillSystemMail, isDefaultDraft, isDirtyDraft,
  isHtmlMail, systemMailProblem, type SystemMailDraft,
} from '../model/system-mail';
import { PurchaseGuideSendPanel } from './PurchaseGuideSendPanel';
import { SystemHtmlMailEditor } from './SystemHtmlMailEditor';
import { TestTargetPicker } from './TestTargetPicker';

/**
 * 자동 메일 문구. 저장하면 다음에 나가는 메일부터 바로 바뀐다.
 * 가입 인증번호, 사전신청 인증번호, 사전신청 완료 메일은 디자인된 HTML로 나가서 칸별로 고친다(SystemHtmlMailEditor).
 * 비밀번호 재설정, 기사 도착 같은 나머지는 글자 메일이라 제목과 본문을 고친다.
 * 1월 4일 할인 구매 안내는 자동으로 안 나가서 편집 칸 아래에 한 번에 보내기 칸(PurchaseGuideSendPanel)이 붙는다.
 */
const message = (cause: unknown, fallback: string) => cause instanceof AdminMailApiError && cause.message ? cause.message : fallback;
const date = (value: string | null) => value ? new Date(value).toLocaleString('ko-KR') : '';

export function SystemMailPanel({ token, teamAddress }: { token: string; teamAddress: string | null }) {
  const [items, setItems] = useState<SystemMailTemplate[] | null>(null);
  const [selected, setSelected] = useState('');
  const [drafts, setDrafts] = useState<Record<string, SystemMailDraft>>({});
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    listSystemMailTemplates(token, controller.signal).then(list => {
      setItems(list);
      setSelected(current => current || list[0]?.key || '');
      setDrafts(Object.fromEntries(list.map(item => [item.key, draftOf(item)])));
    }).catch(cause => { if (!controller.signal.aborted) setError(message(cause, '자동 메일 문구를 불러오지 못했어요.')); });
    return () => controller.abort();
  }, [token]);

  if (!items) return error ? <p role="alert">{error}</p> : <p role="status">불러오고 있어요…</p>;
  const item = items.find(value => value.key === selected);
  const draft = item && drafts[item.key];
  const replaced = (next: SystemMailTemplate) => {
    setItems(current => current?.map(value => value.key === next.key ? next : value) ?? current);
    setDrafts(current => ({ ...current, [next.key]: draftOf(next) }));
  };

  return <>
    <p className="qa-mail-help">서버가 상황에 맞춰 혼자 보내는 메일이에요. 디자인된 메일은 칸별로 문구를 고치고, 글자로만 나가는 메일은 제목과 본문을 고쳐요.</p>
    <div className="qa-mail-tabs" role="group" aria-label="자동 메일 종류">
      {items.map(value => <button key={value.key} aria-pressed={value.key === selected} onClick={() => setSelected(value.key)}>
        {value.label}{drafts[value.key] && isDirtyDraft(value, drafts[value.key]) ? ' •' : ''}
      </button>)}
    </div>
    {item && draft && isHtmlMail(item) && <SystemHtmlMailEditor key={item.key} token={token} teamAddress={teamAddress} item={item} draft={draft}
      onDraft={next => setDrafts(current => ({ ...current, [item.key]: next }))} onSaved={replaced} />}
    {item && draft && !isHtmlMail(item) && <SystemMailEditor key={item.key} token={token} teamAddress={teamAddress} item={item} draft={draft}
      onDraft={next => setDrafts(current => ({ ...current, [item.key]: next }))} onSaved={replaced} />}
    {item && draft && item.key === PURCHASE_GUIDE_KEY && <PurchaseGuideSendPanel key={item.key} token={token} dirty={isDirtyDraft(item, draft)} />}
  </>;
}

function SystemMailEditor({ token, teamAddress, item, draft, onDraft, onSaved }: {
  token: string; teamAddress: string | null; item: SystemMailTemplate; draft: SystemMailDraft;
  onDraft: (draft: SystemMailDraft) => void; onSaved: (item: SystemMailTemplate) => void;
}) {
  const [target, setTarget] = useState<TestTarget>('ME');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const problem = useMemo(() => systemMailProblem(draft.subject, draft.body, item.tokens), [draft, item.tokens]);
  const preview = useMemo(() => fillSystemMail(draft.subject, draft.body, item.tokens), [draft, item.tokens]);
  const dirty = isDirtyDraft(item, draft);
  const atDefault = isDefaultDraft(item, draft);
  const subjectId = `qa-system-mail-subject-${item.key}`;
  const bodyId = `qa-system-mail-body-${item.key}`;

  const run = async (work: () => Promise<void>, fallback: string) => {
    setError(''); setNotice('');
    setBusy(true);
    try { await work(); } catch (cause) { setError(message(cause, fallback)); } finally { setBusy(false); }
  };
  const save = () => {
    if (problem) { setError(problem); return; }
    void run(async () => {
      onSaved(await saveSystemMailTemplate(token, item.key, { subject: draft.subject, body: draft.body }));
      setNotice('저장했어요. 다음에 나가는 메일부터 이 문구로 나가요.');
    }, '저장하지 못했어요.');
  };
  const reset = () => {
    if (!window.confirm('저장한 문구를 지우고 기본 문구로 되돌릴까요? 바로 적용돼요.')) return;
    void run(async () => {
      onSaved(await resetSystemMailTemplate(token, item.key));
      setNotice('기본 문구로 되돌렸어요.');
    }, '되돌리지 못했어요.');
  };
  const test = () => {
    if (problem) { setError(problem); return; }
    void run(async () => {
      const result = await sendSystemMailTest(token, item.key, { subject: draft.subject, body: draft.body, target });
      setNotice(`${result.sentTo}로 시험 메일을 보냈어요. 자리표시는 예시 값으로 바꿔서 보냈어요.${dirty ? ' 저장하지 않은 문구로 보냈어요.' : ''}`);
    }, '시험 메일을 보내지 못했어요.');
  };

  return <div className="qa-mail-grid">
    <form className="qa-mail-form" noValidate onSubmit={event => { event.preventDefault(); save(); }}>
      <p className="qa-mail-help">{item.description}</p>
      <div className="qa-system-mail-tokens" aria-label="쓸 수 있는 자리표시">
        <p className="qa-field-label">쓸 수 있는 자리표시</p>
        <ul>
          {item.tokens.map(value => <li key={value.name}>
            <code>{`{${value.name}}`}</code> {value.description}{value.required ? <strong> (꼭 넣기)</strong> : ''}
            <small> 예: {value.sample}</small>
          </li>)}
        </ul>
      </div>
      <label className="qa-field-label" htmlFor={subjectId}>제목</label>
      <input id={subjectId} maxLength={SYSTEM_MAIL_MAX_SUBJECT} value={draft.subject} onChange={event => onDraft({ ...draft, subject: event.target.value })} />
      <label className="qa-field-label" htmlFor={bodyId}>본문</label>
      <textarea id={bodyId} rows={Math.min(18, Math.max(8, draft.body.split('\n').length + 2))} maxLength={SYSTEM_MAIL_MAX_BODY} value={draft.body}
        aria-invalid={problem ? true : undefined} onChange={event => onDraft({ ...draft, body: event.target.value })} />
      {problem && <p className="qa-mail-muted" role="note">{problem}</p>}
      {error && <p role="alert">{error}</p>}
      <p role="status">{notice}</p>
      <TestTargetPicker name={`system-mail-target-${item.key}`} target={target} teamAddress={teamAddress} onChange={setTarget} />
      <div className="qa-mail-actions">
        <button type="button" disabled={busy} onClick={test}>시험 메일 보내기</button>
      </div>
      <div className="qa-mail-actions">
        <button type="button" disabled={busy || !dirty} onClick={() => { onDraft(draftOf(item)); setError(''); setNotice(''); }}>고친 것 취소</button>
        <button type="button" disabled={busy || !item.customized} onClick={reset}>기본 문구로 되돌리기</button>
        <button type="submit" className="qa-primary" disabled={busy || !dirty || Boolean(problem)}>저장</button>
      </div>
      <small className="qa-mail-muted">{dirty ? '저장하지 않은 수정이 있어요.'
        : item.customized ? `저장한 문구로 나가요. 마지막 저장 ${date(item.updatedAt)}` : '기본 문구로 나가고 있어요.'}</small>
      {!atDefault && <button type="button" className="qa-system-mail-load" disabled={busy}
        onClick={() => onDraft(defaultDraftOf(item))}>기본 문구를 칸에 불러오기</button>}
    </form>
    <section className="qa-mail-preview" aria-label="받는 사람이 보는 모양">
      <p className="qa-field-label">미리보기 (자리표시는 예시 값)</p>
      <div className="qa-mail-preview-subject">{preview.subject || '제목을 써 주세요'}</div>
      <div className="qa-mail-preview-body"><p>{preview.body || '본문을 써 주세요'}</p></div>
    </section>
  </div>;
}
