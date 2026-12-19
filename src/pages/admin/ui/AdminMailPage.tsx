import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AdminMailApiError, deleteMailTemplate, fetchMailAudience, fetchWelcomeTemplate, listMailCampaigns, listMailTemplates, previewWelcomeMail,
  saveMailTemplate, saveWelcomeTemplate, sendTestMail, sendWelcomeTestMail, startMailCampaign,
  type MailAudience, type MailAudienceCounts, type MailCampaign, type MailSavedTemplate, type TestTarget, type WelcomeContent,
  type WelcomePreview, type WelcomeTemplate, type WelcomeVariant,
} from '@/entities/admin-mail';
import { useAuth } from '@/entities/auth';
import { AdminSidebar, useQaAccess } from '@/features/qa-workspace';
import { QA_SERVERS, qaServerForHost } from '@/shared/qa';
import {
  WELCOME_MAX_BODY, WELCOME_MAX_LINE, WELCOME_SECTIONS, WELCOME_VARIANTS, sameWelcome, welcomeFieldProblem, welcomeProblems,
  welcomeVariantLabel,
  type WelcomeField as WelcomeFieldDef, type WelcomeTextKey,
} from '../model/welcome-mail-fields';
import { MAIL_TEMPLATE_LIMIT, MAIL_TEMPLATE_MAX_NAME, emptyLetter, templateNameProblem, templateNamed, wouldDiscard, type MailLetter } from '../model/mail-library';
import { AppNoticePanel } from './AppNoticePanel';

/**
 * 관리자 회원 메일. 가입 안내 메일 문구를 저장해 두면 보호자가 가입할 때마다 자동으로 나가고, 홍보·안내 메일은 여기서 써서 한 번에 보낸다.
 * 홍보 메일 미리보기는 서버(AdminMailRenderer) 모양을 화면에서 흉내 내고, 가입 안내 메일은 서버 렌더러가 만든 HTML을 그대로 보여 준다. 마케팅 메일은 (광고)와 수신 거부 안내가 서버에서 붙는다.
 */
const NAME_TOKEN = '{이름}';
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
const MARKETING_FOOTER = '이 메일은 큐스토리 새 동화·이벤트 소식 받기(광고성 정보 수신)에 동의하신 분께 보내드렸어요.\n더 받고 싶지 않으시면 큐스토리 마이페이지 > 알림 설정에서 마케팅 알림을 꺼 주세요.';
const SERVICE_FOOTER = '이 메일은 큐스토리 회원께 보내드리는 서비스 안내 메일이에요.';
const SENDER_LINE = '큐스토리 | qstoryai@gmail.com';
const audienceLabels: Record<MailAudience, string> = { MARKETING: '마케팅 수신 동의 회원', ALL: '전체 회원' };
const date = (value: string | null) => value ? new Date(value).toLocaleString('ko-KR') : '—';
const message = (cause: unknown, fallback: string) => cause instanceof AdminMailApiError && cause.message ? cause.message : fallback;

function imageProblem(file: File) {
  if (!IMAGE_TYPES.includes(file.type)) return 'PNG, JPG, GIF, WEBP 이미지만 올릴 수 있어요.';
  if (file.size > MAX_IMAGE_BYTES) return '이미지는 2MB까지 올릴 수 있어요.';
  return '';
}

