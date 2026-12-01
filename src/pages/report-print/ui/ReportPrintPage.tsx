import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import QRCode from 'qrcode';

import { messageForError } from '@/shared/api';
import {
  ensureClassStudentClaimCode,
  fetchClass,
  listClassStudents,
  useAuth,
  type ClassResponse,
  type ClassStudentResponse,
} from '@/entities/auth';
import { getStoryCompletion, listClassReports, type StoryCompletionDetail } from '@/entities/story-completion';
import { listStories } from '@/entities/story';
import { getTutorStudent } from '@/entities/tutor';
import { classClaimLink } from '@/features/invite-issue';
import { loadReadingActivities, type ReadingActivity } from '@/widgets/session-report';

import {
  formatPrintDate,
  parsePrintIds,
  printSummary,
  todayLatestPerStudent,
  printActivity,
  type PrintActivity,
  type PrintSummary,
} from '../model/report-print';

type Sheet = {
  detail: StoryCompletionDetail;
  storyTitle: string;
  childName: string;
  summary: PrintSummary;
  /** 이 회차와 이어진 읽기 전 · 읽은 뒤 활동. 리포트 화면과 같은 규칙으로 이 아이(이 수업) 것만 고른다. */
  activities: PrintActivity[];
  /** 보호자가 아직 없는 아이 - 가입하면 바로 이 아이에 이어지는 QR. */
  claim: { link: string; qr: string } | null;
};

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; sheets: Sheet[] }
  | { status: 'error'; message: string };

/**
 * 활동이 있으면 대화는 네 줄, 보인 생각은 첫 카드 하나만 둔다. 활동 칸이 들어갈 자리를 만들어 A4 한 장을 넘지 않게 한다.
 * 가장 긴 경우(보인 생각 두 개, 대화 여섯 줄, 활동 두 개, 가입 QR)를 헤드리스로 재 보니 한 장을 1mm 넘어서 줄였다.
 */
const DIALOGUE_LINES_WITH_ACTIVITIES = 4;
const HIGHLIGHTS_WITH_ACTIVITIES = 1;
function fitSummary(summary: PrintSummary, hasActivities: boolean): PrintSummary {
  if (!hasActivities) return summary;
  return {
    ...summary,
    dialogue: summary.dialogue.slice(0, DIALOGUE_LINES_WITH_ACTIVITIES),
    highlights: summary.highlights.slice(0, HIGHLIGHTS_WITH_ACTIVITIES),
  };
}

type ClassContext = { classGroup: ClassResponse; students: ClassStudentResponse[] };

/** 반 학생 하나가 아직 보호자 없이 남아 있는지. */
function isUnlinked(student: ClassStudentResponse) {
  return student.status !== 'CONFIRMED' && !student.parentDisplayName && !student.endedAt;
}

/**
 * 인쇄용 리포트 - 기록 하나를 A4 한 장으로 줄여 그리고 브라우저 인쇄창을 띄운다. 인쇄창에서 "PDF로 저장"을 고르면 PDF가 된다.
 * 선생님이 보호자 없는 아이 장을 뽑으면 가입 QR(반 초대 링크 + 연결 코드)이 붙는다. 태블릿 앱(WebView)은 인쇄창을 열 수
 * 없어 안내만 한다.
 */
