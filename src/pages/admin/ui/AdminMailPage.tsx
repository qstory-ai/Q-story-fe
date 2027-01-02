import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AdminMailApiError, createMailEvent, deleteMailTemplate, fetchMailAudience, fetchWelcomeTemplate, listMailCampaigns, listMailEvents, listMailSendLog,
  listMailTemplates, previewWelcomeMail, saveMailTemplate, saveWelcomeTemplate, sendTestMail, sendWelcomeTestMail, setMailEventEnabled,
  startMailCampaign, updateMailEvent,
  type MailAudience, type MailAudienceCounts, type MailCampaign, type MailEvent, type MailEventPeriod, type MailEventPrice, type MailEventScheduleItem,
  type MailSavedTemplate, type MailSendLogEntry,
  type TestTarget, type WelcomeContent, type WelcomeEdition, type WelcomePreview, type WelcomeTemplate,
} from '@/entities/admin-mail';
import { useAuth } from '@/entities/auth';
import { AdminSidebar, useQaAccess } from '@/features/qa-workspace';
import { QA_SERVERS, qaServerForHost } from '@/shared/qa';
import {
  WELCOME_MAX_BODY, WELCOME_MAX_LINE, WELCOME_PHOTO_KEYS, WELCOME_SECTIONS, sameWelcome, welcomeFieldProblem, welcomeProblems,
  type WelcomeField as WelcomeFieldDef, type WelcomeTextKey,
} from '../model/welcome-mail-fields';
import {
  EVENT_ICONS, EVENT_MAX_BODY, EVENT_MAX_LINE, EVENT_MAX_PERIOD_CELL, EVENT_MAX_PHASES, EVENT_MAX_PRICE_CELL, EVENT_MAX_ROWS, EVENT_MAX_SCHEDULE,
  activeEvent, copyDraft, draftFromEvent, draftToInput, editionOptions, editionValue, emptyDraft, emptyPeriod, emptyPhase, emptyPrice,
  eventDraftProblems, eventStatus, formatSeoul, parseEdition,
  type EventDraft, type PhaseDraft,
} from '../model/mail-event-form';
import { MAIL_TEMPLATE_LIMIT, MAIL_TEMPLATE_MAX_NAME, emptyLetter, templateNameProblem, templateNamed, wouldDiscard, type MailLetter } from '../model/mail-library';
import {
  applyPhotoDrop, insertPhoto, parseSpot, photoMarkProblem, photoUnits, type PhotoDragSource, type PhotoDropTarget, type PhotoMark,
} from '../model/mail-photo';
import { AppNoticePanel } from './AppNoticePanel';
import { SystemMailPanel } from './SystemMailPanel';
import { TestTargetPicker } from './TestTargetPicker';
import {
  DropGap, MailPhotoProvider, PhotoControls, PhotoMarkList, PhotoShelf, PhotoSlotSelect, PreviewPhoto, dropSource, isPhotoDrag, startPhotoDrag, usePhotoDragging,
} from './MailPhotos';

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
const WINTER_PREREG_FOOTER = '이 메일은 겨울방학 그림책 모험대 사전 신청 때 구매 안내 받기(광고성 정보 수신)를 고르신 분께 보내드렸어요.\n더 받고 싶지 않으시면 사전 신청 내역에서 구매 안내 메일을 끄거나 qstoryai@gmail.com으로 수신 거부를 알려 주세요.';
/** 제목에 (광고)를 붙이는 받는 사람. 사전신청 구매 안내도 신청 폼에서 (광고) 수신 동의로 받았다. */
const isAd = (audience: MailAudience) => audience !== 'ALL';
const audienceLabels: Record<MailAudience, string> = {
  MARKETING: '마케팅 수신 동의 회원', ALL: '전체 회원', WINTER_PREREG_PURCHASE: '모험대 사전 신청자(구매 안내 받기)',
  MARKETING_NOT_PREREG: '마케팅 수신 동의 회원 중 사전 신청 안 한 분',
};
const footerFor = (audience: MailAudience) =>
  audience === 'WINTER_PREREG_PURCHASE' ? WINTER_PREREG_FOOTER : audience === 'ALL' ? SERVICE_FOOTER : MARKETING_FOOTER;
const countFor = (counts: MailAudienceCounts, audience: MailAudience) =>
  audience === 'MARKETING' ? counts.marketing
    : audience === 'WINTER_PREREG_PURCHASE' ? counts.winterPrereg ?? 0
    : audience === 'MARKETING_NOT_PREREG' ? counts.marketingNotPrereg ?? 0
    : counts.all;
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

/** 한 줄에 놓는 사진 수. 서버 MailHtml.ROW_MAX와 같다. 더 많으면 다음 줄로 넘긴다. */
const ROW_MAX = 4;
const sidePct = (width: number | null) => width ? Math.max(20, Math.min(70, width)) : 40;

/**
 * 본문 덩어리를 서버(MailHtml.layout)와 같은 모양으로 그린다. 글 문단, 한 줄 사진, 글 옆 사진.
 * onChange를 주면 덩어리 사이에 놓을 자리가 생기고 사진마다 끌기와 조정 버튼이 붙는다.
 */
function PreviewUnits({ text, show, onChange, field = 'body', empty }: {
  text: string; show: (value: string) => string; onChange?: (next: string) => void; field?: string; empty?: string;
}) {
  const dragging = usePhotoDragging();
  const units = photoUnits(text);
  const drop = (target: PhotoDropTarget) => (source: PhotoDragSource) => {
    const next = applyPhotoDrop({ [field]: text }, source, target)[field];
    if (onChange && next !== undefined && next !== text) onChange(next);
  };
  const photo = (mark: PhotoMark, n: number, cell: boolean) => <PreviewPhoto key={`p${n}`} mark={mark} cell={cell}
    drag={onChange ? { source: { kind: 'mark', field, n }, onDrop: drop({ kind: 'photo', field, n }) } : undefined}>
    {onChange && (cell
      ? <details className="qa-photo-controls-more"><summary>{n + 1}번 조정</summary>
        <PhotoControls text={text} index={n} mark={mark} onChange={onChange} label={`${n + 1}번 사진`} /></details>
      : <PhotoControls text={text} index={n} mark={mark} onChange={onChange} label={`${n + 1}번 사진`} />)}
  </PreviewPhoto>;
  const gap = (n: number) => onChange && <DropGap key={`g${n}`} active={dragging} label="여기에 놓기" onDrop={drop({ kind: 'gap', field, gap: n })} />;
  return <>
    {units.map((unit, i) => [gap(i), unit.kind === 'text'
      ? <p key={`u${i}`}>{show(unit.text)}</p>
      : unit.kind === 'photos'
        ? unit.marks.length === 1 ? photo(unit.marks[0], unit.first, false)
          : Array.from({ length: Math.ceil(unit.marks.length / ROW_MAX) }, (_, r) => {
            const chunk = unit.marks.slice(r * ROW_MAX, (r + 1) * ROW_MAX);
            return <div key={`u${i}-${r}`} className="qa-mail-photo-row">
              {chunk.map((mark, at) => <div key={at} style={{ flex: `0 1 ${100 / chunk.length}%` }}>{photo(mark, unit.first + r * ROW_MAX + at, true)}</div>)}
            </div>;
          })
        : <div key={`u${i}`} className={`qa-mail-photo-side${unit.mark.align === 'right' ? ' qa-mail-photo-side-right' : ''}`}>
          <div style={{ flex: `0 0 ${sidePct(unit.mark.width)}%` }}>{photo(unit.mark, unit.index, true)}</div>
          <p>{show(unit.text)}</p>
        </div>])}
    {!units.length && empty && <p className="qa-mail-muted">{empty}</p>}
    {gap(units.length)}
  </>;
}

