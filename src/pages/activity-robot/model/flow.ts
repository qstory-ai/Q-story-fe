import type { ActivityConversationAction } from '@/features/record-question';
import { QUESTIONS, robotName, type ActivityId, type RobotQuestion } from './script';

export type RobotStep = 'pick' | 'intro' | 'ask' | 'requesting' | 'listening' | 'transcribing' | 'heard' | 'thinking' | 'reply' | 'error' | 'review' | 'sheet' | 'confirm' | 'certificate' | 'done' | 'saved';
export type RobotTurn = { question: number; prompt?: string; child: string; buddy: string; inputMode: 'VOICE' | 'TEXT'; ignored: boolean };
export type RobotState = {
  stage: RobotStep; question: number; prompt: string; promptRound: number; turns: RobotTurn[]; draft: string; inputMode: 'VOICE' | 'TEXT';
  selected: ActivityId; noteOpen: boolean; paused: boolean; error: string | null; replacing: boolean; wantsToEnd: boolean;
};
export type RobotAction = ActivityConversationAction
  | { type: 'question'; text: string }
  | { type: 'select'; id: ActivityId }
  | { type: 'edit'; text: string }
  | { type: 'editQuestion'; question: number }
  | { type: 'viewSaved' | 'start' | 'nextQuestion' | 'build' | 'sheetDone' | 'keep' | 'fix' | 'receive' | 'openNote' | 'closeNote' | 'resume' };
export type RobotStart = 'pick' | 'intro';
export const MAX_ROBOT_TEXT = 240;
export const MAX_TOPIC_TURNS = 3;
export const createRobotState = (start: RobotStart = 'intro'): RobotState => ({
  stage: start, question: 0, prompt: '', promptRound: 0, turns: [], draft: '', inputMode: 'VOICE', selected: 'robot',
  noteOpen: false, paused: false, error: null, replacing: false, wantsToEnd: false,
});
const inputStages = ['ask', 'heard', 'reply', 'error'];
const pendingStages = ['requesting', 'listening', 'transcribing', 'thinking'];
export function canSpeak(state: RobotState) {
  return !state.wantsToEnd && (state.replacing || state.turns.filter(turn => turn.question === state.question).length < MAX_TOPIC_TURNS);
}

/** 확인한 발화에 실제 응답을 받은 뒤에만 노트에 반영한다. */
export function robotReducer(state: RobotState, action: RobotAction): RobotState {
  if (action.type === 'resume') return { ...state, paused: false };
  if (state.paused) return state;
  switch (action.type) {
    case 'pause': return { ...state, paused: true, stage: pendingStages.includes(state.stage) ? (state.draft ? 'heard' : 'ask') : state.stage };
    case 'question': return state.stage === 'ask' ? { ...state, prompt: action.text } : state;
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
          { question: state.question, prompt: state.prompt, child: state.draft, buddy: action.text.trim(), inputMode: state.inputMode,
            ignored }],
      };
    }
    case 'failure': return pendingStages.includes(state.stage) ? { ...state, stage: 'error', error: action.text } : state;
    case 'nextQuestion': {
      if (state.stage !== 'reply') return state;
      const next = robotAnswers(state).findIndex(answer => !answer);
      return { ...state, stage: next >= 0 && !state.wantsToEnd && (next !== state.question || canSpeak(state)) ? 'ask' : 'review',
        prompt: '', promptRound: state.promptRound + 1, question: next >= 0 && !state.wantsToEnd ? next : state.question };
    }
    case 'editQuestion':
      return (state.stage === 'review' || state.noteOpen) && QUESTIONS[action.question]
        ? { ...state, stage: 'ask', prompt: '', promptRound: state.promptRound + 1, question: action.question, replacing: true, wantsToEnd: false, noteOpen: false, draft: '', error: null } : state;
    case 'viewSaved': return { ...state, stage: 'saved' };
    case 'build': return state.stage === 'review' && hasRobotIdeas(state) ? { ...state, stage: 'sheet' } : state;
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
export const hasRobotIdeas = (state: Pick<RobotState, 'turns'>) => robotAnswers(state).some(Boolean);
export const isNoteComplete = (state: Pick<RobotState, 'turns'>) => robotAnswers(state).every(Boolean);
export const activityPath = (storyId: string, id: ActivityId, search = '') => `/stories/${storyId}/activities/${id}${search}`;
export const robotPayload = (state: RobotState, designer: string, copy?: { robotName: string; questions: readonly RobotQuestion[] }) => ({
  scripted: false, answers: noteItems(state, copy?.questions), designer, robotName: copy?.robotName ?? robotName(designer),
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
