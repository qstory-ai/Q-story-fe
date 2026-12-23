import type { ActivityConversationAction } from '@/features/record-question';
import { QUESTIONS, robotName, type ActivityId, type RobotQuestion } from './script';
import type { RobotTheme } from '@/entities/story-activity';

export type RobotStep = 'pick' | 'intro' | 'ask' | 'requesting' | 'listening' | 'transcribing' | 'heard' | 'thinking' | 'reply' | 'error' | 'review' | 'sheet' | 'confirm' | 'certificate' | 'done' | 'saved';
export type RobotTurn = { question: number; prompt?: string; child: string; buddy: string; inputMode: 'VOICE' | 'TEXT'; ignored: boolean };
export type RobotState = {
  stage: RobotStep; question: number; prompt: string; promptRound: number; turns: RobotTurn[]; draft: string; inputMode: 'VOICE' | 'TEXT';
  selected: ActivityId; noteOpen: boolean; paused: boolean; error: string | null; replacing: boolean; wantsToEnd: boolean;
  /** 08 설계 노트에서 더 말할래로 돌아온 질문. 큐돌이 말은 문구로 정해져 있어 새 질문을 받지 않는다. */
  adding: boolean;
};
export type RobotAction = ActivityConversationAction
  | { type: 'question'; text: string }
  | { type: 'select'; id: ActivityId }
  | { type: 'edit'; text: string }
  | { type: 'editQuestion'; question: number }
  | { type: 'moreTalk'; prompt: string }
  | { type: 'viewSaved' | 'start' | 'nextQuestion' | 'build' | 'sheetDone' | 'keep' | 'fix' | 'receive' | 'openNote' | 'closeNote' | 'resume' };
export type RobotStart = 'pick' | 'intro';
export const MAX_ROBOT_TEXT = 240;
export const createRobotState = (start: RobotStart = 'intro'): RobotState => ({
  stage: start, question: 0, prompt: '', promptRound: 0, turns: [], draft: '', inputMode: 'VOICE', selected: 'robot',
  noteOpen: false, paused: false, error: null, replacing: false, wantsToEnd: false, adding: false,
});
const inputStages = ['ask', 'heard', 'reply', 'error'];
const pendingStages = ['requesting', 'listening', 'transcribing', 'thinking'];
export function canSpeak(state: RobotState) {
  return !state.wantsToEnd;
}