function useObjectUrl(file: File | null) {
  const url = useMemo(() => file ? URL.createObjectURL(file) : null, [file]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  return url;
}

function MailPreview({ audience, subject, body, imageUrl, name }: { audience: MailAudience; subject: string; body: string; imageUrl: string | null; name: string }) {
  const who = name.trim() || '회원';
  let title = subject.trim().replaceAll(NAME_TOKEN, who);
  if (audience === 'MARKETING' && !title.startsWith('(광고)')) title = `(광고) ${title}`;
  const text = body.replaceAll(NAME_TOKEN, who).trim();
  return <section className="qa-mail-preview" aria-label="받는 사람이 보는 모양">
    <p className="qa-field-label">미리보기 ({who}님이 받는 모양)</p>
    <div className="qa-mail-preview-subject">{title || '제목을 써 주세요'}</div>
    <div className="qa-mail-preview-body">
      {imageUrl && <img src={imageUrl} alt="" />}
      {text ? text.split(/\n{2,}/).map((block, index) => <p key={index}>{block}</p>) : <p className="qa-mail-muted">본문을 써 주세요</p>}
      <hr />
      <small>{audience === 'MARKETING' ? MARKETING_FOOTER : SERVICE_FOOTER}{'\n'}{SENDER_LINE}</small>
    </div>
  </section>;
}

function ImagePicker({ file, onFile }: { file: File | null; onFile: (file: File | null) => void }) {
  const [problem, setProblem] = useState('');
  return <div className="qa-mail-image">
    <label className="qa-field-label" htmlFor="qa-mail-image">본문 위 이미지 (선택, 2MB까지)</label>
    <input id="qa-mail-image" type="file" accept={IMAGE_TYPES.join(',')} onChange={event => {
      const next = event.target.files?.[0] ?? null;
      const issue = next ? imageProblem(next) : '';
      setProblem(issue);
      onFile(issue ? null : next);
      if (issue) event.target.value = '';
    }} />
    {problem && <p role="alert">{problem}</p>}
    {file && <button type="button" onClick={() => onFile(null)}>이미지 빼기</button>}
  </div>;
}

/** 시험 메일 받는 곳. 팀 주소는 서버 설정에서 오고, 설정이 없으면 고르는 칸 없이 내 주소로만 보낸다. */
function TestTargetPicker({ name, target, teamAddress, onChange }: { name: string; target: TestTarget; teamAddress: string | null; onChange: (target: TestTarget) => void }) {
  if (!teamAddress) return null;
  return <fieldset className="qa-mail-audience qa-mail-target">
    <legend className="qa-field-label">시험 메일 받는 곳</legend>
    <label><input type="radio" name={name} checked={target === 'ME'} onChange={() => onChange('ME')} />내 계정 주소</label>
    <label><input type="radio" name={name} checked={target === 'TEAM'} onChange={() => onChange('TEAM')} />팀 메일 <strong>{teamAddress}</strong></label>
  </fieldset>;
}

/**
 * 저장한 템플릿. 지금 쓰는 받는 사람·제목·본문을 이름 붙여 저장하고, 골라서 작성 칸에 불러온다. 이미지는 저장하지 않는다.
 * 같은 이름으로 저장하면 서버가 덮어쓰므로 그 전에 묻는다.
 */
function TemplateShelf({ token, letter, onLoad }: { token: string; letter: MailLetter; onLoad: (letter: MailLetter, note: string) => void }) {
  const [items, setItems] = useState<MailSavedTemplate[] | null>(null);
  const [selected, setSelected] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    listMailTemplates(token, controller.signal).then(value => { setItems(value); setError(''); })
      .catch(cause => { if (!controller.signal.aborted) setError(message(cause, '템플릿을 불러오지 못했어요.')); });
    return () => controller.abort();
  }, [token]);
  const chosen = items?.find(item => item.id === selected) ?? null;
  const ready = letter.subject.trim() && letter.body.trim();

  const save = async () => {
    const problem = templateNameProblem(name);
    if (problem) { setError(problem); return; }
    if (items && templateNamed(items, name) && !window.confirm(`'${name.trim()}' 템플릿이 이미 있어요. 지금 내용으로 바꿀까요?`)) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const list = await saveMailTemplate(token, { name: name.trim(), ...letter });
      setItems(list);
      setSelected(templateNamed(list, name)?.id ?? '');
      setNotice(`'${name.trim()}' 템플릿으로 저장했어요.`);
      setName('');
    } catch (cause) { setError(message(cause, '템플릿을 저장하지 못했어요.')); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!chosen || !window.confirm(`'${chosen.name}' 템플릿을 지울까요?`)) return;
    setBusy(true); setError(''); setNotice('');
    try {
      setItems(await deleteMailTemplate(token, chosen.id));
      setSelected('');
      setNotice(`'${chosen.name}' 템플릿을 지웠어요.`);
    } catch (cause) { setError(message(cause, '템플릿을 지우지 못했어요.')); } finally { setBusy(false); }
  };

  return <fieldset className="qa-mail-library">
    <legend className="qa-field-label">저장한 템플릿</legend>
    <div className="qa-mail-library-row">
      <select aria-label="불러올 템플릿" value={selected} onChange={event => setSelected(event.target.value)} disabled={!items?.length}>
        <option value="">{items === null ? '불러오고 있어요…' : items.length ? '템플릿 고르기' : '저장한 템플릿이 없어요'}</option>
        {items?.map(item => <option key={item.id} value={item.id}>{item.name} · {audienceLabels[item.audience]}</option>)}
      </select>
      <button type="button" disabled={busy || !chosen} onClick={() => chosen && onLoad(
        { audience: chosen.audience, subject: chosen.subject, body: chosen.body }, `'${chosen.name}' 템플릿을 불러왔어요.`)}>불러오기</button>
      <button type="button" disabled={busy || !chosen} onClick={() => void remove()}>지우기</button>
    </div>
    <div className="qa-mail-library-row">
      <input aria-label="템플릿 이름" maxLength={MAIL_TEMPLATE_MAX_NAME} value={name} onChange={event => setName(event.target.value)} placeholder="예: 12월 새 동화 소식" />
      <button type="button" disabled={busy || !ready || !name.trim()} onClick={() => void save()}>지금 내용 저장</button>
    </div>
    <p className="qa-mail-help">받는 사람, 제목, 본문을 저장해요. 이미지는 저장되지 않아요. {MAIL_TEMPLATE_LIMIT}개까지 둘 수 있어요.</p>
    {error && <p role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
  </fieldset>;
}