/** 홍보·안내 메일 미리보기. onBody를 주면 사진을 끌어 옮기고, 사진마다 위로·아래로·정렬·크기·글 옆·한 줄·빼기 버튼이 붙는다. */
function MailPreview({ audience, subject, body, imageUrl, name, onBody }: {
  audience: MailAudience; subject: string; body: string; imageUrl: string | null; name: string; onBody?: (next: string) => void;
}) {
  const who = name.trim() || '회원';
  let title = subject.trim().replaceAll(NAME_TOKEN, who);
  if (isAd(audience) && !title.startsWith('(광고)')) title = `(광고) ${title}`;
  // 덩어리는 원래 본문으로 나눠야 사진 번호와 놓을 자리가 본문 글자 위치와 맞는다. 이름은 그릴 때만 바꾼다.
  return <section className="qa-mail-preview" aria-label="받는 사람이 보는 모양">
    <p className="qa-field-label">미리보기 ({who}님이 받는 모양)</p>
    <div className="qa-mail-preview-subject">{title || '제목을 써 주세요'}</div>
    <div className="qa-mail-preview-body">
      {imageUrl && <img src={imageUrl} alt="" />}
      <PreviewUnits text={body} show={value => value.replaceAll(NAME_TOKEN, who)} onChange={onBody} empty="본문을 써 주세요" />
      <hr />
      <small>{footerFor(audience)}{'\n'}{SENDER_LINE}</small>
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
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const count = countFor(counts, audience);
  const markProblem = photoMarkProblem(body);
  const ready = subject.trim() && body.trim() && !markProblem;
  // 사진 표시를 본문 커서 자리에 넣고 커서를 표시 바로 뒤로 옮긴다.
  const putPhoto = (token: string) => {
    const area = bodyRef.current;
    const next = insertPhoto(body, area?.selectionStart ?? body.length, area?.selectionEnd ?? body.length, token);
    setBody(next.text);
    requestAnimationFrame(() => { area?.focus(); area?.setSelectionRange(next.caret, next.caret); });
  };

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
        {(['MARKETING', 'MARKETING_NOT_PREREG', 'ALL', 'WINTER_PREREG_PURCHASE'] as const).map(value => <label key={value}>
          <input type="radio" name="audience" checked={audience === value} onChange={() => setAudience(value)} />
          {audienceLabels[value]} <strong>{countFor(counts, value)}명</strong>
        </label>)}
      </fieldset>
      <p className="qa-mail-help">{audience === 'MARKETING'
        ? '홍보 메일이에요. 제목 앞에 (광고)가 붙고 아래에 수신 거부 방법이 들어가요.'
        : audience === 'MARKETING_NOT_PREREG'
        ? '사전 신청 오픈 안내용이에요. 마케팅 수신 동의 회원 중 이미 사전 신청한 분(회원 계정이나 같은 이메일)은 빠져요. 제목 앞에 (광고)가 붙고 아래에 수신 거부 방법이 들어가요.'
        : audience === 'WINTER_PREREG_PURCHASE'
        ? '사전 신청 때 구매 안내 받기(광고)를 고른 분께 가요. 비회원 신청도 받고 이미 주문한 분은 빠져요. 제목 앞에 (광고)가 붙고 아래에 수신 거부 방법이 들어가요.'
        : '전체 회원에게는 서비스 안내(점검, 약관 변경, 이용 방법)만 보낼 수 있어요. 할인·이벤트 같은 홍보 내용은 마케팅 수신 동의 회원에게 보내 주세요.'}</p>
      <label className="qa-field-label" htmlFor="qa-mail-subject">제목</label>
      <input id="qa-mail-subject" maxLength={120} value={subject} onChange={event => setSubject(event.target.value)} placeholder="예: {이름}님, 겨울방학 동화 프로그램을 소개해요" />
      <label className="qa-field-label" htmlFor="qa-mail-body">본문</label>
      <textarea id="qa-mail-body" ref={bodyRef} rows={14} maxLength={10000} value={body} onChange={event => setBody(event.target.value)}
        aria-invalid={markProblem ? true : undefined}
        placeholder={'빈 줄로 문단을 나눠요. {이름}을 쓰면 받는 분 이름으로 바뀌어요.\n링크(https://...)는 눌러서 열 수 있게 바뀌어요.\n[사진:키]를 쓰면 그 자리에 올린 사진이 들어가요.'} />
      {markProblem && <p role="alert">{markProblem}</p>}
      <PhotoMarkList text={body} onChange={setBody} field="본문" />
      <PhotoShelf onInsert={putPhoto} title="본문 중간에 사진 넣기" />
      <ImagePicker file={image} onFile={setImage} />
      {error && <p role="alert">{error}</p>}
      <p role="status">{notice}</p>
      <TestTargetPicker name="campaign-test-target" target={target} teamAddress={counts.teamAddress} onChange={setTarget} />
      <div className="qa-mail-actions">
        <button type="button" disabled={busy || !ready} onClick={() => void test()}>{target === 'TEAM' ? '팀 메일로 시험 보내기' : '내 메일로 시험 보내기'}</button>
        <button type="submit" className="qa-primary" disabled={busy || !ready || count === 0}>{count}명에게 보내기</button>
      </div>
    </form>
    <MailPreview audience={audience} subject={subject} body={body} imageUrl={imageUrl} name={myName} onBody={setBody} />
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

function recipientLabel(item: MailSendLogEntry) {
  if (item.userId) return item.userName ? `${item.userName} (${item.email ?? '이메일 없음'})` : item.email ?? '탈퇴 전 계정';
  if (item.preregId) return item.email ? `비회원 사전 신청 (${item.email})` : '비회원 사전 신청';
  return '계정 없음';
}

/** 메일 한 통마다 누구에게 어떤 제목이 갔는지. 주소는 저장하지 않고 계정이나 사전 신청에 이어 둔 기록이다. */
function MailSendLogPanel({ token }: { token: string }) {
  const [items, setItems] = useState<MailSendLogEntry[] | null>(null);
  const [draft, setDraft] = useState('');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    listMailSendLog(token, query, controller.signal).then(value => { setItems(value); setError(''); })
      .catch(cause => { if (!controller.signal.aborted) setError(message(cause, '보낸 메일 기록을 불러오지 못했어요.')); });
    return () => controller.abort();
  }, [token, query, tick]);

  return <section>
    <div className="qa-section-heading"><h2>보낸 메일 기록</h2><button onClick={() => setTick(value => value + 1)}>새로고침</button></div>
    <p>가입 인증, 사전 신청, 구매 안내, 홍보 메일처럼 서버가 보낸 메일이 한 통씩 남아요. 최근 200통까지 보이고 1년이 지나면 지워져요.</p>
    <form className="qa-mail-log-search" onSubmit={event => { event.preventDefault(); setItems(null); setQuery(draft.trim()); }}>
      <label htmlFor="qa-mail-log-q">이메일 또는 아이디</label>
      <input id="qa-mail-log-q" value={draft} onChange={event => setDraft(event.target.value)} placeholder="비우면 전체" />
      <button type="submit">찾기</button>
      {query && <button type="button" onClick={() => { setItems(null); setDraft(''); setQuery(''); }}>전체 보기</button>}
    </form>
    {error && <p role="alert">{error}</p>}
    {!items && !error && <p role="status">불러오고 있어요…</p>}
    {items && (!items.length ? <p>{query ? '이 사람에게 보낸 메일 기록이 없어요.' : '아직 남은 기록이 없어요.'}</p> : <div className="qa-table-wrap"><table className="qa-accounts-table">
      <thead><tr><th scope="col">보낸 때</th><th scope="col">받는 사람</th><th scope="col">제목</th><th scope="col">결과</th></tr></thead>
      <tbody>{items.map(item => <tr key={item.id}>
        <td>{date(item.sentAt)}</td>
        <td>{recipientLabel(item)}</td>
        <td>{item.subject}</td>
        <td>{item.status === 'SENT' ? '보냄' : `실패${item.error ? ` (${item.error})` : ''}`}</td>
      </tr>)}</tbody>
    </table></div>)}
  </section>;
}

