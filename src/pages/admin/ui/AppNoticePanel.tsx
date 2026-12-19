import { useEffect, useState } from 'react';
import {
  AdminMailApiError, NOTICE_MAX_BODY, NOTICE_MAX_TITLE, fetchNoticeAudience, listNoticeCampaigns, sendTestNotice, startNoticeCampaign,
  type MailAudience, type NoticeAudience, type NoticeCampaign, type NoticeLink,
} from '@/entities/admin-mail';
import './app-notice.css';

/**
 * 관리자 앱 알림. 고른 고객 계정마다 벨 알림을 남기고, 기기가 등록된 계정에는 푸시(앱·웹)도 보낸다.
 * MARKETING은 서버가 제목 앞에 (광고)를, 본문 끝에 수신 거부 방법을 붙이고 밤 9시부터 아침 8시까지는 보내지 않는다.
 * 미리보기는 서버 AdminNoticeService.renderTitle/renderBody와 같은 규칙으로 그린다.
 */
const AD_PREFIX = '(광고) ';
const AD_FOOTER = '\n수신 거부: 마이페이지 > 설정에서 끌 수 있어요.';
const audienceLabels: Record<MailAudience, string> = { MARKETING: '마케팅 수신 동의 고객', ALL: '고객 계정 전체' };
const date = (value: string | null) => value ? new Date(value).toLocaleString('ko-KR') : '—';
const message = (cause: unknown, fallback: string) => cause instanceof AdminMailApiError && cause.message ? cause.message : fallback;

export function noticeTitleProblem(title: string) {
  if (!title.trim()) return '제목을 써 주세요.';
  if (/[\r\n]/.test(title)) return '제목은 한 줄로 써 주세요.';
  if (title.trim().length > NOTICE_MAX_TITLE) return `제목은 ${NOTICE_MAX_TITLE}자까지 쓸 수 있어요.`;
  return '';
}

function NoticePreview({ audience, title, body }: { audience: MailAudience; title: string; body: string }) {
  const shownTitle = `${audience === 'MARKETING' ? AD_PREFIX : ''}${title.trim() || '제목을 써 주세요'}`;
  const shownBody = `${body.trim() || '본문을 써 주세요'}${audience === 'MARKETING' ? AD_FOOTER : ''}`;
  return <section className="qa-mail-preview" aria-label="받는 사람이 보는 모양">
    <p className="qa-field-label">미리보기 (휴대폰 알림)</p>
    <div className="qa-notice-preview">
      <img src="/brand/qstory-icon-192.png" alt="" width={36} height={36} />
      <div><strong>{shownTitle}</strong><p>{shownBody}</p></div>
    </div>
    <p className="qa-mail-help">휴대폰 알림에서는 본문이 두세 줄에서 잘릴 수 있어요. 벨 알림 목록에는 전부 보여요.</p>
  </section>;
}

function NoticeHistory({ token, version }: { token: string; version: number }) {
  const [items, setItems] = useState<NoticeCampaign[] | null>(null);
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    listNoticeCampaigns(token, controller.signal).then(value => { setItems(value); setError(''); })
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
    <div className="qa-section-heading"><h2>보낸 알림</h2><button onClick={() => setTick(value => value + 1)}>새로고침</button></div>
    {error && <p role="alert">{error}</p>}
    {!items && !error && <p role="status">불러오고 있어요…</p>}
    {items && (!items.length ? <p>아직 보낸 알림이 없어요.</p> : <div className="qa-table-wrap"><table className="qa-accounts-table">
      <thead><tr><th scope="col">보낸 때</th><th scope="col">받는 사람</th><th scope="col">제목</th><th scope="col">결과</th></tr></thead>
      <tbody>{items.map(item => <tr key={item.id}>
        <td>{date(item.createdAt)}</td>
        <td>{audienceLabels[item.audience]}</td>
        <td>{item.title}<small>{item.body}</small></td>
        <td>{item.status === 'SENDING' ? `보내는 중 ${item.storedCount + item.failedCount}/${item.recipientCount}` : `${item.storedCount}명에게 남김`}
          <small>푸시 대상 {item.pushTargetCount}명</small>
          {item.failedCount > 0 && <small>실패 {item.failedCount}명</small>}</td>
      </tr>)}</tbody>
    </table></div>)}
  </section>;
}

