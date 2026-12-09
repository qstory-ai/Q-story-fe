import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import QRCode from 'qrcode';

import { messageForError } from '@/shared/api';
import { webOrigin } from '@/shared/config';
import { listClassStudents, useAuth } from '@/entities/auth';
import {
  getStoryCompletion, listPrintableReports, issuePrintedReportLink, printedReportPath,
  type StoryCompletionDetail,
} from '@/entities/story-completion';
import { listStories } from '@/entities/story';
import { loadReadingActivities } from '@/widgets/session-report';
import {
  formatPrintDate, parsePrintIds, printSummary, printActivity, printDateKey, latestPerStudent,
  type PrintActivity, type PrintSummary,
} from '../model/report-print';

type Sheet = {
  detail: StoryCompletionDetail;
  storyTitle: string;
  childName: string;
  summary: PrintSummary;
  activities: PrintActivity[];
  claim: { link: string; qr: string } | null;
};
type Failure = { id: string; name: string; message: string };
type LoadState = { status: 'loading' } | { status: 'error'; message: string } |
  { status: 'ready'; sheets: Sheet[]; failures: Failure[]; withoutRecords: string[] };

function fitSummary(summary: PrintSummary, hasActivities: boolean): PrintSummary {
  return hasActivities ? { ...summary, dialogue: summary.dialogue.slice(0, 2), highlights: summary.highlights.slice(0, 1) } : summary;
}

