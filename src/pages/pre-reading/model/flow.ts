import { preReadingScript } from './script';

/**
 * 독서 전 활동 화면 단계. 괄호는 피그마 프레임 번호다.
 * intro(01) → ask(02) → prompt(03) → listening(04) → heard(05) → thinking(06) → reply(07)
 * → closing1(08) → closing2(09) → done(10)
 */
export type PreReadingStage =
  | 'intro'
  | 'ask'
  | 'prompt'
  | 'listening'
  | 'heard'
  | 'thinking'
  | 'reply'
  | 'closing1'
  | 'closing2'
  | 'done';

export type PreReadingState = {
  stage: PreReadingStage;
  /** 큐돌이 대답까지 끝난 대화 횟수. 말하기를 다시 누르면 늘어난다. */
  turns: number;
  paused: boolean;
};

export type PreReadingAction =
  | { type: 'start' }
  /** 시간이 지나 저절로 넘어감(큐돌이 말이 끝난 것으로 본다). */
  | { type: 'tick' }
  | { type: 'mic' }
  | { type: 'speak' }
  | { type: 'stop' }
  | { type: 'next' }
  | { type: 'pause' }
  | { type: 'resume' };

export const initialPreReadingState: PreReadingState = { stage: 'intro', turns: 0, paused: false };

const TICK_NEXT: Partial<Record<PreReadingStage, PreReadingStage>> = {
  ask: 'prompt',
  heard: 'thinking',
  thinking: 'reply',
  closing1: 'closing2',
  closing2: 'done',
};

const AUTO_ADVANCE_MS: Partial<Record<PreReadingStage, number>> = {
  ask: 4000,
  heard: 1200,
  thinking: 1600,
  closing1: 3500,
  closing2: 3000,
};

/** 이 단계에 머무는 시간(ms). 아이가 눌러야 넘어가는 단계는 null. */
export function autoAdvanceMs(stage: PreReadingStage): number | null {
  return AUTO_ADVANCE_MS[stage] ?? null;
}

const CHAT_STAGES: PreReadingStage[] = ['heard', 'thinking', 'reply'];

export function isChatStage(stage: PreReadingStage): boolean {
  return CHAT_STAGES.includes(stage);
}

export function preReadingReducer(state: PreReadingState, action: PreReadingAction): PreReadingState {
  if (action.type === 'resume') return state.paused ? { ...state, paused: false } : state;
  // 멈춘 동안에는 아무것도 넘어가지 않는다.
  if (state.paused) return state;
  const go = (stage: PreReadingStage): PreReadingState => ({ ...state, stage });

  switch (action.type) {
    case 'pause':
      return { ...state, paused: true };
    case 'start':
      return state.stage === 'intro' ? go('ask') : state;
    case 'tick': {
      const next = TICK_NEXT[state.stage];
      if (!next) return state;
      return next === 'reply' ? { ...state, stage: next, turns: state.turns + 1 } : go(next);
    }
    case 'mic':
      if (state.stage === 'ask' || state.stage === 'prompt') return go('listening');
      if (state.stage === 'listening') return go('heard');
      return state;
    case 'speak':
      return state.stage === 'reply' ? go('listening') : state;
    case 'stop':
      return isChatStage(state.stage) ? go('closing1') : state;
    case 'next':
      if (state.stage === 'closing1') return go('closing2');
      if (state.stage === 'closing2') return go('done');
      return state;
    default:
      return state;
  }
}

/**
 * 활동이 끝났을 때 서버에 남길 내용. 큐돌이 질문과 끝까지 주고받은 대화다.
 * 지금은 고정 대본의 예시 답이 들어가므로 scripted로 표시해 둔다. 음성 인식이 붙으면 아이 말로 바꾼다.
 */
export function preReadingPayload(state: PreReadingState) {
  return {
    scripted: true,
    question: preReadingScript.prompt,
    turns: Array.from({ length: state.turns }, () => ({
      child: preReadingScript.childAnswer,
      buddy: preReadingScript.buddyReply,
    })),
  };
}

export type PreReadingMessage = {
  key: string;
  role: 'buddy' | 'me';
  text: string;
  /** 아직 받아 적는 중인 말(점선 말풍선). */
  pending?: boolean;
  /** 큐돌이가 생각하는 중(점 세 개). */
  thinking?: boolean;
};

/** 대화창에 보일 말풍선 목록. 끝난 대화 뒤에 지금 진행 중인 말을 붙인다. */
export function chatMessages(state: PreReadingState): PreReadingMessage[] {
  const messages: PreReadingMessage[] = [];
  for (let turn = 0; turn < state.turns; turn += 1) {
    messages.push({ key: `me-${turn}`, role: 'me', text: preReadingScript.childAnswer });
    messages.push({ key: `buddy-${turn}`, role: 'buddy', text: preReadingScript.buddyReply });
  }
  if (state.stage === 'heard' || state.stage === 'thinking') {
    messages.push({ key: `me-${state.turns}`, role: 'me', text: preReadingScript.childAnswer, pending: state.stage === 'heard' });
  }
  if (state.stage === 'thinking') {
    messages.push({ key: `buddy-${state.turns}`, role: 'buddy', text: '', thinking: true });
  }
  return messages;
}