/** 확인한 발화에 실제 응답을 받은 뒤에만 노트에 반영한다. */
export function robotReducer(state: RobotState, action: RobotAction): RobotState {
  if (action.type === 'resume') return { ...state, paused: false };
  if (state.paused) return state;
  switch (action.type) {
    case 'pause': return { ...state, paused: true, stage: pendingStages.includes(state.stage) ? (state.draft ? 'heard' : 'ask') : state.stage };
    case 'question': return state.stage === 'ask' && !state.adding ? { ...state, prompt: action.text } : state;
    case 'select': return state.stage === 'pick' ? { ...state, selected: action.id } : state;
    case 'start': return state.stage === 'pick' ? { ...state, stage: 'intro' } : state.stage === 'intro' ? { ...state, stage: 'ask' } : state;
    case 'request-mic': return inputStages.includes(state.stage) && canSpeak(state)
      ? { ...state, stage: 'requesting', noteOpen: false, draft: '', inputMode: 'VOICE', error: null } : state;
    case 'listening': return state.stage === 'requesting' ? { ...state, stage: 'listening' } : state;
    case 'transcribing': return state.stage === 'listening' ? { ...state, stage: 'transcribing' } : state;
    case 'transcribed': return state.stage !== 'transcribing' ? state : action.text.trim()
      ? { ...state, stage: 'heard', draft: action.text.trim().slice(0, MAX_ROBOT_TEXT) }
      : { ...state, stage: 'error', error: '말소리가 들리지 않았어. 다시 말하거나 글로 적어 줘.' };
    case 'type': return inputStages.includes(state.stage) && canSpeak(state)
      ? { ...state, stage: 'heard', inputMode: 'TEXT', error: null } : state;
    case 'edit': return state.stage === 'heard' || state.stage === 'error'
      ? { ...state, stage: 'heard', draft: action.text.slice(0, MAX_ROBOT_TEXT), inputMode: 'TEXT', error: null } : state;
    case 'submit': return ['heard', 'error'].includes(state.stage) && state.draft.trim() && canSpeak(state)
      ? { ...state, stage: 'thinking', draft: state.draft.trim(), error: null } : state;
    case 'reply': {
      if (state.stage !== 'thinking' || !action.text.trim()) return state;
      const ignored = Boolean(action.wantsToEnd || action.asksForHelp || action.redirected);
      return {
        ...state, stage: 'reply', draft: '', error: null, replacing: state.replacing && ignored, wantsToEnd: action.wantsToEnd === true,
        turns: [...state.turns.filter(turn => !state.replacing || ignored || turn.question !== state.question),
          { question: state.question, prompt: state.prompt, child: action.childText ?? state.draft, buddy: action.text.trim(), inputMode: state.inputMode,
            ignored }],
      };
    }
    case 'failure': return pendingStages.includes(state.stage) ? { ...state, stage: 'error', error: action.text } : state;
    case 'nextQuestion': {
      if (state.stage !== 'reply') return state;
      const next = robotAnswers(state).findIndex(answer => !answer);
      return { ...state, stage: next >= 0 && !state.wantsToEnd && (next !== state.question || canSpeak(state)) ? 'ask' : 'review',
        prompt: '', promptRound: state.promptRound + 1, question: next >= 0 && !state.wantsToEnd ? next : state.question, adding: false };
    }
    case 'editQuestion':
      return (state.stage === 'review' || state.noteOpen) && QUESTIONS[action.question]
        ? { ...state, stage: 'ask', prompt: '', promptRound: state.promptRound + 1, question: action.question, replacing: true, wantsToEnd: false, noteOpen: false, draft: '', error: null, adding: false } : state;
    // 다 찬 설계 노트에서 더 말할래. 지금 질문의 답 뒤에 이어 붙이고 원래 답은 그대로 둔다.
    case 'moreTalk':
      return state.stage === 'review' && action.prompt.trim()
        ? { ...state, stage: 'ask', prompt: action.prompt.trim(), replacing: false, wantsToEnd: false, noteOpen: false, draft: '', error: null, adding: true } : state;
    case 'viewSaved': return { ...state, stage: 'saved' };
    // 세 칸이 다 차야 만든다. 하나라도 비면 설계도에 빈 칸이 생겼다(QA 12-23).
    case 'build': return state.stage === 'review' && isNoteComplete(state) ? { ...state, stage: 'sheet' } : state;
    case 'sheetDone': return state.stage === 'sheet' ? { ...state, stage: 'confirm' } : state;
    case 'keep': return state.stage === 'confirm' ? { ...state, stage: 'certificate' } : state;
    case 'fix': return state.stage === 'confirm' ? { ...state, stage: 'review' } : state;
    case 'receive': return state.stage === 'certificate' ? { ...state, stage: 'done' } : state;
    case 'openNote': return isInterviewStep(state.stage) ? { ...state, noteOpen: true, stage: pendingStages.includes(state.stage) ? (state.draft ? 'heard' : 'ask') : state.stage } : state;
    case 'closeNote': return { ...state, noteOpen: false };
    case 'stop': return isInterviewStep(state.stage) ? { ...state, stage: 'review', draft: '', error: null, noteOpen: false } : state;
  }
}
export const isInterviewStep = (stage: RobotStep) => [...inputStages, ...pendingStages, 'review'].includes(stage);
export type BlueprintRow = { status: 'done' | 'active' | 'pending'; label: string; number: number };
export const robotAnswers = (state: Pick<RobotState, 'turns'>) => QUESTIONS.map((_, index) =>
  state.turns.filter(turn => turn.question === index && !turn.ignored).map(turn => turn.child).join('\n'));