function CampaignComposer({ token, counts, letter, onLetter, onSent }: {
  token: string; counts: MailAudienceCounts; letter: MailLetter; onLetter: (letter: MailLetter, loaded?: boolean) => void; onSent: () => void;
}) {
  const { state } = useAuth();
  const myName = state.status === 'authenticated' ? state.user.displayName ?? '' : '';
  const { audience, subject, body } = letter;
  const setAudience = (value: MailAudience) => onLetter({ ...letter, audience: value });
  const setSubject = (value: string) => onLetter({ ...letter, subject: value });
  const setBody = (value: string) => onLetter({ ...letter, body: value });
  const [image, setImage] = useState<File | null>(null);
  const [target, setTarget] = useState<TestTarget>('ME');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const imageUrl = useObjectUrl(image);
  const count = audience === 'MARKETING' ? counts.marketing : counts.all;
  const ready = subject.trim() && body.trim();

  const test = async () => {
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await sendTestMail(token, { subject, body, audience, target, image });
      setNotice(`${result.sentTo}로 시험 메일을 보냈어요. 메일함에서 모양을 확인해 주세요.`);
    } catch (cause) { setError(message(cause, '시험 메일을 보내지 못했어요.')); } finally { setBusy(false); }
  };
  const send = async () => {
    if (!window.confirm(`${audienceLabels[audience]} ${count}명에게 이 메일을 보낼까요?\n보낸 뒤에는 취소할 수 없어요.`)) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await startMailCampaign(token, { subject, body, audience, image, confirmCount: count });
      setNotice(`${result.recipientCount}명에게 보내기 시작했어요. 아래 보낸 기록에서 진행 상황을 볼 수 있어요.`);
      onLetter({ ...letter, subject: '', body: '' }); setImage(null);
      onSent();
    } catch (cause) { setError(message(cause, '메일을 보내지 못했어요.')); onSent(); } finally { setBusy(false); }
  };

  const load = (next: MailLetter, note: string) => {
    if (wouldDiscard(letter, next) && !window.confirm('지금 쓰던 제목과 본문이 바뀌어요. 불러올까요?')) return;
    onLetter(next, true); setError(''); setNotice(`${note} 이미지는 저장되지 않아 필요하면 다시 골라 주세요.`);
  };

  return <div className="qa-mail-grid">
    <form className="qa-mail-form" onSubmit={event => { event.preventDefault(); void send(); }}>
      <TemplateShelf token={token} letter={letter} onLoad={load} />
      <fieldset className="qa-mail-audience">
        <legend className="qa-field-label">받는 사람</legend>
        {(['MARKETING', 'ALL'] as const).map(value => <label key={value}>
          <input type="radio" name="audience" checked={audience === value} onChange={() => setAudience(value)} />
          {audienceLabels[value]} <strong>{value === 'MARKETING' ? counts.marketing : counts.all}명</strong>
        </label>)}
      </fieldset>
      <p className="qa-mail-help">{audience === 'MARKETING'
        ? '홍보 메일이에요. 제목 앞에 (광고)가 붙고 아래에 수신 거부 방법이 들어가요.'
        : '전체 회원에게는 서비스 안내(점검, 약관 변경, 이용 방법)만 보낼 수 있어요. 할인·이벤트 같은 홍보 내용은 마케팅 수신 동의 회원에게 보내 주세요.'}</p>
      <label className="qa-field-label" htmlFor="qa-mail-subject">제목</label>
      <input id="qa-mail-subject" maxLength={120} value={subject} onChange={event => setSubject(event.target.value)} placeholder="예: {이름}님, 겨울방학 동화 프로그램을 소개해요" />
      <label className="qa-field-label" htmlFor="qa-mail-body">본문</label>
      <textarea id="qa-mail-body" rows={14} maxLength={10000} value={body} onChange={event => setBody(event.target.value)}
        placeholder={'빈 줄로 문단을 나눠요. {이름}을 쓰면 받는 분 이름으로 바뀌어요.\n링크(https://...)는 눌러서 열 수 있게 바뀌어요.'} />
      <ImagePicker file={image} onFile={setImage} />
      {error && <p role="alert">{error}</p>}
      <p role="status">{notice}</p>
      <TestTargetPicker name="campaign-test-target" target={target} teamAddress={counts.teamAddress} onChange={setTarget} />
      <div className="qa-mail-actions">
        <button type="button" disabled={busy || !ready} onClick={() => void test()}>{target === 'TEAM' ? '팀 메일로 시험 보내기' : '내 메일로 시험 보내기'}</button>
        <button type="submit" className="qa-primary" disabled={busy || !ready || count === 0}>{count}명에게 보내기</button>
      </div>
    </form>
    <MailPreview audience={audience} subject={subject} body={body} imageUrl={imageUrl} name={myName} />
  </div>;
}

