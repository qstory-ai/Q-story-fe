import { CERT_FIELDS, QUESTIONS, type ActivityId } from './script';

/**
 * 화면 단계.
 * pick(01) → intro(02) → ask(03·06·07) → listening(04) → reply(05) → review(08)
 * → building(09) → sheet(10) → confirm(11) → certificate(12) → done(13)
 * more는 "더 말할래"를 눌러 한 번 더 듣는 상태다(시안에 따로 없어 04 배치를 쓴다).
 */
export type RobotStep =
  | 'pick'
  | 'intro'
  | 'ask'
  | 'listening'
  | 'reply'
  | 'more'
  | 'review'
  | 'building'
  | 'sheet'
  | 'confirm'
  | 'certificate'
  | 'done';

export type RobotState = {
  step: RobotStep;
  /** 지금 묻는 질문 번호(0부터) */
  question: number;
  /** 답을 받은 질문 수 */
  answered: number;
  /** 활동 고르기 화면에서 고른 카드 */
  selected: ActivityId;
  noteOpen: boolean;
  paused: boolean;
};

export type RobotAction =
  | { type: 'select'; id: ActivityId }
  | { type: 'start' }
  | { type: 'mic' }
  | { type: 'speakMore' }
  | { type: 'nextQuestion' }
  | { type: 'build' }
  | { type: 'built' }
  | { type: 'sheetDone' }
  | { type: 'keep' }
  | { type: 'fix' }
  | { type: 'receive' }
  | { type: 'openNote' }
  | { type: 'closeNote' }
  | { type: 'pause' }
  | { type: 'resume' };

export type RobotStart = 'pick' | 'intro';

export const createRobotState = (start: RobotStart = 'intro'): RobotState => ({
  step: start,
  question: 0,
  answered: 0,
  selected: 'robot',
  noteOpen: false,
  paused: false,
});

const LAST_QUESTION = QUESTIONS.length - 1;

/** 다시 마이크를 눌러 답이 들어왔을 때 갈 곳 */
function afterAnswer(state: RobotState): RobotState {
  const answered = Math.max(state.answered, state.question + 1);
  // 첫 질문 뒤에만 맞장구 화면(05)이 있다. 둘째는 바로 셋째 질문(07)으로, 셋째는 설계 노트(08)로 간다.
  if (state.question === 0) return { ...state, step: 'reply', answered };
  if (state.question < LAST_QUESTION) return { ...state, step: 'ask', question: state.question + 1, answered };
  return { ...state, step: 'review', answered };
}

export function robotReducer(state: RobotState, action: RobotAction): RobotState {
  if (action.type === 'resume') return { ...state, paused: false };
  // 멈춘 동안에는 덮개 밑의 버튼이 눌려도 단계가 넘어가지 않게 한다.
  if (state.paused) return state;

  switch (action.type) {
    case 'pause':
      return { ...state, paused: true };
    case 'select':
      return state.step === 'pick' ? { ...state, selected: action.id } : state;
    case 'start':
      if (state.step === 'pick') return { ...state, step: 'intro' };
      if (state.step === 'intro') return { ...state, step: 'ask', question: 0 };
      return state;
    case 'mic':
      if (state.step === 'ask') return { ...state, step: 'listening', noteOpen: false };
      if (state.step === 'listening') return afterAnswer(state);
      // 더 말한 내용은 받아 적을 예시가 시안에 없어 원래 화면으로만 돌아간다.
      if (state.step === 'more') return { ...state, step: state.question === 0 ? 'reply' : 'review' };
      return state;
    case 'speakMore':
      return state.step === 'reply' || state.step === 'review' ? { ...state, step: 'more', noteOpen: false } : state;
    case 'nextQuestion':
      return state.step === 'reply' ? { ...state, step: 'ask', question: 1 } : state;
    case 'build':
      return state.step === 'review' ? { ...state, step: 'building' } : state;
    case 'built':
      return state.step === 'building' ? { ...state, step: 'sheet' } : state;
    case 'sheetDone':
      return state.step === 'sheet' ? { ...state, step: 'confirm' } : state;
    case 'keep':
      return state.step === 'confirm' ? { ...state, step: 'certificate' } : state;
    case 'fix':
      // 고치는 화면이 시안에 없어 첫 질문부터 다시 말하게 한다.
      return state.step === 'confirm' ? { ...state, step: 'ask', question: 0, answered: 0 } : state;
    case 'receive':
      return state.step === 'certificate' ? { ...state, step: 'done' } : state;
    case 'openNote':
      return isInterviewStep(state.step) && state.step !== 'review' ? { ...state, noteOpen: true } : state;
    case 'closeNote':
      return { ...state, noteOpen: false };
    default:
      return state;
  }
}

/** 설계도와 말풍선이 나오는 방 화면인지 */
export function isInterviewStep(step: RobotStep): boolean {
  return step === 'ask' || step === 'listening' || step === 'reply' || step === 'more' || step === 'review';
}

export type BlueprintRow = { status: 'done' | 'active' | 'pending'; label: string; number: number };

/** 설계도 세 줄의 상태. 완료 글이 시안에 없는 단계(이유)는 답한 뒤에도 진행 중으로 둔다. */
export function blueprintRows(state: Pick<RobotState, 'question' | 'answered'>): BlueprintRow[] {
  return QUESTIONS.map((q, index) => {
    if (index < state.answered && q.doneLabel) return { status: 'done', label: q.doneLabel, number: index + 1 };
    return { status: index === state.question ? 'active' : 'pending', label: q.stepLabel, number: index + 1 };
  });
}

/** 설계도 미리보기 그림. 시안에는 빈 윤곽과 채운 그림 두 가지만 있다. */
export function blueprintRobot(state: Pick<RobotState, 'answered'>): 'robot-silhouette.svg' | 'robot-filled.svg' {
  return state.answered >= 1 ? 'robot-filled.svg' : 'robot-silhouette.svg';
}

export type NoteItem = { question: string; answer: string };

/** 설계 노트에 지금까지 적힌 답 */
export function noteItems(state: Pick<RobotState, 'answered'>): NoteItem[] {
  return QUESTIONS.slice(0, state.answered).map((q) => ({ question: q.noteQuestion, answer: q.noteAnswer }));
}

export const isNoteComplete = (state: Pick<RobotState, 'answered'>) => state.answered >= QUESTIONS.length;

/** 다른 활동 카드를 골랐을 때 갈 주소. 수업으로 시작한 활동은 그 맥락도 함께 넘긴다. */
export const activityPath = (storyId: string, id: ActivityId, search = '') => `/stories/${storyId}/activities/${id}${search}`;

/**
 * 활동을 마쳤을 때 서버에 남길 내용. 설계 노트에 적힌 답과 자격증에 적힌 로봇 이름이다.
 * 지금은 고정 대본의 예시가 들어가므로 scripted로 표시해 둔다.
 */
export function robotPayload(state: Pick<RobotState, 'answered'>) {
  return {
    scripted: true,
    answers: noteItems(state),
    robotName: CERT_FIELDS.find((field) => field.label === '만든 로봇')?.value ?? null,
  };
}