export function ReportPrintPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { state } = useAuth();
  const token = state.status === 'authenticated' ? state.token : null;
  const role = state.status === 'authenticated' ? state.user.role : null;
  const ids = searchParams.get('ids');
  const classId = searchParams.get('classId');
  const today = searchParams.get('today') === '1';
  const native = Capacitor.isNativePlatform();
  const [load, setLoad] = useState<LoadState>({ status: 'loading' });
  const printed = useRef(false);

  useEffect(() => {
    if (state.status === 'loading') return;
    if (!token || !role) {
      navigate('/login', { replace: true });
      return;
    }
    let cancelled = false;
    const controller = new AbortController();
    const isTeacher = role === 'TUTOR' || role === 'DIRECTOR';
    const classes = new Map<string, Promise<ClassContext | null>>();
    const classContext = (id: string) => {
      let found = classes.get(id);
      if (!found) {
        found = Promise.all([fetchClass(token, id), listClassStudents(token, id)])
          .then(([classGroup, students]) => ({ classGroup, students }))
          .catch(() => null);
        classes.set(id, found);
      }
      return found;
    };

    const buildSheet = async (detail: StoryCompletionDetail, titles: Map<string, string>): Promise<Sheet> => {
      const activities: ReadingActivity[] = await loadReadingActivities(token, role, detail, controller.signal).catch(() => []);
      const base = {
        detail,
        storyTitle: titles.get(detail.storyId) ?? '오늘 읽은 이야기',
        summary: fitSummary(printSummary(detail), activities.length > 0),
        // 한 아이 장에는 이름이 제목에 있으니 활동마다 다시 붙이지 않는다. 반 수업 장에서만 누가 했는지 적는다.
        activities: activities.map((activity) =>
          printActivity(detail.sessionKind === 'CLASS' ? activity : { ...activity, learnerName: undefined }),
        ),
      };
      if (!isTeacher) {
        const names = (detail.linkedChildren ?? []).map((child) => child.name);
        return { ...base, childName: names.length > 0 ? names.join(', ') : '우리 아이', claim: null };
      }
      if (detail.sessionKind === 'CLASS' || !detail.tutorStudentId) {
        return { ...base, childName: detail.className ? `${detail.className} 친구들` : '우리 반 친구들', claim: null };
      }
      const studentId = detail.tutorStudentId;
      const ownerClassId =
        classId ?? (role === 'TUTOR' ? ((await getTutorStudent(token, studentId).catch(() => null))?.classGroupId ?? null) : null);
      const context = ownerClassId ? await classContext(ownerClassId) : null;
      const student = context?.students.find((entry) => entry.id === studentId);
      const childName = student?.name ?? '우리 아이';
      const joinCode = context?.classGroup.joinCode;
      if (!ownerClassId || !student || !joinCode || context?.classGroup.archivedAt || !isUnlinked(student)) {
        return { ...base, childName, claim: null };
      }
      const code =
        student.parentClaimCode ??
        (await ensureClassStudentClaimCode(token, ownerClassId, studentId).catch(() => null))?.parentClaimCode ??
        null;
      if (!code) return { ...base, childName, claim: null };
      const link = classClaimLink(joinCode, code);
      const qr = await QRCode.toDataURL(link, { width: 360, margin: 1 }).catch(() => null);
      return { ...base, childName, claim: qr ? { link, qr } : null };
    };

    (async () => {
      const completionIds =
        today && classId ? todayLatestPerStudent(await listClassReports(token, classId, 50)) : parsePrintIds(ids);
      if (completionIds.length === 0) {
        throw new Error(today ? '오늘 읽은 아이의 기록이 아직 없어요.' : '인쇄할 기록을 찾지 못했어요.');
      }
      const titles = new Map((await listStories().catch(() => [])).map((story) => [story.storyId, story.title]));
      const details = await Promise.all(completionIds.map((id) => getStoryCompletion(token, id)));
      const sheets: Sheet[] = [];
      for (const detail of details) sheets.push(await buildSheet(detail, titles));
      if (!cancelled) setLoad({ status: 'ready', sheets });
    })().catch((error: unknown) => {
      if (!cancelled) setLoad({ status: 'error', message: messageForError(error, '인쇄할 리포트를 불러오지 못했어요.') });
    });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [state.status, token, role, ids, classId, today, navigate]);

  // 다 그린 뒤 인쇄창을 한 번 연다. 그림(QR)이 자리 잡을 틈을 조금 둔다.
  useEffect(() => {
    if (load.status !== 'ready' || native || printed.current) return;
    printed.current = true;
    const timer = window.setTimeout(() => window.print(), 400);
    return () => window.clearTimeout(timer);
  }, [load.status, native]);

  const close = () => (window.history.length > 1 ? navigate(-1) : navigate('/', { replace: true }));

  return (
    <div className="rp-root">
      <style>{PRINT_CSS}</style>
      <div className="rp-toolbar">
        <button type="button" className="rp-button rp-ghost" onClick={close}>
          돌아가기
        </button>
        <div className="rp-toolbar-text">
          {native
            ? '앱에서는 인쇄창을 열 수 없어요. 컴퓨터나 휴대폰 브라우저에서 Q-Story에 로그인해 같은 리포트를 열어 주세요.'
            : load.status === 'ready'
              ? `${load.sheets.length}장이에요. 인쇄창에서 프린터를 고르거나 "PDF로 저장"을 고르세요.`
              : ''}
        </div>
        {!native && load.status === 'ready' ? (
          <button type="button" className="rp-button" onClick={() => window.print()}>
            인쇄 · PDF로 저장
          </button>
        ) : null}
      </div>
      {load.status === 'loading' ? <p className="rp-state">리포트를 모으는 중이에요…</p> : null}
      {load.status === 'error' ? <p className="rp-state">{load.message}</p> : null}
      {load.status === 'ready' ? load.sheets.map((sheet) => <PrintSheet key={sheet.detail.id} sheet={sheet} />) : null}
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
        <section className="rp-claim">
          <img src={sheet.claim.qr} alt={`${sheet.childName} 보호자 가입 QR 코드`} className="rp-qr" />
          <div>
            <p className="rp-strong">보호자님, 휴대폰 카메라로 찍어 가입해 주세요</p>
            <p>가입하면 {sheet.childName}의 오늘 리포트와 대화 전체를 볼 수 있어요. 집에서 같은 이야기를 이어 읽을 수도 있어요.</p>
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
.rp-root { min-height: 100vh; background: #f1eee8; padding: 16px; box-sizing: border-box; color: #1d1b18;
  font-family: Pretendard, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif; }
.rp-toolbar { max-width: 210mm; margin: 0 auto 16px; display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.rp-toolbar-text { flex: 1; min-width: 200px; font-size: 14px; color: #4a453d; }
.rp-button { border: 0; border-radius: 999px; padding: 10px 18px; font-size: 15px; font-weight: 700; cursor: pointer;
  background: #2f5d50; color: #fff; }
.rp-ghost { background: transparent; color: #2f5d50; border: 1px solid #2f5d50; }
.rp-state { max-width: 210mm; margin: 40px auto; text-align: center; font-size: 16px; }
.rp-sheet { width: 210mm; max-width: 100%; min-height: 297mm; margin: 0 auto 16px; background: #fff; box-sizing: border-box;
  padding: 14mm 14mm; box-shadow: 0 2px 10px rgba(0,0,0,.12); display: flex; flex-direction: column; gap: 3mm; }
.rp-head { border-bottom: 2px solid #2f5d50; padding-bottom: 3mm; }
.rp-brand { margin: 0; font-size: 11pt; font-weight: 700; color: #2f5d50; }
.rp-title { margin: 1mm 0; font-size: 18pt; line-height: 1.25; }
.rp-meta { margin: 0; font-size: 10.5pt; color: #4a453d; }
.rp-lead { margin: 0; font-size: 13pt; font-weight: 700; line-height: 1.5; }
.rp-section h2 { margin: 0 0 1.5mm; font-size: 11.5pt; color: #2f5d50; }
.rp-section p { margin: 0 0 1mm; font-size: 10pt; line-height: 1.5; }
.rp-muted { color: #5c564c; font-size: 10pt; }
.rp-strong { font-weight: 700; }
.rp-highlight { margin-bottom: 2mm; }
.rp-line { padding: 1mm 3mm; border-left: 3px solid #a9c4d6; }
.rp-child { border-left-color: #e0a85a; }
.rp-who { font-weight: 700; margin-right: 2mm; }
.rp-activity { margin-bottom: 2mm; break-inside: avoid; }
.rp-activity-title { font-weight: 400; }
.rp-pair { padding-left: 3mm; border-left: 3px solid #d9d2c3; }
.rp-quote { font-size: 12pt !important; font-weight: 700; }
.rp-claim { margin-top: auto; display: flex; gap: 5mm; align-items: center; border: 1.5px dashed #2f5d50; border-radius: 4mm;
  padding: 3mm; break-inside: avoid; }
.rp-claim p { margin: 0 0 1mm; font-size: 10pt; line-height: 1.5; }
.rp-qr { width: 28mm; height: 28mm; flex: none; }
.rp-link { font-size: 8.5pt !important; color: #5c564c; word-break: break-all; }
@media screen and (max-width: 820px) { .rp-sheet { min-height: 0; padding: 20px 16px; } }
@media print {
  html, body, #root { background: #fff !important; min-height: 0 !important; height: auto !important; }
  body * { visibility: hidden; }
  .rp-root, .rp-root * { visibility: visible; }
  .rp-root { position: absolute; left: 0; top: 0; width: 100%; padding: 0; background: none; min-height: 0; }
  .rp-toolbar, .rp-state { display: none; }
  .rp-sheet { width: auto; min-height: 270mm; margin: 0; padding: 0; box-shadow: none; break-after: page; }
  .rp-sheet:last-child { break-after: auto; }
}
`;
