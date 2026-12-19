import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AdminMailApiError, fetchMailAudience, fetchWelcomeTemplate, listMailCampaigns, saveWelcomeTemplate, sendTestMail, startMailCampaign,
  type MailAudience, type MailAudienceCounts, type MailCampaign,
} from '@/entities/admin-mail';
import { useAuth } from '@/entities/auth';
import { AdminSidebar, useQaAccess } from '@/features/qa-workspace';
import { QA_SERVERS, qaServerForHost } from '@/shared/qa';

/**
 * 관리자 회원 메일. 가입 안내 메일 틀을 저장해 두면 가입할 때마다 자동으로 나가고, 홍보·안내 메일은 여기서 써서 한 번에 보낸다.
 * 미리보기는 서버(AdminMailRenderer)가 만드는 모양과 맞춘다. 마케팅 메일은 (광고)와 수신 거부 안내가 서버에서 붙는다.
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

function ImagePicker({ file, existingUrl, onFile, onRemove }: { file: File | null; existingUrl?: string | null; onFile: (file: File | null) => void; onRemove?: () => void }) {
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
    {(file || existingUrl) && <button type="button" onClick={() => { onFile(null); onRemove?.(); }}>이미지 빼기</button>}
  </div>;
}

function CampaignComposer({ token, counts, onSent }: { token: string; counts: MailAudienceCounts; onSent: () => void }) {
  const { state } = useAuth();
  const myName = state.status === 'authenticated' ? state.user.displayName ?? '' : '';
  const [audience, setAudience] = useState<MailAudience>('MARKETING');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [image, setImage] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const imageUrl = useObjectUrl(image);
  const count = audience === 'MARKETING' ? counts.marketing : counts.all;
  const ready = subject.trim() && body.trim();

  const test = async () => {
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await sendTestMail(token, { subject, body, audience, image });
      setNotice(`${result.sentTo}로 시험 메일을 보냈어요. 메일함에서 모양을 확인해 주세요.`);
    } catch (cause) { setError(message(cause, '시험 메일을 보내지 못했어요.')); } finally { setBusy(false); }
  };
  const send = async () => {
    if (!window.confirm(`${audienceLabels[audience]} ${count}명에게 이 메일을 보낼까요?\n보낸 뒤에는 취소할 수 없어요.`)) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await startMailCampaign(token, { subject, body, audience, image, confirmCount: count });
      setNotice(`${result.recipientCount}명에게 보내기 시작했어요. 아래 보낸 기록에서 진행 상황을 볼 수 있어요.`);
      setSubject(''); setBody(''); setImage(null);
      onSent();
    } catch (cause) { setError(message(cause, '메일을 보내지 못했어요.')); onSent(); } finally { setBusy(false); }
  };

  return <div className="qa-mail-grid">
    <form className="qa-mail-form" onSubmit={event => { event.preventDefault(); void send(); }}>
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
      <div className="qa-mail-actions">
        <button type="button" disabled={busy || !ready} onClick={() => void test()}>내 메일로 시험 보내기</button>
        <button type="submit" className="qa-primary" disabled={busy || !ready || count === 0}>{count}명에게 보내기</button>
      </div>
    </form>
    <MailPreview audience={audience} subject={subject} body={body} imageUrl={imageUrl} name={myName} />
  </div>;
}

function CampaignHistory({ token, version }: { token: string; version: number }) {
  const [items, setItems] = useState<MailCampaign[] | null>(null);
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
      <thead><tr><th scope="col">보낸 때</th><th scope="col">받는 사람</th><th scope="col">제목</th><th scope="col">결과</th></tr></thead>
      <tbody>{items.map(item => <tr key={item.id}>
        <td>{date(item.createdAt)}</td>
        <td>{audienceLabels[item.audience]}</td>
        <td>{item.subject}{item.hasImage && <small>이미지 포함</small>}</td>
        <td>{item.status === 'SENDING' ? `보내는 중 ${item.sentCount + item.failedCount}/${item.recipientCount}` : `${item.sentCount}명 보냄`}
          {item.failedCount > 0 && <small>실패 {item.failedCount}명</small>}</td>
      </tr>)}</tbody>
    </table></div>)}
  </section>;
}

function WelcomeEditor({ token }: { token: string }) {
  const { state } = useAuth();
  const myName = state.status === 'authenticated' ? state.user.displayName ?? '' : '';
  const [loaded, setLoaded] = useState(false);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [enabled, setEnabled] = useState(false);
  const [savedImage, setSavedImage] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [image, setImage] = useState<File | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const newImageUrl = useObjectUrl(image);
  const shownImage = newImageUrl ?? (removeImage ? null : savedImage);

  useEffect(() => {
    const controller = new AbortController();
    fetchWelcomeTemplate(token, controller.signal).then(value => {
      setSubject(value.subject); setBody(value.body); setEnabled(value.enabled); setSavedImage(value.imageDataUrl); setUpdatedAt(value.updatedAt); setLoaded(true);
    }).catch(cause => { if (!controller.signal.aborted) setError(message(cause, '가입 안내 메일을 불러오지 못했어요.')); });
    return () => controller.abort();
  }, [token]);

  const ready = subject.trim() && body.trim();
  const save = async () => {
    setBusy(true); setError(''); setNotice('');
    try {
      const value = await saveWelcomeTemplate(token, { subject, body, enabled, image, removeImage: removeImage && !image });
      setSavedImage(value.imageDataUrl); setUpdatedAt(value.updatedAt); setImage(null); setRemoveImage(false);
      setNotice(value.enabled ? '저장했어요. 지금부터 가입하는 분께 이 메일이 자동으로 나가요.' : '저장했어요. 자동 보내기는 꺼져 있어요.');
    } catch (cause) { setError(message(cause, '저장하지 못했어요.')); } finally { setBusy(false); }
  };
  const test = async () => {
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await sendTestMail(token, { subject, body, audience: 'ALL', image, useWelcomeImage: !image && !removeImage });
      setNotice(`${result.sentTo}로 시험 메일을 보냈어요.`);
    } catch (cause) { setError(message(cause, '시험 메일을 보내지 못했어요.')); } finally { setBusy(false); }
  };

  if (!loaded) return error ? <p role="alert">{error}</p> : <p role="status">불러오고 있어요…</p>;
  return <div className="qa-mail-grid">
    <form className="qa-mail-form" onSubmit={event => { event.preventDefault(); void save(); }}>
      <p className="qa-mail-help">새로 가입한 보호자·선생님·기관 관리자께 가입 직후 한 번 자동으로 나가요. 서비스 안내 메일이라 홍보 내용은 넣지 말아 주세요.</p>
      <label className="qa-mail-toggle"><input type="checkbox" checked={enabled} onChange={event => setEnabled(event.target.checked)} />가입하면 자동으로 보내기</label>
      <label className="qa-field-label" htmlFor="qa-welcome-subject">제목</label>
      <input id="qa-welcome-subject" maxLength={120} value={subject} onChange={event => setSubject(event.target.value)} placeholder="예: {이름}님, 큐스토리에 오신 걸 환영해요" />
      <label className="qa-field-label" htmlFor="qa-welcome-body">본문</label>
      <textarea id="qa-welcome-body" rows={14} maxLength={10000} value={body} onChange={event => setBody(event.target.value)}
        placeholder={'빈 줄로 문단을 나눠요. {이름}을 쓰면 가입한 분 이름으로 바뀌어요.'} />
      <ImagePicker file={image} existingUrl={removeImage ? null : savedImage} onFile={file => { setImage(file); if (file) setRemoveImage(false); }} onRemove={() => setRemoveImage(true)} />
      {error && <p role="alert">{error}</p>}
      <p role="status">{notice}</p>
      <div className="qa-mail-actions">
        <button type="button" disabled={busy || !ready} onClick={() => void test()}>내 메일로 시험 보내기</button>
        <button type="submit" className="qa-primary" disabled={busy || !ready}>저장</button>
      </div>
      {updatedAt && <small className="qa-mail-muted">마지막 저장 {date(updatedAt)}</small>}
    </form>
    <MailPreview audience="ALL" subject={subject} body={body} imageUrl={shownImage} name={myName} />
  </div>;
}

function MailWorkspace({ token }: { token: string }) {
  const [tab, setTab] = useState<'campaign' | 'welcome'>('campaign');
  const [counts, setCounts] = useState<MailAudienceCounts | null>(null);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion(value => value + 1), []);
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
    </div>
    {error && <p role="alert">{error}</p>}
    {counts && !counts.mailEnabled && <p role="alert">이 서버는 메일 설정이 없어 보낼 수 없어요.</p>}
    {tab === 'welcome' ? <WelcomeEditor token={token} />
      : counts && <><CampaignComposer token={token} counts={counts} onSent={refresh} /><CampaignHistory token={token} version={version} /></>}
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