/** 보낸 기록 한 줄. '내용 보기'를 누르면 아래에 보낸 본문이 펼쳐지고 그대로 작성 칸에 다시 불러올 수 있다. */
function CampaignRow({ item, open, onToggle, onReuse }: { item: MailCampaign; open: boolean; onToggle: () => void; onReuse: () => void }) {
  const detailId = `qa-mail-sent-${item.id}`;
  return <>
    <tr>
      <td>{date(item.createdAt)}</td>
      <td>{audienceLabels[item.audience]}</td>
      <td>{item.subject}{item.hasImage && <small>이미지 포함</small>}</td>
      <td>{item.status === 'SENDING' ? `보내는 중 ${item.sentCount + item.failedCount}/${item.recipientCount}` : `${item.sentCount}명 보냄`}
        {item.failedCount > 0 && <small>실패 {item.failedCount}명</small>}</td>
      <td><button type="button" aria-expanded={open} aria-controls={detailId} onClick={onToggle}>{open ? '접기' : '내용 보기'}</button></td>
    </tr>
    {open && <tr id={detailId} className="qa-mail-sent-detail"><td colSpan={5}>
      <p className="qa-mail-sent-subject">{item.subject}</p>
      <p className="qa-mail-sent-body">{item.body}</p>
      {item.hasImage && <p className="qa-mail-help">이 메일에는 이미지가 있었어요. 이미지는 저장되지 않아 다시 쓸 때 새로 골라야 해요.</p>}
      <button type="button" className="qa-primary" onClick={onReuse}>이 내용으로 다시 쓰기</button>
    </td></tr>}
  </>;
}

