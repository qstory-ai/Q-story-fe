import type { ActivityMailStatus, ActivitySessionDetail, ActivitySessionSummary, StoryActivityType } from '@/entities/story-activity';

/**
 * 리포트의 "읽기 전 · 읽은 뒤 활동" 계산. 저장된 활동 기록(payload)이나 활동 세션 원장을 화면용 한 모양으로 바꾸고,
 * 이 회차와 이어진 기록만 고른다. 아이가 한 말과 만든 글은 원문 그대로 쓴다.
 */

/** 활동 기록 한 줄. 보호자 기록(child_story_activity)·선생님 기록(tutor_story_activity)·활동 세션 원장이 이 모양으로 모인다. */
import { activityMedia, type ActivityImage, type ActivityPage } from './activity-media';

export type ActivitySource = {
  id: string;
  activityType: StoryActivityType;
  createdAt: string;
  payload: Record<string, unknown>;
  lessonId?: string | null;
  tutorStudentId?: string | null;
  mail?: ActivityMailStatus;
  /** 반 수업 리포트에서 누가 한 활동인지 보여 줄 이름. */
  learnerName?: string;
};

export type ActivityPair = { question: string; answer: string };

export type ReadingActivity = {
  images?: ActivityImage[];
  pages?: ActivityPage[];
  id: string;
  activityType: StoryActivityType;
  label: string;
  createdAt: string;
  /** 결과물 제목(기사 제목·장면 제목·로봇 이름). 읽기 전 활동은 처음 받은 질문. */
  title: string;
  body: string;
  /** 대화 · 인터뷰 · 설계 답. */
  pairsTitle: string;
  pairs: ActivityPair[];
  /** 답한 사람. 비어 있으면 아이(학생)가 답한 것. 꼬마 기자단 인터뷰는 책 속 친구가 답한다. */
  answeredBy: string;
  notes: { heading: string; text: string }[];
  mail?: ActivityMailStatus;
  tutorStudentId?: string | null;
  learnerName?: string;
  /** 나만의 로봇 만들기 설계도의 설계자 이름(payload.designer). 없으면 리포트가 아이 이름을 쓴다. */
  designer?: string;
  /** 로봇 활동을 집 짓기로 한 기록(헨젤과 그레텔). 저장 기록 이름을 「집 설계도」로 적는다. */
  house?: boolean;
};

export const ACTIVITY_LABEL: Record<StoryActivityType, string> = {
  PRE_READING: '읽기 전 이야기 나누기',
  REPORTER: '꼬마 기자단',
  AUTHOR: '오늘은 내가 동화작가',
  ROBOT: '나만의 로봇 만들기',
};

/** 가입 전 체험과 가입 후 활동을 함께 보여 주되 같은 활동은 가장 최근 결과를 쓴다. */
export function mergeReadingActivities(...groups: ReadingActivity[][]): ReadingActivity[] {
  const latest = new Map<string, ReadingActivity>();
  for (const activity of groups.flat()) {
    const key = `${activity.activityType}:${activity.tutorStudentId ?? ''}`;
    const previous = latest.get(key);
    if (!previous || Date.parse(activity.createdAt) > Date.parse(previous.createdAt)) latest.set(key, activity);
  }
  return [...latest.values()].sort((a, b) => ORDER.indexOf(a.activityType) - ORDER.indexOf(b.activityType)
    || (a.learnerName ?? '').localeCompare(b.learnerName ?? '', 'ko'));
}

/** 집 짓기 기록인데 활동 이름이 없을 때 쓰는 이름. */
const HOUSE_LABEL = '나만의 집 짓기';
const ORDER: StoryActivityType[] = ['PRE_READING', 'REPORTER', 'AUTHOR', 'ROBOT'];
const DAY = 24 * 60 * 60 * 1000;
const MAX_PAIRS = 6;

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

function pairsOf(value: unknown, questionKey: string, answerKey: string): ActivityPair[] {
  return list(value)
    .map((item) => ({ question: text(record(item)[questionKey]), answer: text(record(item)[answerKey]) }))
    .filter((pair) => pair.answer)
    .slice(0, MAX_PAIRS);
}

/** 읽기 전 대화. 질문이 바뀌지 않은 턴은 질문을 비워 저장하므로 앞 질문을 이어 쓴다. */
function preReadingPairs(payload: Record<string, unknown>): ActivityPair[] {
  let current = text(payload.question);
  return list(payload.turns)
    .map((item) => {
      const turn = record(item);
      current = text(turn.question) || current;
      return { question: current, answer: text(turn.child) };
    })
    .filter((pair) => pair.answer)
    .slice(0, MAX_PAIRS);
}

