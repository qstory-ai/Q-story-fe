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
import { kidAsset } from '@/shared/ui';
import { askedCount, formatMonthDay, loadReadingActivities, reportAsset } from '@/widgets/session-report';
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
  // 도서관처럼 계정 이름이 곧 기관 이름이면 같은 이름이 두 번 찍히지 않게 한 번만 쓴다.
  const host = [...new Set([detail.organizationName, detail.tutorDisplayName].map((name) => name?.trim()).filter(Boolean))].join(' · ');
  const before = sheet.activities.filter((activity) => activity.phase === 'BEFORE');
  const after = sheet.activities.filter((activity) => activity.phase === 'AFTER');
  const exited = detail.endStatus === 'EXITED';
  const asked = askedCount(detail.analysis, detail.analysis?.status === 'READY' ? (detail.analysis.questionSummary?.questions ?? 0) : 0);
  const minutes = typeof detail.durationSeconds === 'number' && detail.durationSeconds > 0 ? `${Math.max(1, Math.round(detail.durationSeconds / 60))}분` : '-';
  const chips = ['우리 아이 리포트', exited ? '중도 종료' : '본편 완료', ...(after.length > 0 ? ['독후 활동 완료'] : [])];
  const hasJourney = before.length > 0 || summary.dialogue.length > 0 || after.length > 0;
  const hasTalk = Boolean(summary.homeQuestion || summary.teacherNote);
  let no = 1;
  const next = () => String(no++).padStart(2, '0');
  return (
    <article className={sheet.activities.length > 0 ? 'rp-sheet rp-dense' : 'rp-sheet'} aria-label={`${sheet.childName} 리포트`}>
      <header className="rp-panel rp-head">
        <div className="rp-chips">
          {chips.map((chip, index) => <span key={chip} className={index === 0 ? 'rp-chip rp-chip-main' : 'rp-chip'}>{chip}</span>)}
          {/* 선생님이 한 번에 뽑아 나눠 주므로 장마다 오른쪽 위에 이름을 크게 둔다(UT 준비 12-29). */}
          <span className="rp-name-tag"><span className="rp-name-label">이름</span>{sheet.childName}</span>
          <span className="rp-brand">Q-Story</span>
        </div>
        <h1 className="rp-title">{sheet.childName}의 {formatMonthDay(detail.completedAt)} 독서 리포트</h1>
        <p className="rp-meta">
          {[sheet.storyTitle, formatPrintDate(detail.completedAt), where || null, teacher].filter(Boolean).join(' · ')}
        </p>
        {summary.todayLine ? (
          <div className="rp-banner"><span>한 줄 요약</span><p>{summary.todayLine}</p></div>
        ) : null}
        {summary.analysisPending ? <p className="rp-muted">대화 분석을 아직 만드는 중이에요. 잠시 뒤 다시 인쇄하면 요약이 채워져요.</p> : null}
      </header>

      <section className="rp-panel">
        <h2 className="rp-h2"><span className="rp-no">{next()}</span>오늘의 독서</h2>
        <div className="rp-metrics">
          <PrintMetric icon="metric-story.svg" label="동화 본편" value={exited ? '중도' : '완독'} tone="pink" />
          <PrintMetric icon="metric-question.svg" label="기록된 질문" value={`${asked}개`} tone="sky" />
          <PrintMetric icon="metric-activity.svg" label="독후 활동" value={`${after.length}개`} tone="green" />
          <PrintMetric icon="metric-time.svg" label="플레이 시간" value={minutes} tone="orange" />
        </div>
      </section>

      {hasJourney ? (
        <section className="rp-panel">
          <h2 className="rp-h2"><span className="rp-no">{next()}</span>아이의 독서 여정</h2>
          {before.length > 0 ? (
            <div className="rp-phase">
              <p className="rp-phase-label rp-before">읽기 전</p>
              {before.map((activity) => <PrintActivityBlock key={activity.id} activity={activity} childName={sheet.childName} />)}
            </div>
          ) : null}
          {summary.dialogue.length > 0 ? (
            <div className="rp-phase">
              <p className="rp-phase-label rp-during">읽는 중</p>
              <div className="rp-chat">
                {summary.dialogue.map((line, index) => line.who === 'CHILD' ? (
                  <p key={index} className="rp-bubble rp-bubble-child">“{line.text}”</p>
                ) : (
                  <div key={index} className="rp-qdori">
                    <img src={kidAsset('activity-author/qdori-avatar.png')} alt="" className="rp-avatar" />
                    <p className="rp-bubble">{line.text}</p>
                  </div>
                ))}
              </div>
              {summary.questionLine || summary.topics.length > 0 ? (
                <p className="rp-foot">→ {[summary.questionLine, summary.topics.length > 0 ? `궁금해한 것: ${summary.topics.join(', ')}` : null].filter(Boolean).join(' · ')}</p>
              ) : null}
            </div>
          ) : null}
          {after.length > 0 ? (
            <div className="rp-phase">
              <p className="rp-phase-label rp-after">읽은 뒤</p>
              <div className="rp-after-grid">{after.map((activity) => <PrintActivityBlock key={activity.id} activity={activity} childName={sheet.childName} />)}</div>
            </div>
          ) : null}
        </section>
      ) : null}

      <div className="rp-pair-row">
      {summary.highlights.length > 0 ? (
        <section className="rp-panel">
          <h2 className="rp-h2"><span className="rp-no">{next()}</span>큐돌이가 발견한 아이의 생각</h2>
          {summary.highlights.map((item, index) => (
            <div key={index} className="rp-obs">
              <span className="rp-obs-no">{String(index + 1).padStart(2, '0')}</span>
              <div>
                {item.title ? <p className="rp-strong">{item.title}</p> : null}
                <p className="rp-evidence">{item.body}</p>
              </div>
            </div>
          ))}
          <p className="rp-note">이번 독서에서 확인한 기록을 바탕으로 한 관찰이며, 발달·성격 평가가 아니에요.</p>
        </section>
      ) : null}

      {hasTalk ? (
        <section className="rp-panel">
          <h2 className="rp-h2"><span className="rp-no">{next()}</span>오늘 아이와 나눠볼 이야기</h2>
          {summary.homeQuestion ? (
            <div className="rp-talk">
              <span className="rp-chip rp-chip-soft">집에서 물어봐 주세요</span>
              <p className="rp-quote">“{summary.homeQuestion}”</p>
            </div>
          ) : null}
          {summary.teacherNote ? (
            <div className="rp-together">
              <span className="rp-chip rp-chip-yellow">선생님 한마디</span>
              <p>{summary.teacherNote}</p>
            </div>
          ) : null}
        </section>
      ) : null}
      </div>

      {sheet.claim ? (
        <section className="rp-claim rr-block">
          <img src={sheet.claim.qr} alt={`${sheet.childName}의 이 회차 리포트 QR 코드`} className="rp-qr" />
          <div>
            <p className="rp-strong">{sheet.childName}의 체험 기록 보기</p>
            <p>휴대폰 카메라로 QR을 찍어 주세요. Q-Story에 가입하거나 로그인한 뒤 아이를 연결하면, 오늘 동화를 읽으며 나눈 대화와 활동을 볼 수 있어요.</p>
            {host ? <p className="rp-claim-host">기관/선생님: {host}</p> : null}
            <p className="rp-link">{sheet.claim.link}</p>
          </div>
        </section>
      ) : null}
    </article>
  );
}

