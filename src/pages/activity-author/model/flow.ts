import { ISLAND_OPTIONS, NOTES, SPOT_OPTIONS } from './script';

/**
 * 동화작가 활동의 화면 단계(피그마 「오늘은 내가 동화작가」 1193:3795, 프레임 01~14).
 * 화면은 이 리듀서가 돌려주는 상태만 보고 그린다.
 */
export type AuthorStep =
  | 'pickActivity' // 01 활동 고르기
  | 'intro' // 02 큐돌이의 부탁
  | 'pickSpot' // 03 새 장면 자리
  | 'recall' // 04 책 읽을 때 한 생각
  | 'scene1Ask' // 05 장면 1 묻기
  | 'scene1Listen' // 07 배치, 장면 1 듣는 중
  | 'pickIsland' // 06 섬 고르기
  | 'scene2Listen' // 07 장면 2 듣는 중
  | 'scene2Followup' // 08 이어 묻기
  | 'scene2More' // 07 배치, 더 말하는 중
  | 'generating' // 10 그리는 중
  | 'made' // 11 새 장면이 생김
  | 'view' // 12 새 장면 보기
  | 'fixAsk' // 13 고치기
  | 'fixListen' // 13 배치, 고칠 곳 듣는 중
  | 'done'; // 14 완료

export type AuthorState = {
  step: AuthorStep;
  /** 이야기 노트에 적힌 장면 수. */
  noteCount: number;
  /** "이야기 노트에 적었어!" 알림(09). */
  toast: boolean;
  notesOpen: boolean;
  paused: boolean;
};

export type AuthorAction =
  | { type: 'next' }
  | { type: 'confirmRecall' }
  | { type: 'retryRecall' }
  | { type: 'mic' }
  | { type: 'pickIsland' }
  | { type: 'speakFreely' }
  | { type: 'sayMore' }
  | { type: 'sayDone' }
  | { type: 'generated' }
  | { type: 'like' }
  | { type: 'fix' }
  | { type: 'openNotes' }
  | { type: 'closeNotes' }
  | { type: 'pause' }
  | { type: 'resume' };

export const initialAuthorState: AuthorState = {
  step: 'pickActivity',
  noteCount: 0,
  toast: false,
  notesOpen: false,
  paused: false,
};

const WORK_STEPS: readonly AuthorStep[] = ['scene1Ask', 'scene1Listen', 'scene2Listen', 'scene2Followup', 'scene2More', 'fixAsk', 'fixListen'];
const LISTEN_STEPS: readonly AuthorStep[] = ['scene1Listen', 'scene2Listen', 'scene2More', 'fixListen'];

/** 장면 미리보기와 큐돌이 말풍선이 있는 작업 화면인가. */
export const isWorkStep = (step: AuthorStep) => WORK_STEPS.includes(step);
export const isListening = (step: AuthorStep) => LISTEN_STEPS.includes(step);

/** 큰 버튼 하나로 넘어가는 화면의 다음 단계. */
const NEXT: Partial<Record<AuthorStep, AuthorStep>> = {
  pickActivity: 'intro',
  intro: 'pickSpot',
  pickSpot: 'recall',
  made: 'view',
};

function go(state: AuthorState, step: AuthorStep, patch: Partial<AuthorState> = {}): AuthorState {
  return { ...state, toast: false, ...patch, step };
}

function onMic(state: AuthorState): AuthorState {
  switch (state.step) {
    case 'scene1Ask':
      return go(state, 'scene1Listen');
    case 'scene1Listen':
      return go(state, 'pickIsland', { noteCount: 1 });
    case 'scene2Listen':
      return go(state, 'scene2Followup', { noteCount: 2 });
    case 'scene2More':
      // 더 말한 것을 노트에 적었다고 알려 준다.
      return go(state, 'scene2Followup', { toast: true });
    case 'fixAsk':
      return go(state, 'fixListen');
    case 'fixListen':
      return go(state, 'generating');
    default:
      return state;
  }
}

export function authorReducer(state: AuthorState, action: AuthorAction): AuthorState {
  if (action.type === 'pause') return state.paused ? state : { ...state, paused: true };
  if (action.type === 'resume') return state.paused ? { ...state, paused: false } : state;
  // 일시정지 덮개가 떠 있는 동안에는 뒤 화면이 넘어가지 않게 한다.
  if (state.paused) return state;

  if (action.type === 'closeNotes') return state.notesOpen ? { ...state, notesOpen: false, toast: false } : state;
  // 노트가 열려 있으면 닫기만 받는다.
  if (state.notesOpen) return state;

  const at = (step: AuthorStep) => state.step === step;
  switch (action.type) {
    case 'openNotes':
      return isWorkStep(state.step) ? { ...state, notesOpen: true } : state;
    case 'next': {
      const next = NEXT[state.step];
      return next ? go(state, next) : state;
    }
    case 'confirmRecall':
    case 'retryRecall':
      // 시안에 다시 말하는 화면이 따로 없어 둘 다 장면 1 이야기로 간다.
      return at('recall') ? go(state, 'scene1Ask') : state;
    case 'mic':
      return onMic(state);
    case 'pickIsland':
    case 'speakFreely':
      return at('pickIsland') ? go(state, 'scene2Listen') : state;
    case 'sayMore':
      return at('scene2Followup') ? go(state, 'scene2More') : state;
    case 'sayDone':
      return at('scene2Followup') ? go(state, 'generating') : state;
    case 'generated':
      return at('generating') ? go(state, 'made') : state;
    case 'like':
      return at('view') ? go(state, 'done') : state;
    case 'fix':
      return at('view') ? go(state, 'fixAsk') : state;
    default:
      return state;
  }
}

/**
 * 활동을 마쳤을 때 서버에 남길 내용. 고른 자리와 섬, 이야기 노트에 적힌 장면이다.
 * 지금은 고정 대본의 예시가 들어가므로 scripted로 표시해 둔다. 장면은 노트에 적힌 데까지만 담는다.
 */
export function authorPayload(state: Pick<AuthorState, 'noteCount'>) {
  const picked = (options: readonly { id: string; title: string; selected: boolean }[]) => {
    const option = options.find((entry) => entry.selected);
    return option ? { id: option.id, title: option.title } : null;
  };
  return {
    scripted: true,
    spot: picked(SPOT_OPTIONS),
    island: picked(ISLAND_OPTIONS),
    scenes: NOTES.slice(0, state.noteCount).map((note) => ({ head: note.head, line: note.line })),
  };
}