function CampaignHistory({ token, version, onReuse }: { token: string; version: number; onReuse: (item: MailCampaign) => void }) {
  const [items, setItems] = useState<MailCampaign[] | null>(null);
  const [open, setOpen] = useState('');
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    listMailCampaigns(token, controller.signal).then(value => { setItems(value); setError(''); })
      .catch(cause => { if (!controller.signal.aborted) setError(message(cause, '보낸 기록을 불러오지 못했어요.')); });
    return () => controller.abort();
  }, [token, version, tick]);
  const sending = items?.some(item => item.status === 'SENDING');
  useEffect(() => {
    if (!sending) return;
    const timer = window.setTimeout(() => setTick(value => value + 1), 5000);
    return () => window.clearTimeout(timer);
  }, [sending, items]);

  return <section>
    <div className="qa-section-heading"><h2>보낸 기록</h2><button onClick={() => setTick(value => value + 1)}>새로고침</button></div>
    {error && <p role="alert">{error}</p>}
    {!items && !error && <p role="status">불러오고 있어요…</p>}
    {items && (!items.length ? <p>아직 보낸 메일이 없어요.</p> : <div className="qa-table-wrap"><table className="qa-accounts-table">
      <thead><tr><th scope="col">보낸 때</th><th scope="col">받는 사람</th><th scope="col">제목</th><th scope="col">결과</th><th scope="col">내용</th></tr></thead>
      <tbody>{items.map(item => <CampaignRow key={item.id} item={item} open={open === item.id}
        onToggle={() => setOpen(value => value === item.id ? '' : item.id)} onReuse={() => onReuse(item)} />)}</tbody>
    </table></div>)}
  </section>;
}

function WelcomeField({ field, content, onChange, showProblem }: {
  field: WelcomeFieldDef; content: WelcomeContent; onChange: (key: WelcomeTextKey, value: string) => void; showProblem: boolean;
}) {
  const id = `qa-welcome-${field.key}`;
  const problem = showProblem ? welcomeFieldProblem(field, content) : '';
  const optional = field.winter ? !content.winterEnabled || !field.required : !field.required;
  const common = {
    id, value: content[field.key], 'aria-invalid': problem ? true : undefined,
    'aria-describedby': problem || field.hint ? `${id}-note` : undefined,
    onChange: (event: { target: { value: string } }) => onChange(field.key, event.target.value),
  };
  return <>
    <label className="qa-field-label" htmlFor={id}>{field.label}{optional ? ' (선택)' : ''}</label>
    {field.kind === 'body'
      ? <textarea {...common} rows={Math.min(8, Math.max(3, content[field.key].split('\n').length + 1))} maxLength={WELCOME_MAX_BODY} />
      : <input {...common} type={field.kind === 'url' ? 'url' : field.kind === 'email' ? 'email' : 'text'} maxLength={field.kind === 'url' ? undefined : WELCOME_MAX_LINE} />}
    {(problem || field.hint) && <small id={`${id}-note`} className={problem ? 'qa-welcome-problem' : 'qa-mail-muted'}>{problem || field.hint}</small>}
  </>;
}

