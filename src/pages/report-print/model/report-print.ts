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

/** 독서 여정 한 단계에서 종이에 찍는 대화 줄 수. 나머지는 "대화 N개 더 보기"로 개수만 알린다(시안 3725:15152). */
const PRINT_PHASE_LINES = 2;
const PRINT_LINE_CHARS = 110;

export type JourneyLine = { key: string; who: 'qdori' | 'child'; text: string; chosen?: boolean; speaker?: string };

/**
 * 활동의 질문 · 답을 대화 줄로. 웹 리포트 activityLines(widgets/session-report)와 같은 규칙이다.
 * 위젯 공개 API로 가져오면 React Native 화면 코드까지 따라와 node 테스트가 깨져서 여기 따로 둔다.
 * 꼬마 기자단은 아이(기자)가 묻고 책 속 친구가 답한다.
 */
export function printActivityLines(activity: ReadingActivity): JourneyLine[] {
  const interview = activity.activityType === 'REPORTER';
  const speaker = interview ? activity.answeredBy.trim() || '친구' : undefined;
  return activity.pairs.flatMap((pair, index) => {
    const lines: JourneyLine[] = [];
    const question = pair.question.trim();
    const answer = pair.answer.trim();
    if (question) lines.push({ key: `${activity.id}-q${index}`, who: interview ? 'child' : 'qdori', text: question });
    if (answer) lines.push(interview ? { key: `${activity.id}-a${index}`, who: 'qdori', text: answer, speaker } : { key: `${activity.id}-a${index}`, who: 'child', text: answer });
    return lines;
  });
}

export type PrintJourneyPhase = {
  id: string;
  key: 'before' | 'during' | 'after';
  title: string;
  lines: JourneyLine[];
  /** 찍지 않은 나머지 대화 수. */
  hidden: number;
  /** 읽은 후 결과물 이름. */
  result: string | null;
};

/** 이야기 속 대화 - 아이가 처음 말한 자리 바로 앞의 큐돌이 말부터 순서대로. 아이 말이 없으면 비운다. */
export function printDuringLines(turns: readonly PlayTurn[] | null | undefined): JourneyLine[] {
  const ordered = [...(turns ?? [])].filter(spoken).sort((a, b) => a.seq - b.seq);
  const first = ordered.findIndex((turn) => turn.role === 'CHILD');
  if (first < 0) return [];
  const start = first > 0 && ordered[first - 1].role === 'CHARACTER' ? first - 1 : first;
  return ordered.slice(start)
    .filter((turn) => turn.role === 'CHILD' || turn.role === 'CHARACTER')
    .map((turn) => ({ key: `t${turn.seq}`, who: turn.role === 'CHILD' ? 'child' : 'qdori', text: (turn.text ?? '').trim() }));
}

/**
 * 인쇄 02 아이의 독서 여정 - 웹 리포트와 같은 단계(읽기 전 · 읽는 중 · 읽은 후)로 묶되
 * 종이라 단계마다 앞 두 줄만 찍는다. 동화 패키지를 받지 않아도 되게 읽는 중 제목은 동화 이름을 쓴다.
 */
export function printJourney(detail: StoryCompletionDetail, activities: readonly ReadingActivity[], storyTitle: string): PrintJourneyPhase[] {
  const phase = (id: string, key: PrintJourneyPhase['key'], title: string, all: JourneyLine[], result: string | null): PrintJourneyPhase => ({
    id, key, title, result,
    lines: all.slice(0, PRINT_PHASE_LINES).map((line) => ({ ...line, text: clip(line.text, PRINT_LINE_CHARS) })),
    hidden: Math.max(0, all.length - PRINT_PHASE_LINES),
  });
  const phases: PrintJourneyPhase[] = [];
  const before = activities.filter((activity) => activity.activityType === 'PRE_READING').flatMap((activity) => printActivityLines(activity));
  if (before.length > 0) phases.push(phase('before', 'before', '표지 살펴보기', before, null));
  const after: PrintJourneyPhase[] = [];
  for (const activity of activities.filter((item) => item.activityType !== 'PRE_READING')) {
    const lines = printActivityLines(activity);
    const title = activity.learnerName ? `${activity.label} · ${activity.learnerName}` : activity.label;
    const result = activity.title.trim() ? clip(activity.title, 40) : null;
    if (lines.length > 0 || result) after.push(phase(`after-${activity.id}`, 'after', title, lines, result));
  }
  // 시안은 읽기 전과 읽은 후 두 단계만 둔다. 세 단계를 다 찍으면 A4 한 장을 넘어서(12-29 송파 예시 수업 기준 25~50mm)
  // 다른 단계가 둘 이상이면 읽는 중은 빼고, 그보다 적을 때만 이야기 속 대화를 채운다. 질문 수는 01에 그대로 남는다.
  const during = printDuringLines(detail.turnsAvailable === false ? null : detail.turns);
  if (during.length > 0 && phases.length + after.length < 2) phases.push(phase('during', 'during', storyTitle, during, null));
  return [...phases, ...after];
}

/** 03 칸이 비었을 때 쓰는 말. 웹 리포트와 같은 문장을 쓴다. 관찰이 있으면 null. */
export function printThoughtsEmpty(detail: StoryCompletionDetail, highlightCount: number): string | null {
  if (highlightCount > 0) return null;
  if (detail.turnsAvailable === false) return '대화 원문이 보관되어 있지 않아 이번에는 관심을 추측하지 않았어요.';
  if (!(detail.turns ?? []).some((turn) => turn.role === 'CHILD' && turn.text?.trim())) return '아이가 남긴 말이 없어 이번에는 관심을 추측하지 않았어요.';
  if (!detail.analysis || detail.analysis.status === 'PENDING') return '대화 분석을 아직 만드는 중이에요. 잠시 뒤 다시 인쇄하면 채워져요.';
  return '관심이나 생각을 판단할 만한 말이 없어 이번에는 개인 분석을 하지 않았어요.';
}

const TOPIC_CHIP: Record<string, string> = {
  RECALL: '이야기 돌아보기', REASON: '이유 살펴보기', POSSIBILITY: '상상 확장', EXPERIENCE: '경험 연결', LOOK_TOGETHER: '함께 살펴보기',
};
const PRINT_TOPICS_MAX = 2;

export type PrintTopic = { chip: string; text: string };

/** 04 오늘 아이와 나눠볼 이야기 - 웹 리포트 04와 같은 순서(오늘 밤 질문 · 대화 카드 · 장면 카드)에서 두 개. */
export function printTopics(detail: StoryCompletionDetail): PrintTopic[] {
  const analysis = detail.analysis;
  if (analysis?.status !== 'READY') return [];
  const topics: PrintTopic[] = [];
  const tonight = analysis.personal?.tonightQuestion?.text?.trim();
  if (tonight) topics.push({ chip: '오늘 밤 이어갈 질문', text: tonight });
  for (const card of analysis.cards ?? []) {
    if (card.openingLine?.trim()) topics.push({ chip: TOPIC_CHIP[card.followUps?.[0]?.type ?? ''] ?? '아이가 남긴 말에서', text: card.openingLine });
  }
  for (const scene of analysis.commonScenes ?? []) {
    if (scene.openingLine?.trim()) topics.push({ chip: '함께 살펴보기', text: scene.openingLine });
  }
  const seen = new Set<string>();
  return topics.filter((topic) => !seen.has(topic.text) && Boolean(seen.add(topic.text)))
    .slice(0, PRINT_TOPICS_MAX).map((topic) => ({ ...topic, text: clip(topic.text, 80) }));
}