function WelcomeField({ field, content, onChange, showProblem, onBodyFocus }: {
  field: WelcomeFieldDef; content: WelcomeContent; onChange: (key: WelcomeTextKey, value: string) => void; showProblem: boolean;
  onBodyFocus: (field: WelcomeFieldDef, area: HTMLTextAreaElement) => void;
}) {
  const id = `qa-welcome-${field.key}`;
  const problem = showProblem ? welcomeFieldProblem(field, content) : '';
  if (field.kind === 'image') {
    return <PhotoSlotSelect id={id} label={field.label} value={content[field.key] ?? ''} note={problem || field.hint}
      onChange={value => onChange(field.key, value)} />;
  }
  const common = {
    id, value: content[field.key] ?? '', 'aria-invalid': problem ? true : undefined,
    'aria-describedby': problem || field.hint ? `${id}-note` : undefined,
    onChange: (event: { target: { value: string } }) => onChange(field.key, event.target.value),
  };
  return <>
    <label className="qa-field-label" htmlFor={id}>{field.label}{field.required ? '' : ' (선택)'}</label>
    {field.kind === 'body'
      ? <textarea {...common} rows={Math.min(8, Math.max(3, (content[field.key] ?? '').split('\n').length + 1))} maxLength={WELCOME_MAX_BODY}
        onFocus={event => { if (field.photos) onBodyFocus(field, event.currentTarget); }} />
      : field.kind === 'title'
        ? <textarea {...common} rows={Math.min(4, Math.max(2, (content[field.key] ?? '').split('\n').length))} maxLength={WELCOME_MAX_LINE} />
        : <input {...common} type={field.kind === 'url' ? 'url' : field.kind === 'email' ? 'email' : 'text'} maxLength={field.kind === 'url' ? undefined : WELCOME_MAX_LINE} />}
    {(problem || field.hint) && <small id={`${id}-note`} className={problem ? 'qa-welcome-problem' : 'qa-mail-muted'}>{problem || field.hint}</small>}
    {field.photos && <PhotoMarkList text={content[field.key] ?? ''} onChange={value => onChange(field.key, value)} field={field.label} />}
  </>;
}

/** 미리보기 안에서만 쓰는 모양. 사진을 끄는 동안 놓을 자리(data-qs-gap)를 점선 칸으로 보여 준다. */
const WELCOME_EDIT_CSS = `
:host { all: initial; display: block; }
.qs-mail { font-family: inherit; }
.qs-mail [data-qs-gap] { height: 0; }
.qs-mail.qs-dragging [data-qs-gap] { height: 18px; margin: 3px 0; border: 2px dashed #8b6cff; border-radius: 8px; background: rgba(139,108,255,.06); box-sizing: border-box; }
.qs-mail [data-qs-gap].qs-over { background: rgba(139,108,255,.32); }
.qs-mail img[data-qs-photo] { cursor: grab; }
.qs-mail img[data-qs-photo].qs-over { outline: 3px solid #8b6cff; outline-offset: 2px; }
`;

/**
 * 서버가 그린 가입 안내 메일 HTML을 shadow DOM에 넣는다. iframe(sandbox)은 안에 끌어다 놓기를 달 수 없어서 바꿨다.
 * 스크립트·외부 틀·on* 속성은 지우고 링크는 누르지 못하게 막아 sandbox와 같은 안전을 지킨다.
 * 사진(data-qs-photo)은 끌 수 있고, 놓을 자리(data-qs-gap)나 다른 사진 위에 놓으면 onDrop이 불린다.
 */
