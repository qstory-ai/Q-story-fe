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
    // 끝내고 싶다는 말은 그 장면 대화에만 쓴다. 다음 장면·다음 질문으로 넘어가면 다시 말하고 보낼 수 있어야 한다(QA 12-02 2장면 잠김).
    case 'topic': return { ...state, topic: action.topic, stage: 'ask', draft: '', error: '', replacing: null, wantsToEnd: false };
    case 'request-mic': return { ...state, stage: 'requesting', draft: '', error: '', inputMode: 'VOICE' };
    case 'listening': return state.stage === 'requesting' ? { ...state, stage: 'listening' } : state;
    case 'transcribing': return state.stage === 'listening' ? { ...state, stage: 'transcribing' } : state;
    case 'transcribed': return state.stage === 'transcribing' ? { ...state, stage: action.text.trim() ? 'heard' : 'error', draft: action.text.trim().slice(0, 240), error: action.text.trim() ? '' : '말소리를 확인하지 못했어. 다시 말해 줘.' } : state;
    case 'type': return { ...state, stage: 'heard', inputMode: 'TEXT', error: '' };
    case 'edit': return ['heard', 'error'].includes(state.stage) ? { ...state, draft: action.text.slice(0, 240) } : state;
    case 'submit': return ['heard', 'error'].includes(state.stage) && state.draft.trim() && (!state.wantsToEnd || state.replacing !== null) ? { ...state, stage: 'thinking', error: '' } : state;
    case 'reply': {
      if (state.stage !== 'thinking') return state;
      const turn = { question: state.question, child: action.childText ?? state.draft.trim(), buddy: action.text, topic: state.topic, inputMode: state.inputMode,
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
    case 'more': return { ...state, stage: 'ask', question: '', round: state.round + 1, draft: '', error: '', replacing: null, wantsToEnd: false };
    case 'pause': return { ...state, paused: true, stage: state.draft ? 'heard' : 'ask' };
    case 'resume': return { ...state, paused: false };
    case 'stop': return { ...state, stage: state.draft ? 'heard' : 'ask', error: '' };
  }
}
/**
 * 말로 한 질문은 받아 적자마자 보낸다(QA 12-02, 독서 전 대화와 같게). 확인 단계에서 보내기를 또 누르게 하지 않는다.
 * 글로 쓰거나 앞 답을 고칠 때(inputMode TEXT)와 대화를 끝내겠다고 한 뒤에는 아이가 직접 보낸다.
 */
export function shouldAutoSubmitTurn(state: Pick<WorkshopState, 'stage' | 'inputMode' | 'paused' | 'draft' | 'wantsToEnd' | 'replacing'>): boolean {
  return state.stage === 'heard' && state.inputMode === 'VOICE' && !state.paused && Boolean(state.draft.trim())
    && state.replacing === null && !state.wantsToEnd;
}
export const confirmedTurns = (state: WorkshopState) => state.turns.filter(turn => !turn.ignored);
export const workshopNotes = (state: WorkshopState) => confirmedTurns(state).map(turn => `${turn.topic}\n아이: ${turn.child}\n대화: ${turn.buddy}`);
export const workshopHistory = (state: WorkshopState) => [...state.turns.flatMap((turn, index) => [
  ...(turn.question && state.turns[index - 1]?.question !== turn.question ? [{ role: 'CHARACTER' as const, text: turn.question }] : []),
  { role: 'CHILD' as const, text: turn.child }, { role: 'CHARACTER' as const, text: turn.buddy },
]), ...(state.question && state.turns.at(-1)?.question !== state.question ? [{ role: 'CHARACTER' as const, text: state.question }] : [])].slice(-12);

/** 그림책 한 쪽. drawing이면 그 생각의 그림을 아직 그리는 중이다. */
export type BookPage = { text: string; imageUrl?: string; drawing?: boolean };
/** 동화작가는 세 번 이야기하면 그림책이 된다. 첫 질문은 시작, 두 번째는 자세히 상상하기, 세 번째는 끝맺기. */
export const AUTHOR_BOOK_TURNS = 3;
export function authorStageTopic(confirmed: number, theme: string) {
  if (confirmed <= 0) return theme;
  if (confirmed === 1) return '자세히 상상하기: 새로 나온 인물·물건·장소의 생김새, 소리, 느낌';
  return '이야기의 끝: 이 새 이야기가 어떻게 끝날까';
}
/**
 * 서버 컷(panels)을 그림책 쪽으로 바꾼다. 시작 컷(turn null)은 원작 장면 그림을, 나머지는 그 번호 생각에서 그린 그림을 붙인다.
 * 컷이 없으면(예전 서버) 확인한 생각을 그대로 쪽으로 쓴다.
 */
export function authorBookPages(panels: { turn: number | null; text: string }[] | undefined, confirmed: WorkshopTurn[], opening: string | null): BookPage[] {
  const picture = (turn: WorkshopTurn | undefined) => turn?.imageUrl ? { imageUrl: turn.imageUrl } : turn?.imageJobId ? { drawing: true } : {};
  if (!panels?.length) return confirmed.map(turn => ({ text: turn.child, ...picture(turn) }));
  return panels.map(panel => panel.turn === null
    ? { text: panel.text, ...(opening ? { imageUrl: opening } : {}) }
    : { text: panel.text, ...picture(confirmed[panel.turn]) });
}
/** 저장할 쪽. 아직 그리는 중인 그림은 주소가 없어 글만 남는다. */
export const savedBookPages = (pages: BookPage[]) => pages.map(page => ({ text: page.text, ...(page.imageUrl ? { imageUrl: page.imageUrl } : {}) }));
