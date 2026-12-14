import type { PlayTurn } from '@/entities/play-session';
import type { StoryRuntimePackage } from '@/entities/story';
import type { ReportAnalysis, StoryEndStatus } from '@/entities/story-completion';

import type { ReadingActivity } from './reading-activities';
import { isNarrationTurn, sceneNumberOf, sceneTitleOf } from './session-report';

/**
 * 보호자 리포트 개편(Figma TR-06 · PAR-11)의 순수 계산. 저장된 대화 줄과 활동 기록을 "아이의 독서 여정"
 * 세 단계(읽기 전 · 읽는 중 · 읽은 후)로 묶는다. 아이 말과 큐돌이 말은 원문 그대로 쓰고, 단계마다 붙는
 * 한 줄 발견은 기록에서 바로 셀 수 있는 사실만 쓴다(새 AI 생성 없음).
 */

export type JourneyLine = {
  key: string;
  who: 'qdori' | 'child';
  text: string;
  /** 말 없이 고른 것 - "'X'를 골랐어요"로 쓰고 따옴표를 붙이지 않는다. */
  chosen?: boolean;
  /** 왼쪽 말풍선을 큐돌이가 아닌 사람이 말했을 때 그 이름. 꼬마 기자단은 책 속 친구(헨젤 등)가 답한다. */
  speaker?: string;
};

export type JourneyPhaseKey = 'before' | 'during' | 'after' | 'stopped';

export type JourneyPhase = {
  /** 화면 목록 key. 읽은 후 단계는 활동마다 하나라 key가 겹칠 수 있다. */
  id: string;
  key: JourneyPhaseKey;
  stage: string;
  title: string;
  lines: JourneyLine[];
  /** 처음에 보여 줄 줄 수. 나머지는 "대화 N개 더 보기"로 편다. */
  previewCount: number;
  note: string | null;
  /** 읽은 후 결과물(로봇 설계도·기사·동화). */
  results: ReadingActivity[];
};

export const PHASE_STAGE: Record<JourneyPhaseKey, string> = {
  before: '읽기 전',
  during: '읽는 중',
  after: '읽은 후',
  stopped: '여기까지',
};

