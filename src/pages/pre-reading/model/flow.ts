
export type PreReadingStage =
  | 'intro' | 'ask' | 'prompt' | 'requesting' | 'listening' | 'transcribing'
  | 'heard' | 'thinking' | 'reply' | 'error' | 'closing1' | 'closing2' | 'done';
export type PreReadingTurn = { question?: string; child: string; buddy: string; inputMode: 'VOICE' | 'TEXT' };
export type PreReadingState = {
  stage: PreReadingStage; question: string;
  turns: PreReadingTurn[];
  draft: string;
  inputMode: 'VOICE' | 'TEXT';
  error: string | null;
  paused: boolean;
  wantsToEnd: boolean;
  /** 대화창을 한 번 열었으면 다시 말할 때도 표지 장면으로 돌아가지 않고 대화창 안에서 듣는다. */
  chatOpen: boolean;
};
export type PreReadingAction =
  | { type: 'start' | 'tick' | 'request-mic' | 'listening' | 'transcribing' | 'submit' | 'type' | 'stop' | 'next' | 'pause' | 'resume' | 'help' }
  | { type: 'transcribed' | 'edit' | 'failure'; text: string }
  | { type: 'question'; text: string }
  | { type: 'reply'; text: string; wantsToEnd?: boolean; childText?: string };

export const MAX_PRE_READING_TEXT = 240;
// 활동 저장 payload(16KB)에 실제 대화를 온전히 담을 수 있는 범위.
export const MAX_PRE_READING_TURNS = 10;
/** 도와줘를 누르면 아이 말풍선에 남는 말. 대화 기록에도 이 말로 남는다. */
export const PRE_READING_HELP_LABEL = '도와줘';
/** 도와줘 답을 못 받았을 때 큐돌이가 하는 말. */
export const PRE_READING_HELP_FALLBACK = '괜찮아, 천천히 해도 돼. 표지에서 눈에 띄는 걸 하나 골라서 말해 줘!';
/** 도와줘를 쓸 수 있는 단계. 질문을 보여 줄 때와 큐돌이가 답한 뒤다(QA 12-11). */
export function canAskPreReadingHelp(state: Pick<PreReadingState, 'stage' | 'wantsToEnd' | 'turns' | 'paused'>): boolean {
  return ['ask', 'prompt', 'reply', 'error'].includes(state.stage) && !state.wantsToEnd && !state.paused
    && state.turns.length < MAX_PRE_READING_TURNS;
}
/** 이번이 몇 번째 도와줘인지. 서버는 같은 도움을 또 누르면 다른 단서를 준다. */
export function preReadingHelpStep(state: Pick<PreReadingState, 'turns'>): number {
  return state.turns.filter(turn => turn.child === PRE_READING_HELP_LABEL).length + 1;
}
export const initialPreReadingState: PreReadingState = {
  stage: 'intro', question: '', turns: [], draft: '', inputMode: 'VOICE', error: null, paused: false, wantsToEnd: false, chatOpen: false,
};
const TICK_NEXT: Partial<Record<PreReadingStage, PreReadingStage>> = { ask: 'prompt', closing1: 'closing2', closing2: 'done' };
const AUTO_ADVANCE_MS: Partial<Record<PreReadingStage, number>> = { ask: 4000, closing1: 3500, closing2: 3000 };
/** 큐돌이가 마무리 줄을 소리 내 다 읽은 뒤 다음 장면까지 쉬는 시간. */
export const AFTER_SPEECH_MS = 800;
/**
 * 장면이 저절로 넘어가기까지 기다릴 시간. null이면 넘어가지 않는다.
 * 큐돌이가 말하는 중이면 기다리고, 다 읽었으면 짧게 쉬고 넘어간다. 음성이 없으면 글 읽을 시간만큼 기다린다.
 */
