import type { ActivityConversationAction } from '@/features/record-question';

/** imageJobId는 동화작가 답마다 서버가 그리기 시작한 그림, imageUrl은 다 그린 주소다. 그리다 실패하면 둘 다 비운다. */
export type WorkshopTurn = { question?: string; child: string; buddy: string; topic: string; inputMode: 'VOICE' | 'TEXT'; ignored: boolean;
  imageJobId?: string; imageUrl?: string };
export type WorkshopState = {
  stage: 'ask' | 'requesting' | 'listening' | 'transcribing' | 'heard' | 'thinking' | 'reply' | 'error';
  question: string; round: number; draft: string; inputMode: 'VOICE' | 'TEXT'; paused: boolean; error: string; topic: string;
  turns: WorkshopTurn[]; lastReply: number; replacing: number | null; wantsToEnd: boolean;
};
export const initialWorkshopState: WorkshopState = { stage: 'ask', question: '', round: 0, draft: '', inputMode: 'TEXT', paused: false, error: '', topic: '', turns: [], lastReply: -1, replacing: null, wantsToEnd: false };
export type WorkshopAction = ActivityConversationAction | { type: 'edit'; text: string } | { type: 'topic'; topic: string } | { type: 'question'; text: string }
  | { type: 'resume' | 'more' } | { type: 'replace'; index: number } | { type: 'turn-image'; jobId: string; imageUrl: string | null };
export function workshopReducer(state: WorkshopState, action: WorkshopAction): WorkshopState {
  // 그림은 쉬는 동안에도 뒤에서 완성되므로 일시정지와 상관없이 받아 둔다.
  if (action.type === 'turn-image') return { ...state, turns: state.turns.map(turn => turn.imageJobId !== action.jobId ? turn
    : action.imageUrl ? { ...turn, imageUrl: action.imageUrl } : { ...turn, imageJobId: undefined }) };
  if (state.paused && action.type !== 'resume') return state;
  switch (action.type) {
    case 'question': return state.stage === 'ask' ? { ...state, question: action.text } : state;
    case 'topic': return { ...state, topic: action.topic, stage: 'ask', draft: '', error: '', replacing: null };
    case 'request-mic': return { ...state, stage: 'requesting', draft: '', error: '', inputMode: 'VOICE' };
    case 'listening': return state.stage === 'requesting' ? { ...state, stage: 'listening' } : state;
    case 'transcribing': return state.stage === 'listening' ? { ...state, stage: 'transcribing' } : state;
    case 'transcribed': return state.stage === 'transcribing' ? { ...state, stage: action.text.trim() ? 'heard' : 'error', draft: action.text.trim().slice(0, 240), error: action.text.trim() ? '' : '말소리를 확인하지 못했어. 다시 말해 줘.' } : state;
    case 'type': return { ...state, stage: 'heard', inputMode: 'TEXT', error: '' };
    case 'edit': return ['heard', 'error'].includes(state.stage) ? { ...state, draft: action.text.slice(0, 240) } : state;
    case 'submit': return ['heard', 'error'].includes(state.stage) && state.draft.trim() && (state.turns.length < 8 || state.replacing !== null) ? { ...state, stage: 'thinking', error: '' } : state;
    case 'reply': {
      if (state.stage !== 'thinking') return state;
      const turn = { question: state.question, child: state.draft.trim(), buddy: action.text, topic: state.topic, inputMode: state.inputMode,
        ignored: Boolean(action.asksForHelp || action.redirected || action.wantsToEnd),
        ...(action.imageJobId ? { imageJobId: action.imageJobId } : {}) };
      const turns = [...state.turns];
      if (state.replacing !== null && !turn.ignored) turns[state.replacing] = turn;
      else turns.push(turn);
      return { ...state, stage: 'reply', turns, lastReply: state.replacing !== null && !turn.ignored ? state.replacing : turns.length - 1, replacing: null, wantsToEnd: Boolean(action.wantsToEnd) };
    }
    case 'failure': return { ...state, stage: 'error', error: action.text };
    case 'replace': return state.turns[action.index] ? { ...state, stage: 'heard', draft: state.turns[action.index].child,
      topic: state.turns[action.index].topic, question: state.turns[action.index].question ?? '', replacing: action.index, inputMode: 'TEXT', error: '' } : state;
    case 'more': return { ...state, stage: 'ask', question: '', round: state.round + 1, draft: '', error: '', replacing: null };
    case 'pause': return { ...state, paused: true, stage: state.draft ? 'heard' : 'ask' };
    case 'resume': return { ...state, paused: false };
    case 'stop': return { ...state, stage: state.draft ? 'heard' : 'ask', error: '' };
  }
}
export const confirmedTurns = (state: WorkshopState) => state.turns.filter(turn => !turn.ignored);
export const workshopNotes = (state: WorkshopState) => confirmedTurns(state).map(turn => `${turn.topic}\n아이: ${turn.child}\n대화: ${turn.buddy}`);
export const workshopHistory = (state: WorkshopState) => [...state.turns.flatMap((turn, index) => [
  ...(turn.question && state.turns[index - 1]?.question !== turn.question ? [{ role: 'CHARACTER' as const, text: turn.question }] : []),
  { role: 'CHILD' as const, text: turn.child }, { role: 'CHARACTER' as const, text: turn.buddy },
]), ...(state.question && state.turns.at(-1)?.question !== state.question ? [{ role: 'CHARACTER' as const, text: state.question }] : [])].slice(-12);
