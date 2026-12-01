import type { ActivityWork, ReporterPaper } from '@/entities/story-activity';
import type { WorkshopTurn } from '@/widgets/activity-workshop';

/**
 * 꼬마 기자단 화면 단계. 인터뷰 대화(녹음 · 받아쓰기 · 인물의 답)는 공통 workshopReducer가 맡고,
 * 여기서는 어느 화면을 보여 줄지와 덮개 · 기자증 발급 · 기자의 생각만 정한다.
 * 취재 요청 → 기자증 → 인터뷰 대상 → 인터뷰 → 생각 한마디 → 기사 만드는 중 → 신문 → 자격증 → 완료.
 */
export type ReporterScreen = 'request' | 'pass' | 'who' | 'interview' | 'thought' | 'writing' | 'paper' | 'license' | 'done';
export type ReporterOverlay = 'hint' | 'note' | 'finish' | null;

export type ReporterState = {
  screen: ReporterScreen;
  /** 기자증이 회색(발급 전)에서 보라(발급 뒤)로 바뀌었는지. */
  passIssued: boolean;
  overlay: ReporterOverlay;
  /** 고른 인물 id. */
  guest: string;
  /** 신문에 넣기로 한 아이의 생각. 비어 있으면 넣지 않는다. */
  thought: string;
  /** 저장한 신문을 다시 보는 중이면 자격증 · 저장을 건너뛴다. */
  savedView: boolean;
};

export type ReporterAction =
  | { type: 'next' | 'issuePass' | 'openHint' | 'openNote' | 'closeOverlay' | 'writeArticle' | 'finishInterview' | 'backToInterview' | 'generated' }
  | { type: 'pick'; guest: string }
  | { type: 'keepThought'; text: string }
  | { type: 'openSaved'; guest: string; thought: string };

export const initialReporterState: ReporterState = {
  screen: 'request', passIssued: false, overlay: null, guest: '', thought: '', savedView: false,
};

/** 버튼 하나로 넘어가는 화면의 다음 화면. 인터뷰 · 생각 · 기사 만드는 중은 따로 넘긴다. */
const NEXT_SCREEN: Partial<Record<ReporterScreen, ReporterScreen>> = {
  request: 'pass', pass: 'who', paper: 'license', license: 'done',
};

export function reporterReducer(state: ReporterState, action: ReporterAction): ReporterState {
  // 덮개가 떠 있으면 덮개 버튼만 듣는다.
  if (state.overlay) {
    if (action.type === 'closeOverlay') return { ...state, overlay: null };
    if (action.type === 'writeArticle' && state.overlay === 'note') return { ...state, overlay: 'finish' };
    if (action.type === 'finishInterview' && state.overlay === 'finish') return { ...state, overlay: null, screen: 'thought' };
    return state;
  }
  switch (action.type) {
    case 'issuePass': return state.screen === 'pass' ? { ...state, passIssued: true } : state;
    case 'pick': return state.screen === 'who' ? { ...state, guest: action.guest } : state;
    case 'next':
      if (state.screen === 'pass' && !state.passIssued) return state;
      if (state.screen === 'who') return state.guest ? { ...state, screen: 'interview' } : state;
      if (state.savedView && state.screen === 'paper') return state;
      return NEXT_SCREEN[state.screen] ? { ...state, screen: NEXT_SCREEN[state.screen]! } : state;
    case 'openHint': return state.screen === 'interview' ? { ...state, overlay: 'hint' } : state;
    case 'openNote': return state.screen === 'interview' ? { ...state, overlay: 'note' } : state;
    case 'keepThought': return state.screen === 'thought' ? { ...state, thought: action.text.trim(), screen: 'writing' } : state;
    case 'generated': return state.screen === 'writing' ? { ...state, screen: 'paper' } : state;
    case 'backToInterview': return ['thought', 'writing'].includes(state.screen) ? { ...state, screen: 'interview' } : state;
    case 'openSaved': return { ...state, screen: 'paper', savedView: true, guest: action.guest, thought: action.thought };
    default: return state;
  }
}

/** 화면 미리보기용 메모. 신문은 서버가 대화 원장에서 다시 읽어 만들고, 이 메모는 원장이 비었을 때만 쓰인다. */
export function reporterNotes(turns: Pick<WorkshopTurn, 'child' | 'buddy' | 'ignored'>[]) {
  return interviewNotes(turns).map(turn => `질문: ${turn.question}
답: ${turn.answer}`);
}

export type PaperInterview = { question: string; answer: string };
/** 취재 노트에 보일 인터뷰. 엉뚱한 말 · 도움 요청처럼 빠진 대화는 넣지 않는다. */
export function interviewNotes(turns: Pick<WorkshopTurn, 'child' | 'buddy' | 'ignored'>[]): PaperInterview[] {
  return turns.filter(turn => !turn.ignored && turn.child.trim()).map(turn => ({ question: turn.child.trim(), answer: turn.buddy.trim() }));
}

/** 서재 저장 기록. 신문 지면 전체는 work.paper에 있고 work.id가 서버 activity_work 행을 가리킨다. */
export function reporterPayload(state: ReporterState, work: ActivityWork | null, sessionId: string) {
  return {
    scripted: false,
    selection: state.guest,
    interviewee: work?.paper?.guestName ?? '',
    thought: state.thought,
    sessionId,
    workId: work?.id ?? null,
    work,
  };
}

/** 저장한 신문을 다시 열 때. 서버 지면(paper)이 없는 예전 기록은 열지 않는다. */
export function savedPaper(work: ActivityWork): ReporterPaper | null {
  const paper = work.paper;
  if (!paper || !Array.isArray(paper.interviews) || typeof paper.guestName !== 'string') return null;
  return paper;
}