export function autoAdvanceMs(stage: PreReadingStage, voice: { speaking?: boolean; finished?: boolean } = {}): number | null {
  const base = AUTO_ADVANCE_MS[stage] ?? null;
  if (base === null || stage === 'ask') return base;
  if (voice.speaking) return null;
  return voice.finished ? AFTER_SPEECH_MS : base;
}
export function isChatStage(stage: PreReadingStage): boolean {
  return ['transcribing', 'heard', 'thinking', 'reply', 'error'].includes(stage);
}
/** 대화창을 띄우는지. 대화가 시작된 뒤에는 마이크를 준비하고 듣는 동안에도 대화창을 그대로 둔다. */
export function showsChatWindow(state: Pick<PreReadingState, 'stage' | 'chatOpen'>): boolean {
  return isChatStage(state.stage) || (state.chatOpen && ['requesting', 'listening'].includes(state.stage));
}
/** 말로 한 대답은 받아 적자마자 보낸다(확인 단계 없음). 글로 쓸 때만 아이가 직접 보내기를 누른다. */
export function shouldAutoSubmit(state: Pick<PreReadingState, 'stage' | 'inputMode' | 'paused' | 'draft'>): boolean {
  return state.stage === 'heard' && state.inputMode === 'VOICE' && !state.paused && Boolean(state.draft.trim());
}
export function preReadingReducer(state: PreReadingState, action: PreReadingAction): PreReadingState {
  if (action.type === 'resume') return { ...state, paused: false };
  if (state.paused) return state;
  switch (action.type) {
    case 'pause':
      return {
        ...state, paused: true,
        stage: ['requesting', 'listening', 'transcribing', 'thinking'].includes(state.stage)
          ? (state.draft ? 'heard' : state.chatOpen && state.turns.length ? 'reply' : 'prompt') : state.stage,
      };
    case 'question': return ['intro', 'ask', 'prompt'].includes(state.stage) ? { ...state, question: action.text } : state;
    case 'start': return state.stage === 'intro' ? { ...state, stage: 'ask' } : state;
    case 'tick': return TICK_NEXT[state.stage] ? { ...state, stage: TICK_NEXT[state.stage]! } : state;
    case 'request-mic':
      if (!['ask', 'prompt', 'heard', 'reply', 'error'].includes(state.stage) || state.wantsToEnd || state.turns.length >= MAX_PRE_READING_TURNS) return state;
      return { ...state, stage: 'requesting', draft: '', inputMode: 'VOICE', error: null };
    case 'listening': return state.stage === 'requesting' ? { ...state, stage: 'listening' } : state;
    case 'transcribing': return state.stage === 'listening' ? { ...state, stage: 'transcribing' } : state;
    case 'transcribed':
      if (state.stage !== 'transcribing') return state;
      return action.text.trim()
        ? { ...state, stage: 'heard', draft: action.text.trim().slice(0, MAX_PRE_READING_TEXT), error: null, chatOpen: true }
        : { ...state, stage: 'error', error: '잘 안 들렸어. 다시 말하거나 글로 적어 줄래?', chatOpen: true };
    case 'type':
      return ['prompt', 'ask', 'heard', 'reply', 'error'].includes(state.stage) && !state.wantsToEnd && state.turns.length < MAX_PRE_READING_TURNS
        ? { ...state, stage: 'heard', inputMode: 'TEXT', error: null, chatOpen: true } : state;
    case 'edit':
      return state.stage === 'heard' || state.stage === 'error'
        ? { ...state, stage: 'heard', draft: action.text.slice(0, MAX_PRE_READING_TEXT), inputMode: 'TEXT', error: null } : state;
    case 'help':
      return canAskPreReadingHelp(state)
        ? { ...state, stage: 'thinking', draft: PRE_READING_HELP_LABEL, inputMode: 'TEXT', error: null, chatOpen: true } : state;
    case 'submit':
      return (state.stage === 'heard' || state.stage === 'error') && state.draft.trim()
        ? { ...state, stage: 'thinking', draft: state.draft.trim(), error: null } : state;
    case 'reply':
      if (state.stage !== 'thinking' || !action.text.trim()) return state;
      return {
        ...state, stage: 'reply', draft: '', error: null, wantsToEnd: action.wantsToEnd === true,
        turns: [...state.turns, { question: [...state.turns].reverse().find(turn => turn.question)?.question === state.question ? undefined : state.question, child: action.childText ?? state.draft, buddy: action.text.trim(), inputMode: state.inputMode }],
      };
    case 'failure':
      return ['requesting', 'listening', 'transcribing', 'thinking'].includes(state.stage)
        ? { ...state, stage: 'error', error: action.text, chatOpen: true } : state;
    case 'stop': return state.stage !== 'intro' && state.stage !== 'done' ? { ...state, stage: 'closing1', draft: '', error: null } : state;
    case 'next':
      return state.stage === 'closing1' ? { ...state, stage: 'closing2' }
        : state.stage === 'closing2' ? { ...state, stage: 'done' } : state;
  }
}