/** 기록 하나를 화면 모양으로. 보여 줄 내용이 없으면 null. */
export function toReadingActivity(source: ActivitySource): ReadingActivity | null {
  const payload = source.payload;
  const work = record(payload.work);
  const base = {
    ...activityMedia(payload),
    id: source.id,
    activityType: source.activityType,
    label: ACTIVITY_LABEL[source.activityType],
    createdAt: source.createdAt,
    mail: source.mail,
    tutorStudentId: source.tutorStudentId ?? null,
    learnerName: source.learnerName,
  };
  switch (source.activityType) {
    case 'PRE_READING': {
      const pairs = preReadingPairs(payload);
      if (!pairs.length) return null;
      return { ...base, title: '', body: '', pairsTitle: '나눈 이야기', pairs, answeredBy: '', notes: [] };
    }
    case 'REPORTER': {
      const paper = record(work.paper);
      const title = text(work.title);
      if (!title) return null;
      const guest = text(paper.guestName) || text(payload.interviewee) || text(payload.selection);
      return {
        ...base, title, body: text(work.body),
        pairsTitle: guest ? `${guest} 인터뷰` : '인터뷰',
        pairs: pairsOf(paper.interviews, 'question', 'answer'),
        answeredBy: guest || '친구',
        notes: [
          { heading: '기자의 생각', text: text(paper.thought) || text(payload.thought) },
          { heading: '편집장 한마디', text: text(paper.editorComment) },
        ].filter((note) => note.text),
      };
    }
    case 'AUTHOR': {
      const title = text(work.title);
      if (!title) return null;
      return { ...base, title, body: text(work.body), pairsTitle: '', pairs: [], answeredBy: '', notes: [] };
    }
    case 'ROBOT': {
      const title = text(payload.robotName) || text(work.title);
      const pairs = pairsOf(payload.answers, 'question', 'answer');
      if (!title && !pairs.length) return null;
      const designer = text(payload.designer);
      // 헨젤과 그레텔은 같은 활동으로 집을 짓는다. 저장할 때 남긴 활동 이름과 테마를 쓴다(QA 12-18).
      const house = payload.theme === 'HOUSE';
      const label = text(payload.activityTitle) || (house ? HOUSE_LABEL : base.label);
      return {
        ...base, label, title: title || label, body: text(work.body), pairsTitle: house ? '집 설계' : '로봇 설계', pairs, answeredBy: '', notes: [],
        ...(designer ? { designer } : {}), ...(house ? { house } : {}),
      };
    }
  }
}

export type ActivityScope = {
  readingSessionRef?: string | null;
  sessionId?: string | null;
  /** 이 회차를 마친 시각과 걸린 시간. 시작 시각을 어림하는 데 쓴다. */
  completedAt: string;
  durationSeconds: number | null;
  lessonId?: string | null;
  tutorStudentId?: string | null;
};

/**
 * 이 회차와 이어진 활동만 고른다.
 * - 한 학생 리포트면 그 학생 기록과, 학생 없이 남긴 같은 수업 기록만. 반 수업 리포트(학생 없음)면 같은 수업의 모든 학생 기록.
 * - 같은 수업 기록은 그날 수업으로 보고 다 읽은 시각 앞뒤 하루 안이면 고른다.
 * - 수업이 없으면 읽기 전 활동은 읽기 시작 하루 전부터 다 읽을 때까지, 읽은 뒤 활동은 읽기 시작부터 다 읽고 하루 뒤까지.
 * - 활동마다(반 수업이면 학생마다) 가장 최근 것 하나만 남긴다.
 */