function WelcomePreviewFrame({ token, content, ready, initial }: {
  token: string; content: WelcomeContent; ready: boolean; initial: WelcomeVariant;
}) {
  const [variant, setVariant] = useState<WelcomeVariant>(initial);
  const [narrow, setNarrow] = useState(false);
  const [preview, setPreview] = useState<WelcomePreview | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!ready) return;
    const controller = new AbortController();
    // 칸을 고칠 때마다 부르지 않도록 입력이 잠깐 멈추면 서버 렌더러로 다시 그린다.
    const timer = window.setTimeout(() => {
      previewWelcomeMail(token, { content, variant }, controller.signal).then(value => { setPreview(value); setError(''); })
        .catch(cause => { if (!controller.signal.aborted) setError(message(cause, '미리보기를 만들지 못했어요.')); });
    }, 500);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [token, content, variant, ready]);

  return <section className="qa-mail-preview" aria-label="받는 사람이 보는 모양">
    <div className="qa-welcome-preview-bar">
      <div className="qa-mail-tabs" role="group" aria-label="미리볼 메일">
        {WELCOME_VARIANTS.map(item => <button key={item.value} type="button" aria-pressed={variant === item.value}
          title={item.who} onClick={() => setVariant(item.value)}>{item.label}</button>)}
      </div>
      <label className="qa-mail-toggle"><input type="checkbox" checked={narrow} onChange={event => setNarrow(event.target.checked)} />휴대폰 너비</label>
    </div>
    {!ready && <p className="qa-mail-help">빨간 안내가 있는 칸을 고치면 미리보기가 다시 나와요.</p>}
    {error && <p role="alert">{error}</p>}
    {preview ? <>
      <div className="qa-mail-preview-subject">{preview.subject}</div>
      {/* sandbox: 미리보기 HTML 안에서 스크립트와 링크 이동을 막는다. 이미지는 data URL이라 그대로 보인다. */}
      <iframe className={narrow ? 'qa-welcome-frame qa-welcome-frame-narrow' : 'qa-welcome-frame'} title="가입 안내 메일 미리보기" sandbox="" srcDoc={preview.html} />
    </> : !error && <p role="status">미리보기를 만들고 있어요…</p>}
  </section>;
}

/** 어떤 보호자가 어떤 판을 받는지 한 줄로. 서버가 기준 시각을 주지 않으면(예전 서버) 시각 없이 쓴다. */
function variantRule(template: WelcomeTemplate) {
  const opens = template.presaleOpensAt ? `${date(template.presaleOpensAt)} 전 가입은 (1), 그 뒤는 (2)` : '사전 신청 전은 (1), 오픈 후는 (2)';
  const now = template.marketingVariantNow ? ` 지금은 ${welcomeVariantLabel(template.marketingVariantNow)} 판이 나가요.` : '';
  return `마케팅 수신 동의 보호자는 ${opens} 판을 받아요.${now} 동의 안 한 보호자는 늘 (3) 기본 판이에요.`;
}