function PrintMetric({ icon, label, value, tone }: { icon: string; label: string; value: string; tone: 'pink' | 'sky' | 'green' | 'orange' }) {
  return (
    <div className={`rp-metric rp-${tone}`}>
      <p className="rp-metric-label"><span className="rp-metric-icon"><img src={reportAsset(icon)} alt="" /></span>{label}</p>
      <p className="rp-metric-value">{value}</p>
    </div>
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

// 인쇄 전용 화면. 웹 보호자 리포트(ReportDocument)의 색과 모양을 종이에 옮긴다.
// 배경색이 인쇄되도록 print-color-adjust: exact 를 건다(브라우저 인쇄창의 '배경 그래픽'을 꺼도 대부분 유지됨).
const PRINT_CSS = `
@page { size: A4; margin: 10mm; }
.rp-root { min-height: 100vh; background: #faf8fc; padding: 16px; box-sizing: border-box; color: #27222d;
  font-family: 'NanumSquareRound', Pretendard, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif; }
.rp-root * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.rp-toolbar { max-width: 210mm; margin: 0 auto 16px; display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.rp-toolbar-text { flex: 1; min-width: 200px; font-size: 14px; color: #5a5062; }
.rp-button { border: 0; border-radius: 999px; padding: 10px 18px; font-size: 15px; font-weight: 700; cursor: pointer;
  background: #7550d3; color: #fff; font-family: inherit; }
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
.rp-sheet { width: 210mm; max-width: 100%; min-height: 297mm; margin: 0 auto 16px; background: #faf8fc; box-sizing: border-box;
  padding: 10mm; box-shadow: 0 2px 10px rgba(39,34,45,.10); display: flex; flex-direction: column; gap: 2.5mm; }
.rp-sheet p { margin: 0; }
.rp-panel { background: #fff; border: 2px solid #f3f0f7; border-radius: 6mm; padding: 4mm 5mm; break-inside: avoid; }
.rp-chips { display: flex; align-items: center; gap: 1.5mm; flex-wrap: wrap; }
.rp-chip { display: inline-block; border-radius: 999px; padding: .6mm 2.6mm; font-size: 8.5pt; font-weight: 700; background: #f3f0f7; color: #5a5062; }
.rp-chip-main { background: #7550d3; color: #fff; }
.rp-chip-soft { background: #f5f1fd; color: #7550d3; }
.rp-chip-yellow { background: #ffd447; color: #fff; }
.rp-name-tag { margin-left: auto; display: inline-flex; align-items: center; gap: 1.5mm; border: 1.5px solid #7550d3; border-radius: 999px;
  padding: .6mm 3mm .6mm 1mm; font-size: 12pt; font-weight: 800; color: #27222d; background: #fff; }
.rp-name-label { border-radius: 999px; padding: .3mm 2mm; font-size: 8pt; font-weight: 700; color: #fff; background: #7550d3; }
.rp-brand { font-size: 9pt; font-weight: 800; color: #7550d3; }
.rp-title { margin: 2mm 0 1mm; font-size: 17pt; font-weight: 800; line-height: 1.25; }
.rp-meta { font-size: 9.5pt; color: #5a5062; }
.rp-banner { margin-top: 3mm; background: #7550d3; color: #fff; border-radius: 6mm; padding: 3mm 5mm; }
.rp-banner span { display: block; font-size: 8.5pt; opacity: .85; }
.rp-banner p { font-size: 12.5pt; font-weight: 800; line-height: 1.45; margin-top: .5mm; }
.rp-h2 { display: flex; align-items: center; gap: 2.2mm; margin: 0 0 2.5mm; font-size: 12pt; font-weight: 800; }
.rp-no { display: inline-flex; align-items: center; justify-content: center; width: 6.5mm; height: 6.5mm; border-radius: 50%;
  background: #3f3846; color: #fff; font-size: 8pt; font-weight: 800; flex: none; }
.rp-metrics { display: grid; grid-template-columns: repeat(4, 1fr); gap: 2.5mm; }
.rp-metric { border-radius: 5mm; padding: 2.5mm 2mm; text-align: center; }
.rp-metric-label { display: flex; align-items: center; justify-content: center; gap: 1.2mm; font-size: 8.5pt; color: #5a5062; }
.rp-metric-icon { display: inline-flex; align-items: center; justify-content: center; width: 5mm; height: 5mm; border-radius: 50%; }
.rp-metric-icon img { width: 3.2mm; height: 3.2mm; }
.rp-metric-value { font-size: 15pt; font-weight: 800; margin-top: 1mm !important; }
.rp-pink { background: #fff2f5; } .rp-pink .rp-metric-icon { background: #ffe0e8; } .rp-pink .rp-metric-value { color: #e34e6e; }
.rp-sky { background: #f1f9ff; } .rp-sky .rp-metric-icon { background: #ddf1ff; } .rp-sky .rp-metric-value { color: #4299d8; }
.rp-green { background: #f1fcf6; } .rp-green .rp-metric-icon { background: #dcf7e8; } .rp-green .rp-metric-value { color: #5fbe8a; }
.rp-orange { background: #fff5ef; } .rp-orange .rp-metric-icon { background: #ffe5d4; } .rp-orange .rp-metric-value { color: #e06414; }
.rp-phase + .rp-phase { margin-top: 2.5mm; }
.rp-phase-label { font-size: 9pt; font-weight: 700; margin-bottom: 1.2mm !important; display: flex; align-items: center; gap: 1.5mm; }
.rp-phase-label::before { content: ''; width: 2.6mm; height: 2.6mm; border-radius: 50%; border: .8mm solid currentColor; box-sizing: border-box; }
.rp-before { color: #4299d8; } .rp-during { color: #ff6685; } .rp-after { color: #5fbe8a; }
.rp-chat { border: 2px solid #e8e2ee; border-radius: 5mm; padding: 2.5mm 3mm; display: flex; flex-direction: column; gap: 1.6mm; }
.rp-qdori { display: flex; align-items: center; gap: 2mm; }
.rp-avatar { width: 7mm; height: 7mm; flex: none; }
.rp-bubble { display: inline-block; max-width: 80%; border: 1.5px solid #e8e2ee; background: #fff; border-radius: 999px; padding: 1.2mm 3.5mm;
  font-size: 9.5pt; line-height: 1.45; color: #3f3846; }
.rp-bubble-child { align-self: flex-end; background: #ff9cb2; border-color: #ff9cb2; color: #27222d; font-weight: 700; }
.rp-foot { margin-top: 1.5mm !important; font-size: 9pt; color: #5a5062; }
.rp-activity { border: 2px solid #f3f0f7; border-radius: 4mm; padding: 2mm 3mm; font-size: 9.5pt; line-height: 1.5; break-inside: avoid; }
.rp-activity + .rp-activity { margin-top: 1.5mm; }
.rp-activity-title { font-weight: 400; }
.rp-pair { padding-left: 2.5mm; border-left: 3px solid #e8e2ee; margin-top: .8mm !important; }
.rp-who { font-weight: 700; margin-right: 1.5mm; }
.rp-obs { display: flex; gap: 2.5mm; align-items: flex-start; font-size: 10pt; line-height: 1.5; }
.rp-obs + .rp-obs { margin-top: 2mm; }
.rp-obs > div { flex: 1; }
.rp-obs-no { display: inline-flex; align-items: center; justify-content: center; width: 6mm; height: 6mm; border-radius: 50%;
  background: #3f3846; color: #fff; font-size: 7.5pt; font-weight: 800; flex: none; }
.rp-evidence { margin-top: 1mm !important; background: #f5f1fd; border-radius: 3mm; padding: 1.8mm 3mm; font-size: 9.5pt; color: #3f3846; }
.rp-note { margin-top: 2mm !important; background: #faf8fc; border-radius: 2.5mm; padding: 1.2mm 3mm; font-size: 8pt; color: #94889f; }
.rp-talk { border: 2px solid #f3f0f7; border-radius: 4mm; padding: 2.5mm 4mm; }
.rp-quote { margin-top: 1.2mm !important; font-size: 12pt; font-weight: 800; line-height: 1.45; }
.rp-together { margin-top: 2mm; background: #fff6d2; border-radius: 4mm; padding: 2.5mm 4mm; display: flex; gap: 3mm; align-items: flex-start;
  font-size: 9.5pt; line-height: 1.5; }
.rp-together .rp-chip { flex: none; }
.rp-muted { color: #5a5062; font-size: 9.5pt; }
.rp-strong { font-weight: 700; }
.rp-claim { margin-top: auto; display: flex; gap: 5mm; align-items: center; background: #fff; border: 1.5px dashed #7550d3; border-radius: 6mm;
  padding: 3mm 4mm; break-inside: avoid; }
.rp-claim p { font-size: 9.5pt; line-height: 1.5; }
.rp-claim p + p { margin-top: .8mm; }
.rp-qr { width: 28mm; height: 28mm; flex: none; }
.rp-link { font-size: 8pt !important; color: #5a5062; word-break: break-all; }
.rp-claim-host { font-size: 8.5pt !important; color: #3d3346; }
.rp-pair-row { display: flex; flex-direction: column; gap: 2.5mm; }
.rp-after-grid { display: grid; gap: 1.5mm; }
.rp-after-grid .rp-activity + .rp-activity { margin-top: 0; }
/* 활동이 있는 장은 칸이 많아 A4 한 장을 넘기 쉽다. 여백을 줄이고 읽은 뒤 활동과 03·04를 두 칸으로 나눈다. */
.rp-dense { gap: 2mm; }
.rp-dense .rp-panel { padding: 3mm 4mm; border-radius: 5mm; }
.rp-dense .rp-title { font-size: 15pt; margin: 1.5mm 0 .5mm; }
.rp-dense .rp-banner { margin-top: 2mm; padding: 2mm 4mm; border-radius: 5mm; }
.rp-dense .rp-banner p { font-size: 11.5pt; }
.rp-dense .rp-h2 { margin-bottom: 1.8mm; font-size: 11pt; }
.rp-dense .rp-metric { padding: 1.5mm 2mm; display: flex; align-items: center; justify-content: center; gap: 2mm; }
.rp-dense .rp-metric-value { font-size: 12pt; margin-top: 0 !important; }
.rp-dense .rp-phase + .rp-phase { margin-top: 1.8mm; }
.rp-dense .rp-chat { padding: 2mm 3mm; gap: 1.2mm; }
.rp-dense .rp-activity { padding: 1.5mm 3mm; font-size: 9pt; line-height: 1.45; }
.rp-dense .rp-after-grid { grid-template-columns: 1fr 1fr; }
.rp-dense .rp-pair-row { flex-direction: row; gap: 2mm; }
.rp-dense .rp-pair-row > .rp-panel { flex: 1; min-width: 0; }
.rp-dense .rp-obs { font-size: 9.5pt; }
.rp-dense .rp-evidence { font-size: 9pt; padding: 1.5mm 2.5mm; }
.rp-dense .rp-talk { padding: 2mm 3mm; }
.rp-dense .rp-quote { font-size: 10.5pt; }
.rp-dense .rp-claim { padding: 2.5mm 4mm; }
.rp-dense .rp-qr { width: 25mm; height: 25mm; }
@media screen and (max-width: 820px) {
  .rp-sheet { min-height: 0; padding: 16px 12px; }
  .rp-metrics { grid-template-columns: repeat(2, 1fr); }
  .rp-dense .rp-pair-row { flex-direction: column; }
  .rp-dense .rp-after-grid { grid-template-columns: 1fr; }
}
@media print {
  html, body, #root { background: #fff !important; min-height: 0 !important; height: auto !important; }
  body * { visibility: hidden; }
  .rp-root, .rp-root * { visibility: visible; }
  .rp-root { position: absolute; left: 0; top: 0; width: 100%; padding: 0; background: none; min-height: 0; }
  .rp-toolbar, .rp-state, .rp-checklist, .rp-blocked .rp-sheet { display: none; }
  .rp-sheet { width: auto; min-height: 277mm; margin: 0; padding: 0; gap: 2mm; box-shadow: none; background: #fff; break-after: page; }
  .rp-sheet:last-child { break-after: auto; }
}
`;