export function AppNoticePanel({ token }: { token: string }) {
  const [counts, setCounts] = useState<NoticeAudience | null>(null);
  const [audience, setAudience] = useState<MailAudience>('ALL');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [link, setLink] = useState<NoticeLink>('HOME');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetchNoticeAudience(token, controller.signal).then(value => { setCounts(value); setError(''); })
      .catch(cause => { if (!controller.signal.aborted) setError(message(cause, '받는 사람 수를 불러오지 못했어요.')); });
    return () => controller.abort();
  }, [token, version]);

  if (!counts) return error ? <p role="alert">{error}</p> : <p role="status">불러오고 있어요…</p>;

  const count = audience === 'MARKETING' ? counts.marketing : counts.all;
  const pushCount = audience === 'MARKETING' ? counts.marketingPush : counts.allPush;
  const quiet = audience === 'MARKETING' && counts.adQuietNow;
  const titleProblem = title ? noticeTitleProblem(title) : '';
  const ready = !noticeTitleProblem(title) && body.trim().length > 0;
  const draft = { title, body, audience, link };

  const test = async () => {
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await sendTestNotice(token, draft);
      setNotice(result.devices > 0
        ? `내 계정에 알림을 남기고 기기 ${result.devices}대로 푸시를 보냈어요.`
        : '내 계정 벨 알림에 남겼어요. 푸시를 받을 기기가 없어 푸시는 가지 않았어요. 마이페이지 알림 설정에서 이 기기 알림을 켜 보세요.');
    } catch (cause) { setError(message(cause, '시험 알림을 보내지 못했어요.')); } finally { setBusy(false); }
  };
  const send = async () => {
    if (!window.confirm(`${audienceLabels[audience]} ${count}명에게 이 알림을 보낼까요?\n그중 ${pushCount}명은 휴대폰 푸시도 받아요. 보낸 뒤에는 취소할 수 없어요.`)) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await startNoticeCampaign(token, { ...draft, confirmCount: count });
      setNotice(`${result.recipientCount}명에게 보내기 시작했어요. 아래 보낸 알림에서 진행 상황을 볼 수 있어요.`);
      setTitle(''); setBody('');
    } catch (cause) { setError(message(cause, '알림을 보내지 못했어요.')); } finally { setBusy(false); setVersion(value => value + 1); }
  };

  return <>
    {!counts.pushEnabled && <p role="alert">이 서버는 푸시 설정이 없어요. 벨 알림만 남고 휴대폰 푸시는 가지 않아요.</p>}
    <div className="qa-mail-grid">
      <form className="qa-mail-form" noValidate onSubmit={event => { event.preventDefault(); void send(); }}>
        <p className="qa-mail-help">앱 안 벨 알림으로 남고, 알림을 켜 둔 기기에는 휴대폰 푸시로도 가요. 이메일이 없는 계정도 받아요.</p>
        <fieldset className="qa-mail-audience">
          <legend className="qa-field-label">받는 사람</legend>
          {(['ALL', 'MARKETING'] as const).map(value => <label key={value}>
            <input type="radio" name="notice-audience" checked={audience === value} onChange={() => setAudience(value)} />
            {audienceLabels[value]} <strong>{value === 'MARKETING' ? counts.marketing : counts.all}명</strong>
            <small>푸시 {value === 'MARKETING' ? counts.marketingPush : counts.allPush}명</small>
          </label>)}
        </fieldset>
        <p className="qa-mail-help">{audience === 'MARKETING'
          ? '홍보 알림이에요. 제목 앞에 (광고)가 붙고 끝에 수신 거부 방법이 들어가요. 밤 9시부터 아침 8시까지는 보낼 수 없어요.'
          : '고객 계정 전체에는 서비스 안내(점검, 새 기능, 이용 방법)만 보내 주세요. 할인·이벤트 소식은 마케팅 수신 동의 고객에게 보내 주세요.'}</p>
        {quiet && <p className="qa-mail-warning">지금은 광고 알림을 보낼 수 없는 시간이에요(밤 9시부터 아침 8시). 시험 알림은 보낼 수 있어요.</p>}
        <label className="qa-field-label" htmlFor="qa-notice-title">제목 ({title.trim().length}/{NOTICE_MAX_TITLE})</label>
        <input id="qa-notice-title" maxLength={NOTICE_MAX_TITLE} value={title} aria-invalid={titleProblem ? true : undefined}
          aria-describedby={titleProblem ? 'qa-notice-title-note' : undefined}
          onChange={event => setTitle(event.target.value)} placeholder="예: 겨울방학 새 동화가 올라왔어요" />
        {titleProblem && <small id="qa-notice-title-note" className="qa-welcome-problem">{titleProblem}</small>}
        <label className="qa-field-label" htmlFor="qa-notice-body">본문 ({body.trim().length}/{NOTICE_MAX_BODY})</label>
        <textarea id="qa-notice-body" rows={5} maxLength={NOTICE_MAX_BODY} value={body} onChange={event => setBody(event.target.value)}
          placeholder="짧게 써 주세요. 휴대폰 알림에서는 두세 줄만 보여요." />
        <label className="qa-field-label" htmlFor="qa-notice-link">누르면 열리는 화면</label>
        <select id="qa-notice-link" value={link} onChange={event => setLink(event.target.value as NoticeLink)}>
          {counts.links.map(option => <option key={option.key} value={option.key}>{option.label}</option>)}
        </select>
        <small className="qa-mail-muted">역할마다 맞는 화면으로 열려요. 보호자는 보호자 홈, 선생님은 선생님 홈으로 가요.</small>
        {error && <p role="alert">{error}</p>}
        <p role="status">{notice}</p>
        <div className="qa-mail-actions">
          <button type="button" disabled={busy || !ready} onClick={() => void test()}>나에게 시험 보내기</button>
          <button type="submit" className="qa-primary" disabled={busy || !ready || count === 0 || quiet}>{count}명에게 보내기</button>
        </div>
      </form>
      <NoticePreview audience={audience} title={title} body={body} />
    </div>
    <NoticeHistory token={token} version={version} />
  </>;
}
