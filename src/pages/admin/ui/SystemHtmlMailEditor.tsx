import { useEffect, useMemo, useState } from 'react';
import {
  AdminMailApiError, previewSystemMailTemplate, resetSystemMailTemplate, saveSystemMailTemplate, sendSystemMailTest,
  type SystemMailTemplate, type TestTarget,
} from '@/entities/admin-mail';
import {
  SYSTEM_MAIL_MAX_LINE, SYSTEM_MAIL_MAX_MULTILINE, SYSTEM_MAIL_MAX_SUBJECT, defaultDraftOf, draftOf, htmlMailProblem, isDefaultDraft,
  isDirtyDraft, slotChanged, type SystemMailDraft,
} from '../model/system-mail';
import { TestTargetPicker } from './TestTargetPicker';

/**
 * HTML로 나가는 자동 메일(가입 인증번호, 사전신청 인증번호, 사전신청 완료)의 칸별 편집.
 * 칸은 서버가 시안 순서대로 내려 준다. 오른쪽 미리보기는 서버가 견본 값을 채워 만든 HTML을 iframe에 그대로 띄운다.
 * iframe은 sandbox라 메일 안 스크립트·링크 이동이 막힌다.
 */
const message = (cause: unknown, fallback: string) => cause instanceof AdminMailApiError && cause.message ? cause.message : fallback;
const date = (value: string | null) => value ? new Date(value).toLocaleString('ko-KR') : '';
const PREVIEW_DELAY_MS = 400;