function WelcomeMailSurface({ html, narrow, onDrop }: {
  html: string; narrow: boolean; onDrop: (source: PhotoDragSource, target: PhotoDropTarget) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const dropRef = useRef(onDrop);
  const dragging = usePhotoDragging();
  useEffect(() => { dropRef.current = onDrop; }, [onDrop]);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const root = el.shadowRoot ?? el.attachShadow({ mode: 'open' });
    const doc = new DOMParser().parseFromString(html, 'text/html');
    doc.querySelectorAll('script, iframe, object, embed, form, link, meta, base').forEach(node => node.remove());
    doc.querySelectorAll('*').forEach(node => {
      for (const attr of Array.from(node.attributes)) if (attr.name.startsWith('on')) node.removeAttribute(attr.name);
    });
    doc.querySelectorAll('img[data-qs-photo]').forEach(img => img.setAttribute('draggable', 'true'));
    const style = document.createElement('style');
    style.textContent = WELCOME_EDIT_CSS + Array.from(doc.head.querySelectorAll('style')).map(item => item.textContent ?? '').join('\n');
    const wrap = document.createElement('div');
    wrap.className = 'qs-mail';
    wrap.setAttribute('style', doc.body.getAttribute('style') ?? '');
    wrap.append(...Array.from(doc.body.childNodes).map(node => document.importNode(node, true)));
    root.replaceChildren(style, wrap);
  }, [html]);

  useEffect(() => {
    const root = host.current?.shadowRoot;
    root?.querySelector('.qs-mail')?.classList.toggle('qs-dragging', dragging);
  }, [dragging, html]);

  useEffect(() => {
    const el = host.current;
    const root = el?.shadowRoot ?? el?.attachShadow({ mode: 'open' });
    if (!root) return;
    const spot = (target: EventTarget | null) => target instanceof Element ? target.closest('[data-qs-gap], img[data-qs-photo]') : null;
    let over: Element | null = null;
    const clear = () => { over?.classList.remove('qs-over'); over = null; };
    const onStart = (event: Event) => {
      const e = event as globalThis.DragEvent;
      const img = e.target instanceof Element ? e.target.closest('img[data-qs-photo]') : null;
      const at = parseSpot(img?.getAttribute('data-qs-photo'));
      if (at && e.dataTransfer) startPhotoDrag(e.dataTransfer, { kind: 'mark', field: at.field, n: at.n });
    };
    const onOver = (event: Event) => {
      const e = event as globalThis.DragEvent;
      const place = spot(e.target);
      if (!place || !isPhotoDrag(e.dataTransfer)) return;
      e.preventDefault();
      if (over !== place) { clear(); over = place; place.classList.add('qs-over'); }
    };
    const onDropEvent = (event: Event) => {
      const e = event as globalThis.DragEvent;
      const place = spot(e.target);
      clear();
      const source = dropSource(e.dataTransfer);
      if (!place || !source) return;
      e.preventDefault();
      const gap = parseSpot(place.getAttribute('data-qs-gap'));
      const photo = parseSpot(place.getAttribute('data-qs-photo'));
      if (gap) dropRef.current(source, { kind: 'gap', field: gap.field, gap: gap.n });
      else if (photo) dropRef.current(source, { kind: 'photo', field: photo.field, n: photo.n });
    };
    const onClick = (event: Event) => { if (event.target instanceof Element && event.target.closest('a')) event.preventDefault(); };
    root.addEventListener('dragstart', onStart);
    root.addEventListener('dragover', onOver);
    root.addEventListener('dragleave', clear);
    root.addEventListener('drop', onDropEvent);
    root.addEventListener('dragend', clear);
    root.addEventListener('click', onClick);
    return () => {
      root.removeEventListener('dragstart', onStart);
      root.removeEventListener('dragover', onOver);
      root.removeEventListener('dragleave', clear);
      root.removeEventListener('drop', onDropEvent);
      root.removeEventListener('dragend', clear);
      root.removeEventListener('click', onClick);
    };
  }, []);

  return <div ref={host} role="document" aria-label="가입 안내 메일 미리보기" className={narrow ? 'qa-welcome-frame qa-welcome-frame-narrow' : 'qa-welcome-frame'} />;
}

/** 서버 렌더러가 그린 가입 안내 메일. 판(기본판 또는 이벤트 단계)은 위 고르기 칸으로 바꾼다. 이벤트 내용은 저장된 것으로 그린다. */
function WelcomePreviewFrame({ token, content, ready, events, edition, onEdition, onDrop }: {
  token: string; content: WelcomeContent; ready: boolean; events: MailEvent[]; edition: WelcomeEdition; onEdition: (edition: WelcomeEdition) => void;
  onDrop: (source: PhotoDragSource, target: PhotoDropTarget) => void;
}) {
  const [narrow, setNarrow] = useState(false);
  const [preview, setPreview] = useState<WelcomePreview | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!ready) return;
    const controller = new AbortController();
    // 칸을 고칠 때마다 부르지 않도록 입력이 잠깐 멈추면 서버 렌더러로 다시 그린다.
    const timer = window.setTimeout(() => {
      previewWelcomeMail(token, { content, edition }, controller.signal).then(value => { setPreview(value); setError(''); })
        .catch(cause => { if (!controller.signal.aborted) setError(message(cause, '미리보기를 만들지 못했어요.')); });
    }, 500);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [token, content, edition, ready, events]);

  return <section className="qa-mail-preview" aria-label="받는 사람이 보는 모양">
    <div className="qa-welcome-preview-bar">
      <select aria-label="미리볼 판" value={editionValue(edition)} onChange={event => onEdition(parseEdition(event.target.value))}>
        {editionOptions(events).map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
      </select>
      <label className="qa-mail-toggle"><input type="checkbox" checked={narrow} onChange={event => setNarrow(event.target.checked)} />휴대폰 너비</label>
    </div>
    <p className="qa-mail-help">사진을 끌어 다른 자리에 놓을 수 있어요. 끄는 동안 점선 칸이 놓을 자리예요. 다른 사진 위에 놓으면 한 줄로 나란히 놓여요. 보관함 사진도 여기로 끌어 올 수 있어요.</p>
    {!ready && <p className="qa-mail-help">빨간 안내가 있는 칸을 고치면 미리보기가 다시 나와요.</p>}
    {error && <p role="alert">{error}</p>}
    {preview ? <>
      <div className="qa-mail-preview-subject">{preview.subject}</div>
      <WelcomeMailSurface html={preview.html} narrow={narrow} onDrop={onDrop} />
    </> : !error && <p role="status">미리보기를 만들고 있어요…</p>}
  </section>;
}

/** 지금 누가 어떤 판을 받는지 한 줄로. 이벤트 목록으로 화면에서 바로 계산한다(서버 MailEvent.active와 같은 규칙). */
function editionRule(events: MailEvent[], now: number) {
  const active = activeEvent(events, now);
  const current = active
    ? `지금은 '${active.event.name}' ${active.phase + 1}단계(${active.event.phases[active.phase].name}) 안내가 붙어요.`
    : '지금은 진행 중인 이벤트가 없어 동의한 보호자도 기본판을 받아요.';
  return `마케팅 수신 동의 보호자는 진행 중인 이벤트가 있으면 그 안내가 붙은 광고판을 받아요. ${current} 동의 안 한 보호자는 늘 광고 없는 기본판이에요.`;
}

function EventTextField({ id, label, value, onChange, body = false, optional = false, hint, max }: {
  id: string; label: string; value: string; onChange: (value: string) => void; body?: boolean; optional?: boolean; hint?: string; max?: number;
}) {
  return <>
    <label className="qa-field-label" htmlFor={id}>{label}{optional ? ' (선택)' : ''}</label>
    {body
      ? <textarea id={id} rows={Math.min(8, Math.max(3, value.split('\n').length + 1))} maxLength={max ?? EVENT_MAX_BODY} value={value} onChange={event => onChange(event.target.value)} />
      : <input id={id} maxLength={max ?? EVENT_MAX_LINE} value={value} onChange={event => onChange(event.target.value)} />}
    {hint && <small className="qa-mail-muted">{hint}</small>}
    {body && <PhotoMarkList text={value} onChange={onChange} field={label} />}
  </>;
}