export function selectReadingActivities(sources: ActivitySource[], scope: ActivityScope): ReadingActivity[] {
  const completed = Date.parse(scope.completedAt);
  if (Number.isNaN(completed)) return [];
  const started = completed - Math.max(0, scope.durationSeconds ?? 0) * 1000;
  const inWindow = (source: ActivitySource) => {
    const reference = text(source.payload.readingSessionRef);
    if (scope.readingSessionRef && reference) return reference === scope.readingSessionRef;
    const linked = text(source.payload.readingSessionId);
    if (scope.sessionId && linked) return linked === scope.sessionId;
    const at = Date.parse(source.createdAt);
    if (Number.isNaN(at)) return false;
    if (scope.lessonId && source.lessonId === scope.lessonId) return at >= started - DAY && at <= completed + DAY;
    return source.activityType === 'PRE_READING' ? at >= started - DAY && at <= completed : at >= started && at <= completed + DAY;
  };
  const sameLearner = (source: ActivitySource) => {
    if (scope.lessonId && source.lessonId && scope.lessonId !== source.lessonId) return false;
    if (!scope.tutorStudentId && !scope.lessonId) return true;
    if (scope.tutorStudentId && source.tutorStudentId) return source.tutorStudentId === scope.tutorStudentId;
    return Boolean(scope.lessonId) && source.lessonId === scope.lessonId;
  };
  const latest = new Map<string, ReadingActivity>();
  const exact = (source: ActivitySource) => Boolean(
    (scope.readingSessionRef && source.payload.readingSessionRef === scope.readingSessionRef)
    || (scope.sessionId && source.payload.readingSessionId === scope.sessionId));
  const sorted = [...sources].sort((a, b) => Number(exact(b)) - Number(exact(a)) || Date.parse(b.createdAt) - Date.parse(a.createdAt));
  for (const source of sorted) {
    const key = `${source.activityType}:${scope.tutorStudentId ? '' : source.tutorStudentId ?? ''}`;
    if (latest.has(key) || source.payload.scripted === true) continue;
    if (!inWindow(source) || !sameLearner(source)) continue;
    const activity = toReadingActivity(source);
    if (activity) latest.set(key, activity);
  }
  const rank = (activity: ReadingActivity) => ORDER.indexOf(activity.activityType);
  return [...latest.values()].sort((a, b) => rank(a) - rank(b) || (a.learnerName ?? '').localeCompare(b.learnerName ?? '', 'ko'));
}

/** 활동 세션 원장(GET /v1/activity-sessions/{id})을 기록 모양으로. 꼬마 기자단 지면(layout)은 paper와 같은 칸을 쓴다. */
export function sessionToSource(session: ActivitySessionDetail): ActivitySource | null {
  if (!ORDER.includes(session.activity as StoryActivityType)) return null;
  const activityType = session.activity as StoryActivityType;
  const work = session.works?.at(-1);
  const answers = (session.turns ?? []).map((turn) => ({ question: turn.question ?? '', answer: turn.child ?? '' }));
  return {
    id: session.id,
    activityType,
    createdAt: work?.createdAt ?? session.finishedAt ?? session.startedAt,
    lessonId: session.lessonId,
    tutorStudentId: session.tutorStudentId,
    mail: work?.mail,
    payload: {
      scripted: false,
      sessionId: session.id,
      readingSessionRef: work?.layout?.readingSessionRef,
      images: session.images ?? [],
      thought: session.thought ?? '',
      answers,
      work: work ? { id: work.id, title: work.title ?? '', body: work.body ?? '', paper: work.layout ?? {}, panels: work.layout?.panels } : {},
    },
  };
}

/**
 * 보호자가 선생님 수업 리포트를 볼 때 펼쳐 볼 활동 세션. 서버는 보호자에게 연결된 학생의 세션을 모두 준다.
 * - 한 학생 수업이면 그 학생 세션만.
 * - 반 수업이면 같은 수업(lessonId) 세션만. 연결된 아이 것만 오므로 다른 아이 활동은 섞이지 않는다.
 * 정확히 연결된 회차와 과거 데이터의 시간 범위를 먼저 고른다. 최근 세 개 제한으로 이전 회차가 사라지지 않게 한다.
 */
export function pickParentSessions(
  sessions: ActivitySessionSummary[],
  report: { storyId: string; tutorStudentId?: string | null; lessonId?: string | null; sessionKind?: string | null; readingSessionRef?: string | null; completedAt?: string; durationSeconds?: number | null },
): ActivitySessionSummary[] {
  const matches = (session: ActivitySessionSummary) => {
    if (session.storyId !== report.storyId) return false;
    if (report.sessionKind === 'CLASS') return Boolean(report.lessonId) && session.lessonId === report.lessonId;
    return Boolean(report.tutorStudentId) && session.tutorStudentId === report.tutorStudentId;
  };
  return sessions.filter(matches).filter((session) => {
    if (report.readingSessionRef && session.readingSessionRef) return report.readingSessionRef === session.readingSessionRef;
    if (!report.completedAt) return true;
    const completed = Date.parse(report.completedAt);
    const started = completed - Math.max(0, report.durationSeconds ?? 0) * 1000;
    const at = Date.parse(session.finishedAt ?? session.startedAt);
    return at >= started - DAY && at <= completed + DAY;
  });
}