/** Explicit preview before printing: select the event date and students, and resolve missing QR codes. */
export function ReportPrintPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { state } = useAuth();
  const token = state.status === 'authenticated' ? state.token : null;
  const role = state.status === 'authenticated' ? state.user.role : null;
  const ids = params.get('ids');
  const classId = params.get('classId');
  const bulk = Boolean(classId && !ids);
  const [date, setDate] = useState(printDateKey);
  const native = Capacitor.isNativePlatform();
  const [load, setLoad] = useState<LoadState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [printing, setPrinting] = useState(false);

  useEffect(() => {
    if (state.status === 'loading') return;
    if (!token || !role) {
      navigate('/?flow=sign-in&next=' + encodeURIComponent('/print/reports?' + params.toString()), { replace: true });
      return;
    }
    const controller = new AbortController();
    const options = { signal: controller.signal };
    const isTeacher = role === 'TUTOR' || role === 'DIRECTOR';
    void (async () => {
      const items = bulk && classId ? latestPerStudent(await listPrintableReports(token, classId, date, options)) : [];
      const roster = bulk && classId ? await listClassStudents(token, classId, undefined, options) : [];
      const completionIds = bulk ? items.map((item) => item.id) : parsePrintIds(ids);
      const recorded = new Set(items.map((item) => item.tutorStudentId));
      const withoutRecords = roster.filter((student) => !student.endedAt && !student.graduatedAt && !recorded.has(student.id)).map((student) => student.name);
      const titles = new Map((await listStories(options)).map((story) => [story.storyId, story.title]));
      const sheets: Sheet[] = [];
      const failures: Failure[] = [];
      // Prepare a few sheets together without flooding the API during a large UT.
      for (let offset = 0; offset < completionIds.length; offset += 4) {
        const batch = await Promise.all(completionIds.slice(offset, offset + 4).map(async (id): Promise<Sheet | null> => {
          if (controller.signal.aborted) return null;
          let name = items.find((item) => item.id === id)?.studentNames.join(', ') || '선택한 리포트';
          try {
            const detail = await getStoryCompletion(token, id, options);
            // An activity or QR failure must be visible before a report is handed out.
            const activities = await loadReadingActivities(token, role, detail, controller.signal);
            let claim: Sheet['claim'] = null;
            if (isTeacher && detail.sessionKind === 'TUTOR' && detail.tutorStudentId) {
              const issued = await issuePrintedReportLink(token, id, options);
              name = issued.childName;
              const link = webOrigin() + printedReportPath(issued.token);
              claim = { link, qr: await QRCode.toDataURL(link, { width: 360, margin: 4, errorCorrectionLevel: 'M' }) };
            } else {
              name = (detail.linkedChildren ?? []).map((child) => child.name).join(', ') || detail.className || '우리 아이';
            }
            return { detail, childName: name, storyTitle: titles.get(detail.storyId) ?? '오늘 읽은 이야기',
              summary: fitSummary(printSummary(detail), activities.length > 0), claim,
              activities: activities.map((activity) => printActivity(detail.sessionKind === 'CLASS' ? activity : { ...activity, learnerName: undefined }, activities.length > 2)),
            };
          } catch (failure: unknown) {
            if (controller.signal.aborted) return null;
            failures.push({ id, name, message: messageForError(failure, '리포트 또는 QR을 준비하지 못했어요.') });
            return null;
          }
        }));
        if (controller.signal.aborted) return;
        sheets.push(...batch.filter((sheet): sheet is Sheet => sheet !== null));
      }
      if (!controller.signal.aborted) {
        setSelected(sheets.map((sheet) => sheet.detail.id));
        setLoad({ status: 'ready', sheets, failures, withoutRecords });
      }
    })().catch((failure: unknown) => {
      if (!controller.signal.aborted) setLoad({ status: 'error', message: messageForError(failure, '인쇄할 리포트를 불러오지 못했어요.') });
    });
    return () => controller.abort();
  }, [state.status, token, role, ids, classId, bulk, date, attempt, navigate, params]);

  const canPrint = load.status === 'ready' && load.failures.length === 0 && selected.length > 0;
  const retry = () => { setLoad({ status: 'loading' }); setAttempt((value) => value + 1); };
  const toggle = (id: string) => setSelected((values) => values.includes(id) ? values.filter((value) => value !== id) : [...values, id]);
  async function print() {
    if (!canPrint || printing) return;
    setPrinting(true);
    try {
      await document.fonts.ready;
      await Promise.all(Array.from(document.querySelectorAll<HTMLImageElement>('.rp-sheet img')).map((img) => img.decode()));
      window.print();
    } catch {
      setLoad({ status: 'error', message: '인쇄용 이미지를 준비하지 못했어요. 다시 준비해 주세요.' });
    } finally { setPrinting(false); }
  }
  return (
    <div className={'rp-root' + (canPrint ? '' : ' rp-blocked')}>
      <style>{PRINT_CSS}</style>
      <div className="rp-toolbar">
        <button type="button" className="rp-button rp-ghost" onClick={() => window.history.length > 1 ? navigate(-1) : navigate('/')}>
          돌아가기
        </button>
        {bulk && <label className="rp-date">체험 날짜 (한국 시간)
          <input type="date" value={date} max={printDateKey()} onChange={(event) => {
            if (event.target.value) { setLoad({ status: 'loading' }); setDate(event.target.value); }
          }} />
        </label>}
        <div className="rp-toolbar-text">
          {native ? '앱에서는 인쇄창을 열 수 없어요. 웹 브라우저에서 이 리포트를 열어 주세요.' : '이름과 QR 준비 상태를 확인한 뒤 인쇄해 주세요.'}
        </div>
        {!native && <button type="button" className="rp-button" disabled={!canPrint || printing} onClick={() => { void print(); }}>
          {printing ? '인쇄 준비 중…' : '선택한 ' + selected.length + '장 인쇄 · PDF 저장'}
        </button>}
      </div>
      {load.status === 'loading' && <p className="rp-state" role="status">리포트와 개인 QR을 준비하고 있어요…</p>}
      {load.status === 'error' && <div className="rp-state" role="alert"><p>{load.message}</p><button className="rp-button" onClick={retry}>다시 준비하기</button></div>}
      {load.status === 'ready' && <>
        <section className="rp-checklist" aria-label="인쇄할 학생 확인">
          <h1>인쇄할 리포트 확인</h1>
          <p>{bulk ? '학생마다 선택한 날짜의 가장 최근 회차를 준비했어요. ' : ''}준비 {load.sheets.length}장 · 선택 {selected.length}장 · 실패 {load.failures.length}장</p>
          {load.sheets.length > 0 && <button className="rp-button rp-ghost" onClick={() => setSelected(selected.length === load.sheets.length ? [] : load.sheets.map((sheet) => sheet.detail.id))}>
            {selected.length === load.sheets.length ? '전체 선택 해제' : '전체 선택'}
          </button>}
          {load.sheets.map((sheet) => <label key={sheet.detail.id} className="rp-choice">
            <input type="checkbox" checked={selected.includes(sheet.detail.id)} onChange={() => toggle(sheet.detail.id)} />
            <span>{sheet.childName} · {sheet.storyTitle} · {formatPrintDate(sheet.detail.completedAt)}{sheet.claim ? ' · QR 준비 완료' : ''}</span>
          </label>)}
          {load.failures.length > 0 && <div role="alert">
            <p>아래 리포트를 준비하지 못했어요. 누락 없이 배부할 수 있도록 다시 준비한 뒤 인쇄해 주세요.</p>
            <ul>{load.failures.map((failure) => <li key={failure.id}>{failure.name}: {failure.message}</li>)}</ul>
            <button className="rp-button" onClick={retry}>실패한 리포트 다시 준비하기</button>
          </div>}
          {load.withoutRecords.length > 0 && <p className="rp-muted">이 날짜에 개별 기록이 없는 학생 (미참여 포함): {load.withoutRecords.join(', ')}</p>}
          {load.sheets.length === 0 && load.failures.length === 0 && <p>선택한 날짜에 인쇄할 개별 체험 기록이 없어요. 날짜와 학생의 체험 완료 상태를 확인해 주세요.</p>}
        </section>
        {load.sheets.filter((sheet) => selected.includes(sheet.detail.id)).map((sheet) => <PrintSheet key={sheet.detail.id} sheet={sheet} />)}
      </>}
    </div>
  );
}