/** 이벤트 하나 만들기·고치기. 시각은 모두 서울 시각으로 쓴다. */
function MailEventForm({ token, id, initial, onDone, onCancel }: {
  token: string; id: string | null; initial: EventDraft; onDone: (saved: MailEvent) => void; onCancel: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (patch: Partial<EventDraft>) => setDraft(current => ({ ...current, ...patch }));
  const setPhase = (index: number, patch: Partial<PhaseDraft>) =>
    setDraft(current => ({ ...current, phases: current.phases.map((phase, i) => i === index ? { ...phase, ...patch } : phase) }));
  const setPrice = (index: number, row: number, patch: Partial<MailEventPrice>) =>
    setDraft(current => ({ ...current, phases: current.phases.map((phase, i) => i === index
      ? { ...phase, prices: phase.prices.map((item, r) => r === row ? { ...item, ...patch } : item) } : phase) }));
  const setPeriod = (index: number, row: number, patch: Partial<MailEventPeriod>) =>
    setDraft(current => ({ ...current, phases: current.phases.map((phase, i) => i === index
      ? { ...phase, periods: phase.periods.map((item, r) => r === row ? { ...item, ...patch } : item) } : phase) }));
  const setItem = (index: number, patch: Partial<MailEventScheduleItem>) =>
    setDraft(current => ({ ...current, schedule: current.schedule.map((item, i) => i === index ? { ...item, ...patch } : item) }));
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);

  const save = async () => {
    const problems = eventDraftProblems(draft);
    if (problems.length) { setError(problems.length > 1 ? `${problems[0]} 외 ${problems.length - 1}개` : problems[0]); return; }
    if (draft.enabled && !window.confirm('켜진 이벤트예요. 저장하면 기간 안에 가입하는 마케팅 동의 보호자 메일에 바로 반영돼요. 저장할까요?')) return;
    setBusy(true); setError('');
    try {
      const input = draftToInput(draft);
      onDone(id ? await updateMailEvent(token, id, input) : await createMailEvent(token, input));
    } catch (cause) { setError(message(cause, '이벤트를 저장하지 못했어요.')); } finally { setBusy(false); }
  };

  return <form className="qa-mail-form qa-event-form" noValidate onSubmit={event => { event.preventDefault(); void save(); }}>
    <h3>{id ? `이벤트 고치기 · ${initial.name}` : '새 이벤트'}</h3>
    <fieldset className="qa-welcome-section">
      <legend>기본 정보</legend>
      <EventTextField id="qa-event-name" label="이름" value={draft.name} onChange={name => set({ name })} hint="관리자 화면에서만 보여요." />
      <EventTextField id="qa-event-code" label="코드" value={draft.code} onChange={code => set({ code })} max={60}
        hint="영문 소문자, 숫자, -로 써요. 다른 이벤트와 겹치면 안 돼요. 예: winter-2027-1" />
      <div className="qa-event-period">
        <label>시작 (서울 시각)<input type="datetime-local" value={draft.startsAt} onChange={event => set({ startsAt: event.target.value })} /></label>
        <label>끝 (서울 시각, 이 시각부터 끝)<input type="datetime-local" value={draft.endsAt} onChange={event => set({ endsAt: event.target.value })} /></label>
      </div>
      <label className="qa-mail-toggle"><input type="checkbox" checked={draft.enabled} onChange={event => set({ enabled: event.target.checked })} />켜기 (기간 안이면 가입 안내 메일에 붙어요)</label>
    </fieldset>
    <fieldset className="qa-welcome-section">
      <legend>안내 블록 (광고)</legend>
      <p className="qa-mail-help">메일 가운데 하늘색 섹션이에요. 본문은 빈 줄로 문단을 나누고 **굵게**를 쓸 수 있어요. 본문, 맺음 본문, 단계 안내 문구에 [사진:키]를 쓰면 그 자리에 사진이 들어가요.</p>
      <EventTextField id="qa-event-eyebrow" label="머리 라벨" value={draft.eyebrow} onChange={eyebrow => set({ eyebrow })} optional />
      <EventTextField id="qa-event-title" label="제목" value={draft.title} onChange={title => set({ title })} body max={EVENT_MAX_LINE * 2} hint="한 줄이 말풍선 하나가 돼요. 왼쪽, 오른쪽 번갈아 놓여요." />
      <EventTextField id="qa-event-intro" label="본문" value={draft.intro} onChange={intro => set({ intro })} body optional />
      <p className="qa-field-label">목록 (선택, {EVENT_MAX_SCHEDULE}줄까지)</p>
      {draft.schedule.map((item, index) => <div key={index} className="qa-event-row">
        <input aria-label={`목록 ${index + 1} 이름`} className="qa-event-label" maxLength={10} value={item.label} placeholder="월" onChange={event => setItem(index, { label: event.target.value })} />
        <textarea aria-label={`목록 ${index + 1} 내용`} rows={2} maxLength={EVENT_MAX_LINE} value={item.text} onChange={event => setItem(index, { text: event.target.value })} />
        <button type="button" onClick={() => set({ schedule: draft.schedule.filter((_, i) => i !== index) })}>빼기</button>
      </div>)}
      {draft.schedule.length < EVENT_MAX_SCHEDULE && <button type="button" className="qa-event-add" onClick={() => set({ schedule: [...draft.schedule, { label: '', text: '' }] })}>목록 줄 더하기</button>}
      <EventTextField id="qa-event-outro" label="맺음 본문" value={draft.outro} onChange={outro => set({ outro })} body optional hint="첫 문단은 목록 아래 안내 글이 되고, 나머지는 큐돌이 그림 아래 흰 카드에 들어가요. 카드의 첫 문단은 크게 나와요." />
      <PhotoSlotSelect id="qa-event-icon" label="제목 아래 사진" value={draft.icon} onChange={icon => set({ icon })}
        defaultLabel="없음" extra={EVENT_ICONS} allowNone={false} note="올린 사진은 흰 액자에 넣어 가로 420px까지 보여요." />
      <PhotoShelf title="블록 본문에 사진 넣기" />
    </fieldset>
    <fieldset className="qa-welcome-section">
      <legend>단계</legend>
      <p className="qa-mail-help">시작 시각 순서로 써요. 끝을 비우면 다음 단계 시작(마지막 단계면 이벤트 끝)까지예요. 버튼 글자와 링크를 비우면 버튼 없이 나가요.</p>
      <p className="qa-mail-help">단계 안내는 노란 카드로 나가요. 안내 문구의 첫 문단이 큰 제목이 되고 **굵게**는 크게 보라색으로 나와요. 그 아래 흰 카드에 가격표(정가에 줄을 긋고 판매가), 구분선, 기간(날짜는 빨간 글씨)이 들어가요. 안내 문구의 나머지 문단은 흰 카드 아래 가운데 작은 글이 되고, 그다음 버튼이 와요. 가격표와 기간을 비우면 그 부분은 빠져요.</p>
      <div className="qa-table-wrap"><table className="qa-accounts-table qa-event-phases">
        <thead><tr><th scope="col">#</th><th scope="col">이름</th><th scope="col">시작 / 끝 (서울)</th><th scope="col">안내 문구</th><th scope="col">버튼 글자 / 링크</th><th scope="col"><span className="qa-sr-only">빼기</span></th></tr></thead>
        <tbody>{draft.phases.map((phase, index) => <Fragment key={index}><tr>
          <td rowSpan={2}>{index + 1}</td>
          <td><input aria-label={`${index + 1}단계 이름`} maxLength={EVENT_MAX_LINE} value={phase.name} onChange={event => setPhase(index, { name: event.target.value })} /></td>
          <td>
            <input type="datetime-local" aria-label={`${index + 1}단계 시작`} value={phase.startsAt} onChange={event => setPhase(index, { startsAt: event.target.value })} />
            <input type="datetime-local" aria-label={`${index + 1}단계 끝 (선택)`} value={phase.endsAt} onChange={event => setPhase(index, { endsAt: event.target.value })} />
          </td>
          <td><textarea aria-label={`${index + 1}단계 안내 문구`} rows={4} maxLength={EVENT_MAX_BODY} value={phase.notice} onChange={event => setPhase(index, { notice: event.target.value })} /></td>
          <td>
            <input aria-label={`${index + 1}단계 버튼 글자`} maxLength={EVENT_MAX_LINE} placeholder="버튼 없음" value={phase.buttonLabel} onChange={event => setPhase(index, { buttonLabel: event.target.value })} />
            <input type="url" aria-label={`${index + 1}단계 버튼 링크`} placeholder="https://" value={phase.buttonUrl} onChange={event => setPhase(index, { buttonUrl: event.target.value })} />
          </td>
          <td rowSpan={2}><button type="button" disabled={draft.phases.length === 1} onClick={() => set({ phases: draft.phases.filter((_, i) => i !== index) })}>빼기</button></td>
        </tr>
        <tr className="qa-event-phase-extra"><td colSpan={4}>
          <label className="qa-field-label" htmlFor={`qa-event-phase-${index}-badge`}>{index + 1}단계 강조 문구 (선택)</label>
          <input id={`qa-event-phase-${index}-badge`} maxLength={EVENT_MAX_LINE} placeholder="1월 3일까지 사전 신청하면 최대 10,000원 할인!" value={phase.badge}
            onChange={event => setPhase(index, { badge: event.target.value.replace(/[\r\n]+/g, ' ') })} />
          <small className="qa-mail-muted">인사 본문 아래 분홍 강조 한 줄로 나가요. 비우면 안 나와요.</small>
          <p className="qa-field-label">가격표 (선택, {EVENT_MAX_ROWS}줄까지)</p>
          {phase.prices.map((row, r) => <div key={r} className="qa-event-row">
            <input aria-label={`${index + 1}단계 가격표 ${r + 1} 상품 이름`} maxLength={EVENT_MAX_PRICE_CELL} placeholder="상품 이름" value={row.name} onChange={event => setPrice(index, r, { name: event.target.value })} />
            <input aria-label={`${index + 1}단계 가격표 ${r + 1} 할인 문구`} maxLength={EVENT_MAX_PRICE_CELL} placeholder="할인 문구 (선택)" value={row.discount} onChange={event => setPrice(index, r, { discount: event.target.value })} />
            <input aria-label={`${index + 1}단계 가격표 ${r + 1} 정가`} maxLength={EVENT_MAX_PRICE_CELL} placeholder="정가 (선택)" value={row.list} onChange={event => setPrice(index, r, { list: event.target.value })} />
            <input aria-label={`${index + 1}단계 가격표 ${r + 1} 판매가`} maxLength={EVENT_MAX_PRICE_CELL} placeholder="판매가" value={row.sale} onChange={event => setPrice(index, r, { sale: event.target.value })} />
            <button type="button" onClick={() => setPhase(index, { prices: phase.prices.filter((_, i) => i !== r) })}>빼기</button>
          </div>)}
          {phase.prices.length < EVENT_MAX_ROWS && <button type="button" className="qa-event-add"
            onClick={() => setPhase(index, { prices: [...phase.prices, emptyPrice()] })}>가격표 줄 더하기</button>}
          <p className="qa-field-label">기간 (선택, {EVENT_MAX_ROWS}줄까지)</p>
          {phase.periods.map((row, r) => <div key={r} className="qa-event-row">
            <input aria-label={`${index + 1}단계 기간 ${r + 1} 이름`} maxLength={EVENT_MAX_PERIOD_CELL} placeholder="이름 (예: 사전 신청 기간)" value={row.label} onChange={event => setPeriod(index, r, { label: event.target.value })} />
            <input aria-label={`${index + 1}단계 기간 ${r + 1} 날짜`} maxLength={EVENT_MAX_PERIOD_CELL} placeholder="날짜 (예: 12월 28일~1월 3일)" value={row.value} onChange={event => setPeriod(index, r, { value: event.target.value })} />
            <button type="button" onClick={() => setPhase(index, { periods: phase.periods.filter((_, i) => i !== r) })}>빼기</button>
          </div>)}
          {phase.periods.length < EVENT_MAX_ROWS && <button type="button" className="qa-event-add"
            onClick={() => setPhase(index, { periods: [...phase.periods, emptyPeriod()] })}>기간 줄 더하기</button>}
        </td></tr></Fragment>)}</tbody>
      </table></div>
      {draft.phases.length < EVENT_MAX_PHASES && <button type="button" className="qa-event-add"
        onClick={() => set({ phases: [...draft.phases, emptyPhase(draft.phases.at(-1)?.startsAt ?? draft.startsAt)] })}>단계 더하기</button>}
    </fieldset>
    {error && <p role="alert">{error}</p>}
    <div className="qa-mail-actions">
      <button type="button" disabled={busy} onClick={() => { if (!dirty || window.confirm('고친 내용을 버릴까요?')) onCancel(); }}>닫기</button>
      <button type="submit" className="qa-primary" disabled={busy || (!!id && !dirty)}>{id ? '저장' : '만들기'}</button>
    </div>
  </form>;
}