function WelcomeEditor({ token, teamAddress }: { token: string; teamAddress: string | null }) {
  const [template, setTemplate] = useState<WelcomeTemplate | null>(null);
  const [content, setContent] = useState<WelcomeContent | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [target, setTarget] = useState<TestTarget>('ME');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [tried, setTried] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetchWelcomeTemplate(token, controller.signal).then(value => {
      setTemplate(value); setContent(value.content); setEnabled(value.enabled);
    }).catch(cause => { if (!controller.signal.aborted) setError(message(cause, '가입 안내 메일을 불러오지 못했어요.')); });
    return () => controller.abort();
  }, [token]);

  const problems = useMemo(() => content ? welcomeProblems(content) : [], [content]);
  if (!template || !content) return error ? <p role="alert">{error}</p> : <p role="status">불러오고 있어요…</p>;

  const dirty = !sameWelcome(content, template.content) || enabled !== template.enabled;
  const isDefault = sameWelcome(content, template.defaults);
  const change = (key: WelcomeTextKey, value: string) => setContent(current => current && { ...current, [key]: value });
  const blocked = () => {
    if (!problems.length) return false;
    setTried(true);
    setError(`고칠 칸이 ${problems.length}개 있어요. 첫 번째: ${problems[0].label} (${problems[0].problem})`);
    document.getElementById(`qa-welcome-${problems[0].key}`)?.focus();
    return true;
  };
  const save = async () => {
    setError(''); setNotice('');
    if (blocked()) return;
    setBusy(true);
    try {
      const value = await saveWelcomeTemplate(token, { content, enabled });
      setTemplate(value); setContent(value.content); setEnabled(value.enabled);
      setNotice(value.enabled ? '저장했어요. 지금부터 가입하는 보호자께 이 메일이 자동으로 나가요.' : '저장했어요. 자동 보내기는 꺼져 있어요.');
    } catch (cause) { setError(message(cause, '저장하지 못했어요.')); } finally { setBusy(false); }
  };
  const test = async (variant: WelcomeVariant) => {
    setError(''); setNotice('');
    if (blocked()) return;
    setBusy(true);
    try {
      const result = await sendWelcomeTestMail(token, { content, variant, target });
      setNotice(`${result.sentTo}로 ${welcomeVariantLabel(variant)} 판 시험 메일을 보냈어요. 저장하지 않은 문구로 보냈어요.`);
    } catch (cause) { setError(message(cause, '시험 메일을 보내지 못했어요.')); } finally { setBusy(false); }
  };
  const reset = () => {
    if (!window.confirm('모든 칸을 시안 문구로 되돌릴까요? 저장을 눌러야 실제로 바뀌어요.')) return;
    setContent(template.defaults); setTried(false); setError(''); setNotice('시안 문구로 되돌렸어요. 저장을 눌러야 적용돼요.');
  };

  return <div className="qa-mail-grid">
    <form className="qa-mail-form" noValidate onSubmit={event => { event.preventDefault(); void save(); }}>
      <p className="qa-mail-help">새로 가입한 보호자께 가입 직후 한 번 자동으로 나가요. 선생님·기관 관리자 계정에는 나가지 않아요.</p>
      <p className="qa-mail-help">디자인과 그림은 고정이고 문구만 고칠 수 있어요. 본문은 빈 줄로 문단을 나누고, **굵게**로 감싸면 보라색 굵은 글씨가 돼요. {NAME_TOKEN}은 받는 분 이름으로 바뀌어요.</p>
      <p className="qa-mail-help">{variantRule(template)}</p>
      <label className="qa-mail-toggle"><input type="checkbox" checked={enabled} onChange={event => setEnabled(event.target.checked)} />가입하면 자동으로 보내기</label>
      {WELCOME_SECTIONS.map(section => <fieldset key={section.title} className="qa-welcome-section">
        <legend>{section.title}</legend>
        {section.help && <p className="qa-mail-help">{section.help}</p>}
        {section.fields.some(field => field.winter) && <label className="qa-mail-toggle">
          <input type="checkbox" checked={content.winterEnabled} onChange={event => setContent({ ...content, winterEnabled: event.target.checked })} />Winter 안내 넣기
        </label>}
        {section.fields.map(field => (!field.winter || content.winterEnabled)
          && <WelcomeField key={field.key} field={field} content={content} onChange={change} showProblem={tried || welcomeFieldProblem(field, content) !== '채워 주세요.'} />)}
      </fieldset>)}
      {error && <p role="alert">{error}</p>}
      <p role="status">{notice}</p>
      <TestTargetPicker name="welcome-test-target" target={target} teamAddress={teamAddress} onChange={setTarget} />
      <div className="qa-mail-actions qa-welcome-test" role="group" aria-label="시험 메일 보내기">
        {WELCOME_VARIANTS.map(item => <button key={item.value} type="button" disabled={busy}
          onClick={() => void test(item.value)}>시험 메일: {item.label}</button>)}
      </div>
      <div className="qa-mail-actions qa-welcome-actions">
        <button type="button" disabled={busy || isDefault} onClick={reset}>시안 문구로 되돌리기</button>
        <button type="submit" className="qa-primary" disabled={busy || !dirty}>저장</button>
      </div>
      <small className="qa-mail-muted">{dirty ? '저장하지 않은 수정이 있어요.' : template.updatedAt ? `마지막 저장 ${date(template.updatedAt)}` : '아직 저장한 적이 없어요. 지금은 시안 문구로 나가요.'}</small>
    </form>
    <WelcomePreviewFrame token={token} content={content} ready={!problems.length}
      initial={content.winterEnabled ? template.marketingVariantNow ?? 'BEFORE_PRESALE' : 'BASIC'} />
  </div>;
}