export function SystemHtmlMailEditor({ token, teamAddress, item, draft, onDraft, onSaved }: {
  token: string; teamAddress: string | null; item: SystemMailTemplate; draft: SystemMailDraft;
  onDraft: (draft: SystemMailDraft) => void; onSaved: (item: SystemMailTemplate) => void;
}) {
  const slots = useMemo(() => item.slots ?? [], [item.slots]);
  const [target, setTarget] = useState<TestTarget>('ME');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [preview, setPreview] = useState<{ subject: string; html: string } | null>(null);
  const [previewError, setPreviewError] = useState('');
  const problem = useMemo(() => htmlMailProblem(draft.subject, draft.slots, slots, item.tokens), [draft, slots, item.tokens]);
  const dirty = isDirtyDraft(item, draft);
  const atDefault = isDefaultDraft(item, draft);
  const subjectId = `qa-system-mail-subject-${item.key}`;

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      previewSystemMailTemplate(token, item.key, { subject: draft.subject, body: '', slots: draft.slots }, controller.signal)
        .then(result => { setPreview({ subject: result.subject, html: result.html ?? '' }); setPreviewError(''); })
        .catch(cause => { if (!controller.signal.aborted) setPreviewError(message(cause, '미리보기를 만들지 못했어요.')); });
    }, PREVIEW_DELAY_MS);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [token, item.key, draft.subject, draft.slots]);

  const run = async (work: () => Promise<void>, fallback: string) => {
    setError(''); setNotice('');
    setBusy(true);
    try { await work(); } catch (cause) { setError(message(cause, fallback)); } finally { setBusy(false); }
  };
  const input = () => ({ subject: draft.subject, body: '', slots: draft.slots });
  const save = () => {
    if (problem) { setError(problem); return; }
    void run(async () => {
      onSaved(await saveSystemMailTemplate(token, item.key, input()));
      setNotice('저장했어요. 다음에 나가는 메일부터 이 문구로 나가요.');
    }, '저장하지 못했어요.');
  };
  const reset = () => {
    if (!window.confirm('저장한 문구를 지우고 모든 칸을 기본 문구로 되돌릴까요? 바로 적용돼요.')) return;
    void run(async () => {
      onSaved(await resetSystemMailTemplate(token, item.key));
      setNotice('기본 문구로 되돌렸어요.');
    }, '되돌리지 못했어요.');
  };
  const test = () => {
    if (problem) { setError(problem); return; }
    void run(async () => {
      const result = await sendSystemMailTest(token, item.key, { ...input(), target });
      setNotice(`${result.sentTo}로 HTML 시험 메일을 보냈어요. 자리표시는 예시 값으로 바꿔서 보냈어요.${dirty ? ' 저장하지 않은 문구로 보냈어요.' : ''}`);
    }, '시험 메일을 보내지 못했어요.');
  };
  const setSlot = (name: string, value: string) => onDraft({ ...draft, slots: { ...draft.slots, [name]: value } });
  const changedCount = slots.filter(slot => slotChanged(slot, draft)).length;

  return <div className="qa-mail-grid">
    <form className="qa-mail-form" noValidate onSubmit={event => { event.preventDefault(); save(); }}>
      <p className="qa-mail-help">{item.description}</p>
      <div className="qa-system-mail-tokens" aria-label="쓸 수 있는 자리표시">
        <p className="qa-field-label">쓸 수 있는 자리표시 (어느 칸에나 쓸 수 있어요)</p>
        <ul>
          {item.tokens.map(value => <li key={value.name}>
            <code>{`{${value.name}}`}</code> {value.description}{value.required ? <strong> (본문 칸에 꼭 넣기)</strong> : ''}
            <small> 예: {value.sample}</small>
          </li>)}
        </ul>
      </div>
      <label className="qa-field-label" htmlFor={subjectId}>제목</label>
      <input id={subjectId} maxLength={SYSTEM_MAIL_MAX_SUBJECT} value={draft.subject} onChange={event => onDraft({ ...draft, subject: event.target.value })} />
      <fieldset className="qa-system-mail-slots">
        <legend className="qa-field-label">본문 칸 (메일 위에서 아래 순서){changedCount ? ` · 기본과 다른 칸 ${changedCount}개` : ''}</legend>
        {slots.map(slot => {
          const id = `qa-system-mail-slot-${item.key}-${slot.name}`;
          const value = draft.slots[slot.name] ?? '';
          const changed = slotChanged(slot, draft);
          return <div key={slot.name} className="qa-system-mail-slot" data-changed={changed || undefined}>
            <div className="qa-system-mail-slot-head">
              <label htmlFor={id}>{slot.label}</label>
              {changed && <span className="qa-system-mail-slot-badge">기본과 다름</span>}
              {changed && <button type="button" className="qa-system-mail-load" disabled={busy}
                onClick={() => setSlot(slot.name, slot.defaultValue)}>이 칸 되돌리기</button>}
            </div>
            <small className="qa-mail-muted" id={`${id}-help`}>{slot.description}</small>
            {slot.multiline
              ? <textarea id={id} aria-describedby={`${id}-help`} rows={Math.min(6, Math.max(2, value.split('\n').length + 1))}
                maxLength={SYSTEM_MAIL_MAX_MULTILINE} value={value} onChange={event => setSlot(slot.name, event.target.value)} />
              : <input id={id} aria-describedby={`${id}-help`} maxLength={SYSTEM_MAIL_MAX_LINE} value={value}
                onChange={event => setSlot(slot.name, event.target.value.replace(/[\r\n]+/g, ' '))} />}
          </div>;
        })}
      </fieldset>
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
        onClick={() => onDraft(defaultDraftOf(item))}>모든 칸에 기본 문구 불러오기</button>}
    </form>
    <section className="qa-mail-preview" aria-label="받는 사람이 보는 모양">
      <p className="qa-field-label">미리보기 (자리표시는 예시 값)</p>
      <div className="qa-mail-preview-subject">{preview?.subject || '제목을 써 주세요'}</div>
      {previewError && <p role="alert">{previewError}</p>}
      {preview?.html
        ? <iframe className="qa-system-mail-frame" title={`${item.label} HTML 미리보기`} sandbox="" srcDoc={preview.html} />
        : <div className="qa-mail-preview-body"><p>미리보기를 만들고 있어요…</p></div>}
      <small className="qa-mail-muted">HTML을 못 보는 메일 앱에서는 같은 칸 문구로 만든 글자 본문이 나가요.</small>
    </section>
  </div>;
}