export function preReadingPayload(state: PreReadingState, question = state.question) {
  return { scripted: false, question, turns: state.turns };
}
export type PreReadingMessage = { key: string; role: 'buddy' | 'me'; text: string; pending?: boolean; thinking?: boolean };
export function chatMessages(state: PreReadingState): PreReadingMessage[] {
  const messages: PreReadingMessage[] = state.turns.flatMap((turn, index) => [
    { key: 'me-' + index, role: 'me', text: turn.child },
    { key: 'buddy-' + index, role: 'buddy', text: turn.buddy },
  ]);
  if (state.draft.trim()) messages.push({ key: 'draft', role: 'me', text: state.draft, pending: state.stage === 'heard' });
  if (state.stage === 'transcribing') messages.push({ key: 'transcribing', role: 'me', text: '받아 적는 중…', pending: true });
  if (state.stage === 'thinking') messages.push({ key: 'thinking', role: 'buddy', text: '', thinking: true });
  return messages;
}

/** 이미 끝난 대화만 맥락에 넣는다. 이번 발화는 transcript 필드로 한 번만 보낸다. */
export function preReadingHistory(state: PreReadingState, question: string) {
  const history: { role: 'CHARACTER' | 'CHILD'; text: string }[] = [];
  let lastQuestion = '';
  if (!state.turns.some(turn => turn.question) && question) {
    history.push({ role: 'CHARACTER', text: question });
    lastQuestion = question;
  }
  for (const turn of state.turns) {
    if (turn.question && turn.question !== lastQuestion) {
      history.push({ role: 'CHARACTER', text: turn.question });
      lastQuestion = turn.question;
    }
    history.push({ role: 'CHILD', text: turn.child }, { role: 'CHARACTER', text: turn.buddy });
  }
  if (state.question && state.question !== lastQuestion) history.push({ role: 'CHARACTER', text: state.question });
  return history.slice(-12);
}

/**
 * 이야기 밖 안내자 큐돌이(cast role guide, 펜리르)의 speakerId. 서버가 질문과 함께 목소리를 알려 주기 전에도
 * (시작 안내를 읽을 때, 질문 응답에 speakerId가 없는 옛 서버) 큐돌이 목소리로 읽으려고 둔다.
 * 안내자가 없는 이야기는 null이라 서버 값이 올 때까지 글만 보인다.
 */
const GUIDE_SPEAKER_BY_STORY: Record<string, string> = { SLEEP: 'SLEEP-SPK-GUIDE', HG: 'HG-SPK-GUIDE' };

export function guideSpeakerFor(storyId: string | undefined): string | null {
  return storyId ? (GUIDE_SPEAKER_BY_STORY[storyId] ?? null) : null;
}

/** 장면마다 큐돌이가 읽을 한 줄. 줄바꿈은 띄어쓰기로 바꾼다. 읽을 줄이 없는 장면은 빈 글이다. */
export function guideLine(stage: PreReadingStage, copy: { introGuide: string; closing1: string; closing2: string; doneGuide: string }, question: string): string {
  const line = stage === 'intro' ? copy.introGuide
    : stage === 'ask' || stage === 'prompt' ? question
      : stage === 'closing1' ? copy.closing1
        : stage === 'closing2' ? copy.closing2
          : stage === 'done' ? copy.doneGuide : '';
  return line.replace(/\s*\n\s*/g, ' ').trim();
}

/**
 * 한 번만 읽을 단위. 표지 질문은 ask와 prompt에 걸쳐 한 번만 읽는다.
 * 나머지는 장면마다 따로라서 시작 화면과 완료 화면의 안내 글이 같아도 완료 화면에서 다시 읽는다.
 */
export function guideLineKey(stage: PreReadingStage, line: string): string {
  return `${stage === 'ask' || stage === 'prompt' ? 'question' : stage}:${line}`;
}