/** 받침이 있으면 '을', 없으면 '를'. 한글이 아니면 '를'. */
export function objectParticle(word: string) {
  const last = word.trim().replace(/['"’”)\]]+$/, '').at(-1) ?? '';
  const code = last.charCodeAt(0);
  if (code < 0xac00 || code > 0xd7a3) return '를';
  return (code - 0xac00) % 28 === 0 ? '를' : '을';
}

/** "'바다 그림'을 골랐어요" / "'불 켜 주기', '옆에 있어 주기'를 골랐어요". */
export function choiceLine(labels: readonly string[]) {
  const quoted = labels.map((label) => `'${label.trim()}'`).join(', ');
  return `${quoted}${objectParticle(labels.at(-1) ?? '')} 골랐어요`;
}

const isChildText = (turn: PlayTurn) => turn.role === 'CHILD' && Boolean(turn.text?.trim());
const isQdoriText = (turn: PlayTurn) => turn.role === 'CHARACTER' && Boolean(turn.text?.trim()) && !isNarrationTurn(turn);

/** 이야기 속 대화 - 아이가 말했거나 예시를 골라 행동이 실행된 장면의 대화만, 순서대로. */
export function duringLines(storyPackage: StoryRuntimePackage, turns: readonly PlayTurn[]): { lines: JourneyLine[]; firstSceneId: string | null } {
  const ordered = [...turns].sort((a, b) => a.seq - b.seq);
  const activeScenes = new Set(
    ordered.filter((turn) => isChildText(turn) || (turn.event === 'ACTION_CONFIRMED' && turn.viaSuggestion)).map((turn) => turn.sceneId),
  );
  const lines: JourneyLine[] = [];
  let firstSceneId: string | null = null;
  for (const turn of ordered) {
    if (!activeScenes.has(turn.sceneId)) continue;
    if (isChildText(turn)) {
      lines.push({ key: `t${turn.seq}`, who: 'child', text: (turn.text ?? '').trim() });
    } else if (isQdoriText(turn)) {
      lines.push({ key: `t${turn.seq}`, who: 'qdori', text: (turn.text ?? '').trim() });
    } else if (turn.event === 'ACTION_CONFIRMED' && turn.viaSuggestion) {
      const label = turn.suggestionLabel?.trim() || fallbackMeaning(storyPackage, turn.familyId);
      if (label) lines.push({ key: `t${turn.seq}`, who: 'child', text: choiceLine([label]), chosen: true });
    } else {
      continue;
    }
    if (!firstSceneId) firstSceneId = turn.sceneId;
  }
  return { lines, firstSceneId };
}

function fallbackMeaning(storyPackage: StoryRuntimePackage, familyId: string | null | undefined) {
  if (!familyId) return '';
  return storyPackage.manifest.fallbackFamilies.find((family) => family.id === familyId)?.meaning ?? '';
}

/** 기록된 질문 수 - 분석이 나눈 질문이 있으면 그것, 없으면 저장된 질문 기록 수. */
export function askedCount(analysis: ReportAnalysis | null | undefined, savedQuestionCount: number) {
  const questions = analysis?.status === 'READY' ? (analysis.questions ?? []).filter((question) => question.kind === 'QUESTION') : [];
  return questions.length > 0 ? questions.length : savedQuestionCount;
}

/**
 * 활동의 질문 · 답을 대화 줄로. 보통은 큐돌이가 묻고 아이가 답한다.
 * 꼬마 기자단은 거꾸로 아이(기자)가 묻고 책 속 친구가 답하므로, 질문을 아이 말로 · 답을 그 친구 말로 쓴다.
 */
export function activityLines(activity: ReadingActivity): JourneyLine[] {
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

const endsWithQuestion = (text: string) => /[?？]\s*["”']?\s*$/.test(text);

export type JourneyInput = {
  storyPackage: StoryRuntimePackage;
  turns: readonly PlayTurn[];
  activities: readonly ReadingActivity[];
  endStatus: StoryEndStatus | null | undefined;
  readThroughSceneId: string | null | undefined;
  askedQuestions: number;
};

/** 리포트 02 "아이의 독서 여정" - 기록이 있는 단계만 만든다. 중간에 멈췄으면 마지막에 "여기까지"를 붙인다. */
export function journeyPhases({ storyPackage, turns, activities, endStatus, readThroughSceneId, askedQuestions }: JourneyInput): JourneyPhase[] {
  const phases: JourneyPhase[] = [];
  const pre = activities.filter((activity) => activity.activityType === 'PRE_READING');
  const after = activities.filter((activity) => activity.activityType !== 'PRE_READING');

  const preLines = pre.flatMap((activity) => activityLines(activity));
  if (preLines.length > 0) {
    const childAsked = preLines.some((line) => line.who === 'child' && endsWithQuestion(line.text));
    phases.push({
      id: 'before',
      key: 'before',
      stage: PHASE_STAGE.before,
      title: '표지 살펴보기',
      lines: preLines,
      previewCount: 2,
      note: childAsked ? '표지를 보고 궁금한 것을 먼저 말했어요.' : null,
      results: [],
    });
  }

  const during = duringLines(storyPackage, turns);
  if (during.lines.length > 0) {
    const spoken = during.lines.filter((line) => line.who === 'child' && !line.chosen).length;
    const chosen = during.lines.filter((line) => line.chosen);
    const note = askedQuestions > 0
      ? '아이가 먼저 궁금한 것을 물어봤어요'
      : spoken > 0
        ? `큐돌이와 ${spoken}번 말을 주고받았어요.`
        : chosen.length > 0
          ? '말 대신 예시를 골라 이야기를 이어 갔어요.'
          : null;
    phases.push({
      id: 'during',
      key: 'during',
      stage: PHASE_STAGE.during,
      title: sceneTitleOf(storyPackage, during.firstSceneId) || storyPackage.reportCopy.storyTitle,
      lines: during.lines,
      previewCount: 4,
      note,
      results: [],
    });
  }

  if (endStatus === 'EXITED') {
    const total = storyPackage.presentation.scenes.length;
    const through = sceneNumberOf(storyPackage, readThroughSceneId);
    phases.push({
      id: 'stopped',
      key: 'stopped',
      stage: PHASE_STAGE.stopped,
      title: sceneTitleOf(storyPackage, readThroughSceneId) || '읽다가 멈췄어요',
      lines: [],
      previewCount: 0,
      note: through ? `${total}장 중 ${through}장까지 읽었어요` : '이야기를 읽다가 멈췄어요',
      results: [],
    });
    return phases;
  }

  // 읽은 후 활동은 하나씩 단계를 만든다. 한 단계로 묶으면 첫 활동 이름 아래에 다른 활동 대화가 섞인다(Q-108 12-14).
  for (const activity of after) {
    phases.push({
      id: `after-${activity.id}`,
      key: 'after',
      stage: PHASE_STAGE.after,
      title: activity.label,
      lines: activityLines(activity),
      previewCount: 2,
      note: null,
      results: [activity],
    });
  }
  return phases;
}

export type ReportMetrics = {
  storyValue: string;
  askedValue: string;
  activityValue: string;
  timeValue: string;
};

export function reportMetrics({
  endStatus,
  askedQuestions,
  activities,
  durationSeconds,
}: {
  endStatus: StoryEndStatus | null | undefined;
  askedQuestions: number;
  activities: readonly ReadingActivity[];
  durationSeconds: number | null | undefined;
}): ReportMetrics {
  const afterCount = activities.filter((activity) => activity.activityType !== 'PRE_READING').length;
  return {
    storyValue: endStatus === 'EXITED' ? '중도' : '완독',
    askedValue: `${askedQuestions}개`,
    activityValue: `${afterCount}개`,
    timeValue: typeof durationSeconds === 'number' && durationSeconds > 0 ? `${Math.max(1, Math.round(durationSeconds / 60))}분` : '-',
  };
}

/** 머리 칩 - 본편 완료/중도 종료, 독후 활동 완료. */
export function reportChips(endStatus: StoryEndStatus | null | undefined, activities: readonly ReadingActivity[]) {
  const chips = [endStatus === 'EXITED' ? '중도 종료' : '본편 완료'];
  if (activities.some((activity) => activity.activityType !== 'PRE_READING')) chips.push('독후 활동 완료');
  return chips;
}

const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토'];

/** "2026. 12. 07 (월)". */
export function formatReportDate(value: string | null | undefined) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}. ${pad(date.getMonth() + 1)}. ${pad(date.getDate())} (${WEEKDAY[date.getDay()]})`;
}

/** "12월 2일". */
export function formatMonthDay(value: string | null | undefined) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getMonth() + 1}월 ${date.getDate()}일`;
}

/** "12월 2일 (수)". */
export function formatMonthDayWeek(value: string | null | undefined) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getMonth() + 1}월 ${date.getDate()}일 (${WEEKDAY[date.getDay()]})`;
}

/** "오후 4:12". */
export function formatClock(value: string | null | undefined) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return '';
  const hours = date.getHours();
  return `${hours < 12 ? '오전' : '오후'} ${hours % 12 === 0 ? 12 : hours % 12}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** 분 단위 이용 시간 - "18분". 없으면 빈 문자열. */
export function formatMinutes(durationSeconds: number | null | undefined) {
  return typeof durationSeconds === 'number' && durationSeconds > 0 ? `${Math.max(1, Math.round(durationSeconds / 60))}분` : '';
}

/** 머리 카드 아래 한 줄 - "처음부터 끝까지 읽고 나만의 로봇 만들기까지 했어요." */
export function readingSentence({
  storyPackage,
  endStatus,
  readFromSceneId,
  readThroughSceneId,
  activities,
}: {
  storyPackage: StoryRuntimePackage;
  endStatus: StoryEndStatus | null | undefined;
  readFromSceneId: string | null | undefined;
  readThroughSceneId: string | null | undefined;
  activities: readonly ReadingActivity[];
}) {
  if (endStatus === 'EXITED') {
    const through = sceneNumberOf(storyPackage, readThroughSceneId);
    return through ? `${storyPackage.presentation.scenes.length}장 중 ${through}장까지 읽었어요.` : '이야기를 읽다가 멈췄어요.';
  }
  const fromStart = !readFromSceneId || readFromSceneId === storyPackage.presentation.scenes[0]?.id;
  const start = fromStart ? '처음부터 끝까지 읽' : '이어서 끝까지 읽';
  const after = activities.find((activity) => activity.activityType !== 'PRE_READING');
  return after ? `${start}고 ${after.label}까지 했어요.` : `${start}었어요.`;
}