function PrintSheet({ sheet }: { sheet: Sheet }) {
  const { detail, summary } = sheet;
  const where = [detail.organizationName, detail.className].filter(Boolean).join(' · ');
  const teacher = detail.tutorDisplayName ? `${detail.tutorDisplayName} 선생님` : null;
  const before = sheet.activities.filter((activity) => activity.phase === 'BEFORE');
  const after = sheet.activities.filter((activity) => activity.phase === 'AFTER');
  return (
    <article className="rp-sheet" aria-label={`${sheet.childName} 리포트`}>
      <header className="rp-head">
        <div>
          <p className="rp-brand">Q-Story 이야기 리포트</p>
          <h1 className="rp-title">{sheet.childName}의 오늘 이야기</h1>
          <p className="rp-meta">
            {[sheet.storyTitle, formatPrintDate(detail.completedAt), where || null, teacher].filter(Boolean).join(' · ')}
          </p>
        </div>
      </header>

      {summary.todayLine ? <p className="rp-lead">{summary.todayLine}</p> : null}
      {summary.analysisPending ? <p className="rp-muted">대화 분석을 아직 만드는 중이에요. 잠시 뒤 다시 인쇄하면 요약이 채워져요.</p> : null}

      {before.length > 0 ? (
        <section className="rp-section">
          <h2>읽기 전에 나눈 이야기</h2>
          {before.map((activity) => (
            <PrintActivityBlock key={activity.id} activity={activity} childName={sheet.childName} />
          ))}
        </section>
      ) : null}

      {summary.questionLine || summary.topics.length > 0 ? (
        <section className="rp-section">
          <h2>오늘 한 질문</h2>
          {summary.questionLine ? <p>{summary.questionLine}</p> : null}
          {summary.topics.length > 0 ? <p className="rp-muted">궁금해한 것: {summary.topics.join(', ')}</p> : null}
        </section>
      ) : null}

      {summary.highlights.length > 0 ? (
        <section className="rp-section">
          <h2>이야기 속에서 보인 생각</h2>
          {summary.highlights.map((item, index) => (
            <div key={index} className="rp-highlight">
              {item.title ? <p className="rp-strong">{item.title}</p> : null}
              <p>{item.body}</p>
            </div>
          ))}
        </section>
      ) : null}

      {summary.dialogue.length > 0 ? (
        <section className="rp-section">
          <h2>나눈 대화 몇 줄</h2>
          {summary.dialogue.map((line, index) => (
            <p key={index} className={line.who === 'CHILD' ? 'rp-line rp-child' : 'rp-line'}>
              <span className="rp-who">{line.who === 'CHILD' ? sheet.childName : '큐돌이'}</span>
              {line.text}
            </p>
          ))}
        </section>
      ) : null}

      {after.length > 0 ? (
        <section className="rp-section">
          <h2>읽은 뒤 활동</h2>
          {after.map((activity) => (
            <PrintActivityBlock key={activity.id} activity={activity} childName={sheet.childName} />
          ))}
        </section>
      ) : null}

      {summary.homeQuestion ? (
        <section className="rp-section">
          <h2>집에서 이렇게 물어봐 주세요</h2>
          <p className="rp-quote">{summary.homeQuestion}</p>
        </section>
      ) : null}

      {summary.teacherNote ? (
        <section className="rp-section">
          <h2>선생님 한마디</h2>
          <p>{summary.teacherNote}</p>
        </section>
      ) : null}

      {sheet.claim ? (
        <section className="rp-claim rr-block">
          <img src={sheet.claim.qr} alt={`${sheet.childName}의 이 회차 리포트 QR 코드`} className="rp-qr" />
          <div>
            <p className="rp-strong">우리 아이의 체험 이야기를 더 자세히 만나보세요</p>
            <p>QR을 찍고 가입·로그인하면 {sheet.childName}의 리포트를 다시 볼 수 있어요. 아이를 연결하면 이 동화도 집에서 무료로 함께 읽을 수 있어요.</p>
            <p className="rp-link">{sheet.claim.link}</p>
          </div>
        </section>
      ) : null}
    </article>
  );
}