/** 메일 이벤트 목록. 켜고 끄기는 바로 저장된다. 고치기와 복사는 아래 편집 칸을 연다. */
function MailEventPanel({ token, events, now, onSaved }: {
  token: string; events: MailEvent[]; now: number; onSaved: (event: MailEvent, note: string) => void;
}) {
  const [editing, setEditing] = useState<{ id: string | null; draft: EventDraft; key: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const open = (id: string | null, draft: EventDraft) => {
    if (editing && !window.confirm('편집 중인 이벤트를 닫고 새로 열까요? 저장하지 않은 내용은 사라져요.')) return;
    setEditing({ id, draft, key: Date.now() }); setError(''); setNotice('');
  };
  const toggle = async (event: MailEvent) => {
    const next = !event.enabled;
    if (!window.confirm(next
      ? `'${event.name}'을(를) 켤까요? 기간 안이면 지금부터 가입하는 마케팅 동의 보호자 메일에 붙어요.`
      : `'${event.name}'을(를) 끌까요? 지금부터 가입 안내 메일에 붙지 않아요.`)) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const saved = await setMailEventEnabled(token, event.id, next);
      onSaved(saved, `'${saved.name}'을(를) ${saved.enabled ? '켰어요' : '껐어요'}.`);
    } catch (cause) { setError(message(cause, '이벤트를 바꾸지 못했어요.')); } finally { setBusy(false); }
  };

  return <section className="qa-event-panel">
    <div className="qa-section-heading"><h2>메일 이벤트</h2><button type="button" onClick={() => open(null, emptyDraft())}>새 이벤트</button></div>
    <p className="qa-mail-help">가입 안내 메일에 붙는 이벤트 안내예요. 다음 이벤트도 여기서 새로 만들거나 복사해서 쓰면 돼요. 진행 중인 이벤트가 여럿이면 시작이 가장 늦은 이벤트가 붙어요.</p>
    {error && <p role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {!events.length ? <p>아직 이벤트가 없어요.</p> : <div className="qa-table-wrap"><table className="qa-accounts-table">
      <thead><tr><th scope="col">이름</th><th scope="col">기간 (서울)</th><th scope="col">단계</th><th scope="col">지금</th><th scope="col">켜기</th><th scope="col">편집</th></tr></thead>
      <tbody>{events.map(event => <tr key={event.id}>
        <td>{event.name}<small>{event.code}</small></td>
        <td>{formatSeoul(event.startsAt)}<br />~ {formatSeoul(event.endsAt)}</td>
        <td>{event.phases.map((phase, index) => <small key={index}>{index + 1}. {phase.name} · {formatSeoul(phase.startsAt)}{phase.buttonUrl ? '' : ' · 버튼 없음'}</small>)}</td>
        <td>{eventStatus(event, now)}</td>
        <td><label className="qa-mail-toggle"><input type="checkbox" aria-label={`${event.name} 켜기`} checked={event.enabled} disabled={busy} onChange={() => void toggle(event)} /></label></td>
        <td className="qa-event-actions">
          <button type="button" onClick={() => open(event.id, draftFromEvent(event))}>고치기</button>
          <button type="button" onClick={() => open(null, copyDraft(event))}>복사</button>
        </td>
      </tr>)}</tbody>
    </table></div>}
    {editing && <MailEventForm key={editing.key} token={token} id={editing.id} initial={editing.draft} onCancel={() => setEditing(null)}
      onDone={saved => { setEditing(null); onSaved(saved, `'${saved.name}' 이벤트를 저장했어요. 위 미리보기에서 확인해 보세요.`); }} />}
  </section>;
}

function WelcomeEditor({ token, teamAddress }: { token: string; teamAddress: string | null }) {
  const [template, setTemplate] = useState<WelcomeTemplate | null>(null);
  const [content, setContent] = useState<WelcomeContent | null>(null);
  const [events, setEvents] = useState<MailEvent[]>([]);
  const [edition, setEdition] = useState<WelcomeEdition>({ kind: 'BASIC' });
  const [enabled, setEnabled] = useState(false);
  const [target, setTarget] = useState<TestTarget>('ME');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [eventNote, setEventNote] = useState('');
  const [tried, setTried] = useState(false);
  // 사진 보관함의 '본문에 넣기'가 들어갈 칸. 마지막으로 누른 본문 칸이고 커서 자리는 그 칸에서 읽는다.
  const [bodyTarget, setBodyTarget] = useState<{ key: WelcomeTextKey; label: string } | null>(null);
  const bodyArea = useRef<HTMLTextAreaElement | null>(null);
  // 상태 글자(진행 중, 끝남)를 계산하는 기준 시각. 불러올 때와 이벤트를 저장할 때 새로 잡는다.
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([fetchWelcomeTemplate(token, controller.signal), listMailEvents(token, controller.signal)]).then(([value, list]) => {
      setTemplate(value); setContent(value.content); setEnabled(value.enabled); setEvents(list);
      // 처음에는 지금 동의 보호자가 받는 판을 보여 준다.
      const at = Date.now();
      setNow(at);
      const active = activeEvent(list, at);
      setEdition(active ? { kind: 'EVENT', eventId: active.event.id, phase: active.phase } : { kind: 'BASIC' });
    }).catch(cause => { if (!controller.signal.aborted) setError(message(cause, '가입 안내 메일을 불러오지 못했어요.')); });
    return () => controller.abort();
  }, [token]);

  const problems = useMemo(() => content ? welcomeProblems(content) : [], [content]);
  if (!template || !content) return error ? <p role="alert">{error}</p> : <p role="status">불러오고 있어요…</p>;

  const dirty = !sameWelcome(content, template.content) || enabled !== template.enabled;
  const isDefault = sameWelcome(content, template.defaults);
  const editionLabel = editionOptions(events).find(item => item.value === editionValue(edition))?.label ?? '기본판';
  const change = (key: WelcomeTextKey, value: string) => setContent(current => current && { ...current, [key]: value });
  const focusBody = (field: WelcomeFieldDef, area: HTMLTextAreaElement) => {
    bodyArea.current = area;
    const section = WELCOME_SECTIONS.find(item => item.fields.includes(field));
    setBodyTarget({ key: field.key, label: section ? `${section.title} · ${field.label}` : field.label });
  };
  const putPhoto = (token: string) => {
    if (!bodyTarget) return;
    const area = bodyArea.current;
    const value = content[bodyTarget.key] ?? '';
    const next = insertPhoto(value, area?.selectionStart ?? value.length, area?.selectionEnd ?? value.length, token);
    change(bodyTarget.key, next.text);
    requestAnimationFrame(() => { area?.focus(); area?.setSelectionRange(next.caret, next.caret); });
  };
  // 미리보기에서 사진을 끌어 놓으면 사진 받는 칸들 글을 한꺼번에 고친다. 다른 칸으로 옮기면 두 칸이 같이 바뀐다.
  const dropPhoto = (source: PhotoDragSource, target: PhotoDropTarget) => setContent(current => {
    if (!current) return current;
    const texts = Object.fromEntries(WELCOME_PHOTO_KEYS.map(key => [key, current[key] ?? '']));
    const changed = applyPhotoDrop(texts, source, target);
    return Object.keys(changed).length ? { ...current, ...changed } : current;
  });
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
  const test = async () => {
    setError(''); setNotice('');
    if (blocked()) return;
    setBusy(true);
    try {
      const result = await sendWelcomeTestMail(token, { content, edition, target });
      setNotice(`${result.sentTo}로 시험 메일(${editionLabel})을 보냈어요. 저장하지 않은 문구로 보냈어요.`);
    } catch (cause) { setError(message(cause, '시험 메일을 보내지 못했어요.')); } finally { setBusy(false); }
  };
  const reset = () => {
    if (!window.confirm('모든 칸을 시안 문구로 되돌릴까요? 저장을 눌러야 실제로 바뀌어요.')) return;
    setContent(template.defaults); setTried(false); setError(''); setNotice('시안 문구로 되돌렸어요. 저장을 눌러야 적용돼요.');
  };
  const eventSaved = (saved: MailEvent, note: string) => {
    setEvents(current => {
      const rest = current.filter(item => item.id !== saved.id);
      return [...rest, saved].sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt) || Date.parse(b.createdAt) - Date.parse(a.createdAt));
    });
    setEventNote(note);
    setNow(Date.now());
  };

  return <>
    <div className="qa-mail-grid">
      <form className="qa-mail-form" noValidate onSubmit={event => { event.preventDefault(); void save(); }}>
        <p className="qa-mail-help">새로 가입한 보호자께 가입 직후 한 번 자동으로 나가요. 선생님·기관 관리자 계정에는 나가지 않아요.</p>
        <p className="qa-mail-help">디자인 틀은 고정이에요. 문구는 모두 고칠 수 있고 그림 자리는 시안 그림, 숨기기, 올린 사진 중에 골라요. 본문은 빈 줄로 문단을 나누고, **굵게**로 감싸면 보라색 굵은 글씨가 돼요. {NAME_TOKEN}은 받는 분 이름으로 바뀌어요.</p>
        <p className="qa-mail-help">섹션마다 있는 "추가 칸"에 글이나 사진을 넣으면 그 섹션 아래에 나와요. 비워 두면 아무것도 안 나와요. 사진을 넣을 칸을 한 번 누른 뒤 아래 보관함에서 "본문에 넣기"를 누르면 그 칸 커서 자리에 들어가요.</p>
        <PhotoShelf title="사진 올리기와 넣기" onInsert={bodyTarget ? putPhoto : undefined} target={bodyTarget?.label ?? ''} />
        <p className="qa-mail-help">{editionRule(events, now)} 이벤트 안내는 아래 메일 이벤트에서 고쳐요.</p>
        <label className="qa-mail-toggle"><input type="checkbox" checked={enabled} onChange={event => setEnabled(event.target.checked)} />가입하면 자동으로 보내기</label>
        {WELCOME_SECTIONS.map(section => <fieldset key={section.title} className="qa-welcome-section">
          <legend>{section.title}</legend>
          {section.help && <p className="qa-mail-help">{section.help}</p>}
          {section.fields.map(field => <WelcomeField key={field.key} field={field} content={content} onChange={change} onBodyFocus={focusBody}
            showProblem={tried || welcomeFieldProblem(field, content) !== '채워 주세요.'} />)}
        </fieldset>)}
        {error && <p role="alert">{error}</p>}
        <p role="status">{notice}</p>
        <TestTargetPicker name="welcome-test-target" target={target} teamAddress={teamAddress} onChange={setTarget} />
        <div className="qa-mail-actions qa-welcome-test">
          <button type="button" disabled={busy} onClick={() => void test()}>시험 메일 보내기 ({editionLabel})</button>
        </div>
        <div className="qa-mail-actions qa-welcome-actions">
          <button type="button" disabled={busy || isDefault} onClick={reset}>시안 문구로 되돌리기</button>
          <button type="submit" className="qa-primary" disabled={busy || !dirty}>저장</button>
        </div>
        <small className="qa-mail-muted">{dirty ? '저장하지 않은 수정이 있어요.' : template.updatedAt ? `마지막 저장 ${date(template.updatedAt)}` : '아직 저장한 적이 없어요. 지금은 시안 문구로 나가요.'}</small>
      </form>
      <WelcomePreviewFrame token={token} content={content} ready={!problems.length} events={events} edition={edition} onEdition={setEdition}
        onDrop={dropPhoto} />
    </div>
    {eventNote && <p role="status" className="qa-mail-reuse-note">{eventNote}</p>}
    <MailEventPanel token={token} events={events} now={now} onSaved={eventSaved} />
  </>;
}