function MailWorkspace({ token }: { token: string }) {
  const [tab, setTab] = useState<'campaign' | 'welcome' | 'notice'>('campaign');
  const [counts, setCounts] = useState<MailAudienceCounts | null>(null);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const [letter, setLetter] = useState<MailLetter>(emptyLetter);
  const [reuseNote, setReuseNote] = useState('');
  const composerRef = useRef<HTMLDivElement>(null);
  const refresh = useCallback(() => setVersion(value => value + 1), []);
  const reuse = (item: MailCampaign) => {
    const next = { audience: item.audience, subject: item.subject, body: item.body };
    if (wouldDiscard(letter, next) && !window.confirm('지금 쓰던 제목과 본문이 바뀌어요. 보낸 메일 내용으로 바꿀까요?')) return;
    setLetter(next);
    setReuseNote(`${date(item.createdAt)}에 보낸 메일을 불러왔어요. 고친 뒤 시험 메일로 먼저 확인해 주세요.${item.hasImage ? ' 이미지는 다시 골라 주세요.' : ''}`);
    composerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  useEffect(() => {
    const controller = new AbortController();
    fetchMailAudience(token, controller.signal).then(value => { setCounts(value); setError(''); })
      .catch(cause => { if (!controller.signal.aborted) setError(message(cause, '받는 사람 수를 불러오지 못했어요.')); });
    return () => controller.abort();
  }, [token, version]);

  return <>
    <div className="qa-mail-tabs" role="group" aria-label="메일 종류">
      <button aria-pressed={tab === 'campaign'} onClick={() => setTab('campaign')}>홍보·안내 메일</button>
      <button aria-pressed={tab === 'welcome'} onClick={() => setTab('welcome')}>가입 안내 메일</button>
      <button aria-pressed={tab === 'notice'} onClick={() => setTab('notice')}>앱 알림</button>
    </div>
    {tab === 'notice' ? <AppNoticePanel token={token} /> : <>
    {error && <p role="alert">{error}</p>}
    {counts && !counts.mailEnabled && <p role="alert">이 서버는 메일 설정이 없어 보낼 수 없어요.</p>}
    {tab === 'welcome' ? <WelcomeEditor token={token} teamAddress={counts?.teamAddress ?? null} />
      : counts && <>
        <div ref={composerRef}>
          {reuseNote && <p role="status" className="qa-mail-reuse-note">{reuseNote}</p>}
          <CampaignComposer token={token} counts={counts} letter={letter} onSent={refresh}
            onLetter={(next, loaded) => { setLetter(next); if (loaded || (!next.subject && !next.body)) setReuseNote(''); }} />
        </div>
        <CampaignHistory token={token} version={version} onReuse={reuse} />
      </>}
    </>}
  </>;
}

export function AdminMailPage() {
  const { state } = useAuth();
  const { canManageAccounts } = useQaAccess();
  const server = QA_SERVERS[qaServerForHost(window.location.hostname)];
  return <main className="qa-shell qa-dashboard"><AdminSidebar /><section className="qa-content">
    <span className="qa-environment">{server.label}</span><h1>회원 메일</h1>
    {server === QA_SERVERS.prod
      ? <p className="qa-mail-warning">운영서버예요. 여기서 보내는 메일은 실제 회원에게 나가요.</p>
      : <p className="qa-mail-help">개발서버예요. 개발서버에 가입한 계정에게만 나가요.</p>}
    {canManageAccounts && state.status === 'authenticated' ? <MailWorkspace key={state.token} token={state.token} />
      : <><p>승인 관리자만 이용할 수 있어요.</p><Link to="/qa">화면 QA로 돌아가기</Link></>}
  </section></main>;
}