function PrintActivityBlock({ activity, childName }: { activity: PrintActivity; childName: string }) {
  const child = activity.learnerName ?? childName;
  return (
    <div className="rp-activity">
      <p className="rp-strong">
        {activity.label}
        {activity.learnerName ? ` · ${activity.learnerName}` : ''}
        {activity.title ? <span className="rp-activity-title"> 「{activity.title}」</span> : null}
      </p>
      {activity.excerpt ? <p>{activity.excerpt}</p> : null}
      {activity.pairs.map((pair, index) => (
        <p key={index} className="rp-pair">
          {pair.question ? <span className="rp-muted">{pair.question} </span> : null}
          <span className="rp-who">{activity.answeredBy || child}</span>
          {pair.answer}
        </p>
      ))}
    </div>
  );
}

// 인쇄 전용 화면이라 앱 테마 대신 종이에 맞춘 고정 색을 쓴다(흰 종이·검은 글씨).
const PRINT_CSS = `
@page { size: A4; margin: 12mm; }
.rp-root { min-height: 100vh; background: #faf8fc; padding: 16px; box-sizing: border-box; color: #27222d;
  font-family: 'NanumSquareRound', Pretendard, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif; }
.rp-toolbar { max-width: 210mm; margin: 0 auto 16px; display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.rp-toolbar-text { flex: 1; min-width: 200px; font-size: 14px; color: #5a5062; }
.rp-button { border: 0; border-radius: 999px; padding: 10px 18px; font-size: 15px; font-weight: 700; cursor: pointer;
  background: #7550d3; color: #fff; }
.rp-button:not(.rp-ghost):hover:not(:disabled) { background: #6340c0; }
.rp-ghost:hover:not(:disabled) { background: #f5f1fd; }
.rp-ghost { background: transparent; color: #7550d3; border: 1px solid #7550d3; }
.rp-button:disabled { opacity: .5; cursor: not-allowed; }
.rp-checklist { max-width: 210mm; margin: 0 auto 20px; padding: 20px; box-sizing: border-box; background: #fff; border: 2px solid #f3f0f7; border-radius: 24px; }
.rp-checklist h1 { margin: 0; font-size: 20px; }
.rp-checklist p, .rp-checklist li { line-height: 1.6; }
.rp-choice { display: flex; align-items: center; gap: 10px; padding: 12px 0; cursor: pointer; }
.rp-choice input { width: 20px; height: 20px; flex: none; }
.rp-date { display: grid; gap: 4px; font-size: 13px; }
.rp-date input { font: inherit; padding: 8px; border: 1px solid #94889f; border-radius: 6px; }
.rp-state { max-width: 210mm; margin: 40px auto; text-align: center; font-size: 16px; }
.rp-sheet { width: 210mm; max-width: 100%; min-height: 297mm; margin: 0 auto 16px; background: #fff; box-sizing: border-box;
  padding: 14mm 14mm; box-shadow: 0 2px 10px rgba(39,34,45,.10); display: flex; flex-direction: column; gap: 3mm; }
.rp-head { border-bottom: 2px solid #7550d3; padding-bottom: 3mm; }
.rp-brand { margin: 0; font-size: 11pt; font-weight: 700; color: #7550d3; }
.rp-title { margin: 1mm 0; font-size: 18pt; line-height: 1.25; }
.rp-meta { margin: 0; font-size: 10.5pt; color: #5a5062; }
.rp-lead { margin: 0; font-size: 13pt; font-weight: 700; line-height: 1.5; }
.rp-section h2 { margin: 0 0 1.5mm; font-size: 11.5pt; color: #7550d3; }
.rp-section p { margin: 0 0 1mm; font-size: 10pt; line-height: 1.5; }
.rp-muted { color: #5a5062; font-size: 10pt; }
.rp-strong { font-weight: 700; }
.rp-highlight { margin-bottom: 2mm; }
.rp-line { padding: 1mm 3mm; border-left: 3px solid #97d2fd; }
.rp-child { border-left-color: #7550d3; }
.rp-who { font-weight: 700; margin-right: 2mm; }
.rp-activity { margin-bottom: 2mm; break-inside: avoid; }
.rp-activity-title { font-weight: 400; }
.rp-pair { padding-left: 3mm; border-left: 3px solid #e8e2ee; }
.rp-quote { font-size: 12pt !important; font-weight: 700; }
.rp-claim { margin-top: auto; display: flex; gap: 5mm; align-items: center; border: 1.5px dashed #7550d3; border-radius: 4mm;
  padding: 3mm; break-inside: avoid; }
.rp-claim p { margin: 0 0 1mm; font-size: 10pt; line-height: 1.5; }
.rp-qr { width: 28mm; height: 28mm; flex: none; }
.rp-link { font-size: 8.5pt !important; color: #5a5062; word-break: break-all; }
@media screen and (max-width: 820px) { .rp-sheet { min-height: 0; padding: 20px 16px; } }
@media print {
  html, body, #root { background: #fff !important; min-height: 0 !important; height: auto !important; }
  body * { visibility: hidden; }
  .rp-root, .rp-root * { visibility: visible; }
  .rp-root { position: absolute; left: 0; top: 0; width: 100%; padding: 0; background: none; min-height: 0; }
  .rp-toolbar, .rp-state, .rp-checklist, .rp-blocked .rp-sheet { display: none; }
  .rp-sheet { width: auto; min-height: 270mm; margin: 0; padding: 0; gap: 2mm; box-shadow: none; break-after: page; }
  .rp-section h2 { margin-bottom: 1mm; }
  .rp-section p { margin-bottom: .5mm; }
  .rp-activity { margin-bottom: 1mm; }
  .rp-line { padding-block: .7mm; }
  .rp-sheet:last-child { break-after: auto; }
}
`;