function MailWorkspace({ token }: { token: string }) {
  const [tab, setTab] = useState<'campaign' | 'welcome' | 'system' | 'notice' | 'log'>('campaign');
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

  return <MailPhotoProvider token={token}>
    <div className="qa-mail-tabs" role="group" aria-label="메일 종류">
      <button aria-pressed={tab === 'campaign'} onClick={() => setTab('campaign')}>홍보·안내 메일</button>
      <button aria-pressed={tab === 'welcome'} onClick={() => setTab('welcome')}>가입 안내 메일</button>
      <button aria-pressed={tab === 'system'} onClick={() => setTab('system')}>자동 메일</button>
      <button aria-pressed={tab === 'notice'} onClick={() => setTab('notice')}>앱 알림</button>
      <button aria-pressed={tab === 'log'} onClick={() => setTab('log')}>보낸 메일 기록</button>
    </div>
    {tab === 'log' ? <MailSendLogPanel token={token} /> : tab === 'notice' ? <AppNoticePanel token={token} /> : <>
    {error && <p role="alert">{error}</p>}
    {counts && !counts.mailEnabled && <p role="alert">이 서버는 메일 설정이 없어 보낼 수 없어요.</p>}
    {tab === 'welcome' ? <WelcomeEditor token={token} teamAddress={counts?.teamAddress ?? null} />
      : tab === 'system' ? <SystemMailPanel token={token} teamAddress={counts?.teamAddress ?? null} />
      : counts && <>
        <div ref={composerRef}>
          {reuseNote && <p role="status" className="qa-mail-reuse-note">{reuseNote}</p>}
          <CampaignComposer token={token} counts={counts} letter={letter} onSent={refresh}
            onLetter={(next, loaded) => { setLetter(next); if (loaded || (!next.subject && !next.body)) setReuseNote(''); }} />
        </div>
        <CampaignHistory token={token} version={version} onReuse={reuse} />
      </>}
    </>}
  </MailPhotoProvider>;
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
