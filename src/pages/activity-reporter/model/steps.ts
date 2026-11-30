import { interviewScript, oneLine, paperScript, writingScript } from './script';

/**
 * 꼬마 기자단 화면 단계. 화면은 이 상태만 보고 그린다.
 * 흐름: 활동 고르기 → 취재 요청 → 기자증 → 인터뷰 대상 → 인터뷰 → 생각 한마디 → 기사 만드는 중 → 신문 → 자격증 → 완료.
 */
export type ReporterScreen = 'pick' | 'request' | 'pass' | 'who' | 'interview' | 'thought' | 'writing' | 'paper' | 'license' | 'done';
/** greet: 두두 인사와 마이크. listening: 아이가 묻는 중. answer: 두두가 답한 뒤. */
export type InterviewPhase = 'greet' | 'listening' | 'answer';
export type ReporterOverlay = 'hint' | 'note' | 'finish' | null;

export type ReporterState = {
  screen: ReporterScreen;
  /** 기자증이 회색(발급 전)에서 보라(발급 뒤)로 바뀌었는지. */
  passIssued: boolean;
  phase: InterviewPhase;
  /** 지금 차례의 대본 번호. */
  turn: number;
  /** 취재 노트에 적힌 발견 수. */
  notes: number;
  overlay: ReporterOverlay;
  /** 기사 만드는 중 화면에서 끝난 단계 수. */
  writingDone: number;
  paused: boolean;
};

export type ReporterAction =
  | { type: 'next' }
  | { type: 'issuePass' }
  | { type: 'mic' }
  | { type: 'askMore' }
  | { type: 'openHint' }
  | { type: 'openNote' }
  | { type: 'closeOverlay' }
  | { type: 'writeArticle' }
  | { type: 'finishInterview' }
  | { type: 'tick' }
  | { type: 'pause' }
  | { type: 'resume' };

export const TURN_COUNT = interviewScript.turns.length;
export const WRITING_STEP_COUNT = writingScript.steps.length;

export const initialReporterState: ReporterState = {
  screen: 'pick',
  passIssued: false,
  phase: 'greet',
  turn: 0,
  notes: 0,
  overlay: null,
  writingDone: 0,
  paused: false,
};

/** 버튼 하나로 넘어가는 화면의 다음 화면. 인터뷰와 기사 만드는 중은 따로 넘긴다. */
const NEXT_SCREEN: Partial<Record<ReporterScreen, ReporterScreen>> = {
  pick: 'request',
  request: 'pass',
  pass: 'who',
  who: 'interview',
  thought: 'writing',
  paper: 'license',
  license: 'done',
};

/** 답을 들은 뒤 더 물어볼 질문이 남았는지. */
export function canAskMore(state: ReporterState): boolean {
  return state.screen === 'interview' && state.phase === 'answer' && state.turn + 1 < TURN_COUNT;
}

function interviewReducer(state: ReporterState, action: ReporterAction): ReporterState {
  // 덮개가 떠 있으면 덮개 버튼만 듣는다.
  if (state.overlay) {
    if (action.type === 'closeOverlay') return { ...state, overlay: null };
    if (action.type === 'writeArticle' && state.overlay === 'note' && state.notes > 0) return { ...state, overlay: 'finish' };
    if (action.type === 'finishInterview' && state.overlay === 'finish') return { ...state, overlay: null, screen: 'thought' };
    return state;
  }
  switch (action.type) {
    case 'mic': {
      if (state.phase === 'greet') return { ...state, phase: 'listening' };
      if (state.phase !== 'listening') return state;
      const answered = { ...state, phase: 'answer' as const, notes: state.turn + 1 };
      // 두두의 답 대사가 없는 질문은 발견만 노트에 적고 노트를 펼쳐 보여 준다.
      return interviewScript.turns[state.turn]?.answer ? answered : { ...answered, overlay: 'note' };
    }
    case 'askMore':
      return canAskMore(state) ? { ...state, phase: 'listening', turn: state.turn + 1 } : state;
    case 'openHint':
      return { ...state, overlay: 'hint' };
    case 'openNote':
      return { ...state, overlay: 'note' };
    default:
      return state;
  }
}

export function reporterReducer(state: ReporterState, action: ReporterAction): ReporterState {
  if (action.type === 'resume') return state.paused ? { ...state, paused: false } : state;
  // 멈춘 동안에는 타이머가 보낸 것까지 모두 흘려보낸다.
  if (state.paused) return state;
  if (action.type === 'pause') return { ...state, paused: true };

  if (state.screen === 'interview') return interviewReducer(state, action);

  if (state.screen === 'pass' && action.type === 'issuePass') return { ...state, passIssued: true };

  if (state.screen === 'writing' && action.type === 'tick') {
    if (state.writingDone + 1 >= WRITING_STEP_COUNT) return { ...state, writingDone: WRITING_STEP_COUNT, screen: 'paper' };
    return { ...state, writingDone: state.writingDone + 1 };
  }

  if (action.type === 'next') {
    const next = NEXT_SCREEN[state.screen];
    return next ? { ...state, screen: next } : state;
  }
  return state;
}

/**
 * 취재를 마쳤을 때 서버에 남길 내용. 아이가 물은 질문과 두두의 답, 취재 노트의 발견, 신문에 실린 글이다.
 * 지금은 고정 대본의 예시가 들어가므로 scripted로 표시해 둔다. 질문은 취재 노트에 적힌 데까지만 담는다.
 */
export function reporterPayload(state: Pick<ReporterState, 'notes'>) {
  return {
    scripted: true,
    interviewee: interviewScript.interviewee,
    questions: interviewScript.turns.slice(0, state.notes).map((turn) => ({
      question: oneLine(turn.question),
      answer: turn.answer ? oneLine(turn.answer) : null,
      finding: turn.finding,
    })),
    thought: paperScript.thought,
    article: { headline: oneLine(paperScript.headline), body: paperScript.body },
  };
}
