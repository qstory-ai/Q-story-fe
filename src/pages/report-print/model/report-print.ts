import type { ClassReportItem, StoryCompletionDetail } from '@/entities/story-completion';
import type { PlayTurn } from '@/entities/play-session';
import type { ReadingActivity } from '@/widgets/session-report';

/** 인쇄 한 장에 넣는 대화 줄 수. A4 한 장을 넘지 않게 짧게 둔다. */
export const PRINT_DIALOGUE_LINES = 6;

/** UT dates use Korea time, including when an operator's browser is in another timezone. */
export function printDateKey(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

export function latestPerStudent(items: readonly ClassReportItem[]): ClassReportItem[] {
  const latest = new Map<string, ClassReportItem>();
  for (const item of items) {
    if (!item.tutorStudentId || item.sessionKind !== 'TUTOR') continue;
    const previous = latest.get(item.tutorStudentId);
    if (!previous || previous.completedAt < item.completedAt) latest.set(item.tutorStudentId, item);
  }
  return [...latest.values()].sort((a, b) => (a.studentNames[0] ?? '').localeCompare(b.studentNames[0] ?? '', 'ko'));
}
const PRINT_HIGHLIGHTS = 2;
const PRINT_TOPICS = 4;

/** 같은 날(기기 시간대)인지. */
export function isSameLocalDay(iso: string, now: Date): boolean {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return false;
  return (
    date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate()
  );
}

/**
 * 체험 모드 일괄 인쇄 - 오늘 읽은 아이마다 가장 최근 기록 하나. 한 아이 기록(tutorStudentId)만 고르고
 * 반 전체 수업 기록은 뺀다. 이름 가나다순으로 돌려준다.
 */
export function todayLatestPerStudent(items: readonly ClassReportItem[], now: Date = new Date()): string[] {
  const latest = new Map<string, ClassReportItem>();
  for (const item of items) {
    if (!item.tutorStudentId || item.sessionKind === 'CLASS') continue;
    if (!isSameLocalDay(item.completedAt, now)) continue;
    const seen = latest.get(item.tutorStudentId);
    if (!seen || seen.completedAt < item.completedAt) latest.set(item.tutorStudentId, item);
  }
  return [...latest.values()]
    .sort((a, b) => (a.studentNames[0] ?? '').localeCompare(b.studentNames[0] ?? '', 'ko') || a.completedAt.localeCompare(b.completedAt))
    .map((item) => item.id);
}

export type PrintDialogueLine = { who: 'CHILD' | 'CHARACTER'; text: string };

export type PrintSummary = {
  todayLine: string | null;
  questionLine: string | null;
  topics: string[];
  highlights: { title: string; body: string }[];
  dialogue: PrintDialogueLine[];
  homeQuestion: string | null;
  teacherNote: string | null;
  /** 분석이 아직 없거나 만드는 중 - 요약 칸 대신 안내를 쓴다. */
  analysisPending: boolean;
};

function spoken(turn: PlayTurn): boolean {
  if (turn.role === 'SYSTEM') return false;
  if (turn.replyKind === 'ATTEMPT_SCENE') return false;
  return Boolean(turn.text?.trim());
}

/** 아이 말과 바로 뒤 큐돌이 답을 짝지어 앞에서부터 몇 줄. 아이 말이 없으면 빈 목록. */
export function printDialogue(turns: readonly PlayTurn[] | null | undefined, max = PRINT_DIALOGUE_LINES): PrintDialogueLine[] {
  const ordered = [...(turns ?? [])].filter(spoken).sort((a, b) => a.seq - b.seq);
  const lines: PrintDialogueLine[] = [];
  for (let i = 0; i < ordered.length && lines.length < max; i++) {
    const turn = ordered[i];
    if (turn.role !== 'CHILD') continue;
    lines.push({ who: 'CHILD', text: clip(turn.text ?? '', 120) });
    const reply = ordered[i + 1];
    if (reply && reply.role === 'CHARACTER' && lines.length < max) {
      lines.push({ who: 'CHARACTER', text: clip(reply.text ?? '', 120) });
    }
  }
  return lines;
}

/** 리포트 화면의 내용을 A4 한 장 요약으로 줄인다. 보호자에게 가는 종이라 선생님 내부 메모는 넣지 않는다. */
export function printSummary(detail: StoryCompletionDetail): PrintSummary {
  const analysis = detail.analysis;
  const ready = analysis?.status === 'READY';
  const summary = ready ? analysis?.questionSummary : null;
  const questionLine =
    summary && summary.questions > 0
      ? [`질문 ${summary.questions}번`, summary.whyHow > 0 ? `왜·어떻게 질문 ${summary.whyHow}번` : null, summary.followUps > 0 ? `이어 묻기 ${summary.followUps}번` : null]
          .filter(Boolean)
          .join(' · ')
      : null;
  const cards = ready ? (analysis?.cards ?? []) : [];
  const highlights =
    cards.length > 0
      ? cards.slice(0, PRINT_HIGHLIGHTS).map((card) => ({ title: card.headline, body: card.explanation }))
      : (ready ? (analysis?.observations ?? []) : [])
          .slice(0, PRINT_HIGHLIGHTS)
          .map((observation) => ({ title: '', body: observation.observation }));
  const homeQuestion =
    (ready
      ? (analysis?.personal?.tonightQuestion?.text ?? cards[0]?.openingLine ?? analysis?.commonScenes?.[0]?.openingLine)
      : null) ?? null;
  return {
    todayLine: ready && analysis?.personal?.todayLine ? clip(analysis.personal.todayLine, 90) : null,
    questionLine,
    topics: (summary?.topics ?? []).slice(0, PRINT_TOPICS).map((topic) => clip(topic, 20)),
    highlights: highlights.filter((item) => item.body.trim().length > 0)
      .map((item) => ({ title: clip(item.title, 36), body: clip(item.body, 120) })),
    dialogue: printDialogue(detail.turnsAvailable === false ? null : detail.turns),
    homeQuestion: homeQuestion ? clip(homeQuestion, 80) : null,
    teacherNote: detail.teacherNote?.forParents?.trim() ? clip(detail.teacherNote.forParents, 100) : null,
    analysisPending: Boolean(detail.turns) && (!analysis || analysis.status === 'PENDING'),
  };
}

const PRINT_DATE_FORMAT = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: 'numeric', day: 'numeric', weekday: 'short' });