export function blueprintRows(state: RobotState, questions: readonly RobotQuestion[] = QUESTIONS): BlueprintRow[] {
  const answers = robotAnswers(state);
  return questions.map((q, index) => ({
    status: answers[index] ? 'done' : index === state.question ? 'active' : 'pending',
    label: answers[index] ? q.stepLabel + ' · ' + answers[index] : q.stepLabel, number: index + 1,
  }));
}
export const blueprintRobot = (state: RobotState) => state.turns.length ? 'robot-filled.svg' as const : 'robot-silhouette.svg' as const;
export type NoteItem = { question: string; answer: string };
export function noteItems(state: Pick<RobotState, 'turns'>, questions: readonly RobotQuestion[] = QUESTIONS): NoteItem[] {
  return robotAnswers(state).map((answer, index) => ({ question: questions[index].noteQuestion, answer }));
}
/**
 * 설계 노트에서 더 말할래를 눌렀을 때 큐돌이 말. 지금 질문에 아이가 한 마지막 말을 짚어서 이어 묻는다(QA 12-12).
 * 도와줘 힌트도 이 말을 질문으로 받아서, 힌트가 그 생각을 더 키우는 쪽으로 나온다. 답이 없으면 기본 문구를 쓴다.
 */
export function moreTalkPrompt(state: Pick<RobotState, 'turns' | 'question'>, copy: { moreTalkPrompt: string }): string {
  const said = robotAnswers(state)[state.question]?.split(/\r?\n/).at(-1)?.trim().replace(/[.!?~…\s]+$/u, '') ?? '';
  if (!said) return copy.moreTalkPrompt;
  const short = said.length > 30 ? `${said.slice(0, 30).trimEnd()}…` : said;
  return `"${short}"라고 했지? 여기에 더 보태고 싶은 생각이 있으면 들려줘!`;
}
export const isNoteComplete = (state: Pick<RobotState, 'turns'>) => robotAnswers(state).every(Boolean);
/** 아직 답이 없는 첫 질문 번호. 다 찼으면 -1이다. */
export const firstEmptyQuestion = (state: Pick<RobotState, 'turns'>) => robotAnswers(state).findIndex(answer => !answer);
export const activityPath = (storyId: string, id: ActivityId, search = '') => `/stories/${storyId}/activities/${id}${search}`;
/**
 * 저장할 로봇 활동 기록. theme·activityTitle은 리포트가 읽는다(QA 12-18).
 * 헨젤과 그레텔은 같은 활동으로 집을 지어서, 이게 없으면 리포트가 「나만의 로봇 만들기」로 적었다.
 */
export const robotPayload = (
  state: RobotState,
  designer: string,
  copy?: { robotName: string; questions: readonly RobotQuestion[]; theme?: RobotTheme },
  activityTitle?: string,
) => ({
  scripted: false, answers: noteItems(state, copy?.questions), designer, robotName: copy?.robotName ?? robotName(designer),
  ...(copy?.theme === 'HOUSE' ? { theme: 'HOUSE' as const } : {}),
  ...(activityTitle?.trim() ? { activityTitle: activityTitle.trim() } : {}),
});
export function robotHistory(state: RobotState) {
  const history = state.turns.flatMap((turn, index) => [
    ...(turn.prompt && state.turns[index - 1]?.prompt !== turn.prompt ? [{ role: 'CHARACTER' as const, text: turn.prompt }] : []),
    { role: 'CHILD' as const, text: turn.child }, { role: 'CHARACTER' as const, text: turn.buddy },
  ]);
  if (state.prompt && (state.turns.at(-1)?.prompt !== state.prompt || state.replacing)) {
    history.push({ role: 'CHARACTER', text: state.prompt });
  }
  return history.slice(-12);
}

/**
 * 09 만드는 중 세 단계에서 지금 하는 칸. 글(제목과 설명)을 받는 동안과 그림 설명을 쓰는 동안은 설계 노트 정리(0),
 * 그리는 동안은 로봇 그리기(1), 그림을 줄여 올리는 동안은 활동지 꾸미기(2), 다 되면 3이다.
 * stage는 GET /v1/realtime-images/{id}가 내려 주는 값이고 예전 서버는 주지 않아 null이다.
 */
export function generatingStep(requesting: boolean, stage: string | null | undefined): number {
  if (requesting) return 0;
  if (stage === 'DRAWING') return 1;
  if (stage === 'SAVING') return 2;
  if (stage === 'DONE') return 3;
  return 0;
}
export type GeneratingRow = { label: string; status: 'done' | 'doing' | 'todo' };
export const generatingRows = (labels: readonly string[], active: number): GeneratingRow[] =>
  labels.map((label, index) => ({ label, status: index < active ? 'done' : index === active ? 'doing' : 'todo' }));