/** "2026년 12월 1일 (화)". */
export function formatPrintDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const parts = PRINT_DATE_FORMAT.formatToParts(date);
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return `${pick('year')}년 ${pick('month')}월 ${pick('day')}일 (${pick('weekday')})`;
}

/** 주소의 ids=a,b,c 를 고른다. 빈 값과 중복은 뺀다. */
export function parsePrintIds(raw: string | null): string[] {
  if (!raw) return [];
  return [...new Set(raw.split(',').map((id) => id.trim()).filter(Boolean))];
}

/** 활동 하나에서 인쇄할 답 줄 수와 글 길이. A4 한 장에 다른 칸과 함께 들어가게 짧게 자른다. */
const PRINT_ACTIVITY_PAIRS = 1;
const PRINT_ACTIVITY_CHARS = 85;

export type PrintActivity = {
  id: string;
  /** 읽기 전 활동이면 BEFORE, 꼬마 기자단 · 동화작가 · 로봇이면 AFTER. */
  phase: 'BEFORE' | 'AFTER';
  label: string;
  title: string;
  excerpt: string;
  pairs: { question: string; answer: string }[];
  answeredBy: string;
  learnerName?: string;
};

function clip(text: string, max: number): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max - 1).trimEnd()}…` : flat;
}

/** 리포트 화면의 활동 카드를 인쇄용으로 줄인다. 아이가 한 말과 만든 글은 고치지 않고 길이만 자른다. */
export function printActivity(activity: ReadingActivity, compact = false): PrintActivity {
  const compactAfter = compact && activity.activityType !== 'PRE_READING';
  return {
    id: activity.id,
    phase: activity.activityType === 'PRE_READING' ? 'BEFORE' : 'AFTER',
    label: activity.label,
    title: clip(activity.title, 36),
    excerpt: compactAfter ? clip(activity.body || activity.pairs.map((pair) => pair.answer).join(' '), 70) : clip(activity.body, PRINT_ACTIVITY_CHARS),
    pairs: compactAfter ? [] : activity.pairs.slice(0, PRINT_ACTIVITY_PAIRS).map((pair) => ({ question: clip(pair.question, 56), answer: clip(pair.answer, 70) })),
    answeredBy: activity.answeredBy,
    learnerName: activity.learnerName,
  };
}
