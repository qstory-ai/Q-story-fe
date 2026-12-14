import type { ActivityWork, ReporterPaper } from '@/entities/story-activity';
import type { WorkshopTurn } from '@/widgets/activity-workshop';

/**
 * 꼬마 기자단 화면 단계. 인터뷰 대화(녹음 · 받아쓰기 · 인물의 답)는 공통 workshopReducer가 맡고,
 * 여기서는 어느 화면을 보여 줄지와 덮개 · 기자증 발급 · 기자의 생각만 정한다.
 * 취재 요청 → 인터뷰 대상 → 취재 방향 → 인터뷰 → 기자증 → 생각 한마디 → 기사 만드는 중 → 신문 → 자격증 → 완료.
 * 기자증은 인터뷰를 마친 뒤에 발급한다(2026-12-01 피드백).
 * 취재 방향은 인물을 고른 뒤 AI가 만든 세 방향 중 하나를 고른다(QA 12-02). 방향을 못 받아도 그냥 인터뷰로 넘어갈 수 있다.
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
  /** 고른 취재 방향. 고르지 않고 넘어가면 비어 있다. */
  angle: string;
  /** 고른 카드에 기획이 정해 둔 인물의 첫 인사. 없으면 주제로 여는 기본 인사를 쓴다(QA 12-03). */
  opening: string;
  /** 신문에 넣기로 한 아이의 생각. 비어 있으면 넣지 않는다. */
  thought: string;
  /** 저장한 신문을 다시 보는 중이면 자격증 · 저장을 건너뛴다. */
  savedView: boolean;
  /**
   * 기자증 사진(기기 안 data URL). 처음 찍은 사진이 기자증 · 자격증에 끝까지 쓰이고, 다시 찍기로만 바뀐다.
   * 서버로 보내거나 서재에 저장하지 않는다. 활동을 나가면 사라진다.
   */
  photo: string;
  /** 다시 찍기를 눌러 카메라가 다시 켜진 상태. 새로 찍을 때까지 앞 사진은 그대로 둔다. */
  retaking: boolean;
};

export type ReporterAction =
  | { type: 'next' | 'issuePass' | 'retakePhoto' | 'openHint' | 'openNote' | 'closeOverlay' | 'writeArticle' | 'finishInterview' | 'backToInterview' | 'generated' }
  | { type: 'pick'; guest: string }
  /** 취재거리 카드(2차 수정안 23-2). 인물과 취재 방향을 한 번에 정하고 인터뷰실로 간다. */
  | { type: 'pickTopic'; guest: string; angle: string; opening?: string }
  | { type: 'photo'; uri: string }
  | { type: 'keepThought'; text: string }
  | { type: 'openSaved'; guest: string; thought: string };

export const initialReporterState: ReporterState = {
  screen: 'request', passIssued: false, overlay: null, guest: '', angle: '', opening: '', thought: '', savedView: false, photo: '', retaking: false,
};

/** 버튼 하나로 넘어가는 화면의 다음 화면. 인터뷰 · 생각 · 기사 만드는 중은 따로 넘긴다. */
const NEXT_SCREEN: Partial<Record<ReporterScreen, ReporterScreen>> = {
  request: 'who', pass: 'thought', paper: 'license', license: 'done',
};

/**
 * 이어하기로 되살린 상태. 2차 수정안 23-2 전에는 취재 방향 고르기(angle) 화면이 따로 있었다.
 * 그 화면에서 멈춘 기록은 취재거리 고르기(who)로 돌려 다시 고르게 한다.
 */
export function restoredReporterState(state: ReporterState): ReporterState {
  return (state.screen as string) === 'angle' ? { ...state, screen: 'who', guest: '', angle: '', opening: '' } : state;
}

export function reporterReducer(state: ReporterState, action: ReporterAction): ReporterState {
  // 덮개가 떠 있으면 덮개 버튼만 듣는다.
  if (state.overlay) {
    if (action.type === 'closeOverlay') return { ...state, overlay: null };
    if (action.type === 'writeArticle' && state.overlay === 'note') return { ...state, overlay: 'finish' };
    if (action.type === 'finishInterview' && state.overlay === 'finish') return { ...state, overlay: null, screen: 'pass' };
    return state;
  }
  switch (action.type) {
    // 사진을 찍으면 그 사진으로 바로 발급한다. 카메라를 못 쓰는 기기는 issuePass로 사진 없이 발급한다.
    case 'photo': return state.screen === 'pass' && action.uri ? { ...state, photo: action.uri, passIssued: true, retaking: false } : state;
    case 'issuePass': return state.screen === 'pass' ? { ...state, passIssued: true, retaking: false } : state;
    case 'retakePhoto': return state.screen === 'pass' && state.passIssued ? { ...state, retaking: true } : state;
    case 'pickTopic': return state.screen === 'who' && action.guest ? { ...state, guest: action.guest, angle: action.angle.trim(), opening: action.opening?.trim() ?? '', screen: 'interview' } : state;
    case 'next':
      if (state.screen === 'pass' && (!state.passIssued || state.retaking)) return state;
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

/**
 * 취재 노트 한 줄 요약(2차 수정안 31). 서버가 인물의 답을 "~다"로 끝나는 짧은 글로 줄여 준다.
 * 요약은 질문과 답을 묶은 열쇠로 기억한다. 답을 고쳐 다시 물으면 열쇠가 바뀌어 새로 줄인다.
 */
export type NoteLine = PaperInterview & { summary?: string };
export const noteKey = (note: PaperInterview) => `${note.question}\n${note.answer}`;
export function summarizedNotes(notes: PaperInterview[], summaries: Readonly<Record<string, string>>): NoteLine[] {
  return notes.map(note => {
    const summary = summaries[noteKey(note)];
    return summary ? { ...note, summary } : note;
  });
}
/** 아직 요약을 부탁하지 않은 노트. 답이 빈 노트는 줄일 것이 없어 뺀다. */
export function notesToSummarize(notes: PaperInterview[], requested: ReadonlySet<string>): PaperInterview[] {
  return notes.filter(note => note.answer && !requested.has(noteKey(note)));
}

/**
 * 기자의 생각 되짚기(2차 수정안 32). 아이가 말로 생각을 들려주면 큐돌이가 "아까 ~했지?"로 되짚는다.
 * loading은 서버를 기다리는 중, ready는 되짚을 말이 왔을 때, manual은 실패했거나 아이가 고쳐 쓰기를 고른 때다.
 */
export type ThoughtRecap = { source: string; status: 'loading' | 'ready' | 'manual'; text: string };
/** 생각 카드에 무엇을 보일지. input이면 예전처럼 고쳐 쓰는 칸이다. */
export function thoughtCardMode(editing: boolean, recap: ThoughtRecap | null): 'none' | 'loading' | 'recap' | 'input' {
  if (!editing) return 'none';
  if (recap?.status === 'loading') return 'loading';
  if (recap?.status === 'ready' && recap.text) return 'recap';
  return 'input';
}

/**
 * 신문 "기자의 생각 한마디" 칸의 글(12-15). 서버가 "기자님은 ~라고 했어요."처럼 전하는 말로 다듬은 글은 그대로 싣고,
 * 예전 신문처럼 아이가 한 말 그대로인 글만 따옴표로 감싼다.
 */
export function paperThoughtQuote(thought: string): string {
  const text = thought.trim();
  if (!text) return '';
  return text.startsWith('기자님') ? text : `“${text}”`;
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

/**
 * 말로 한 인터뷰 질문을 질문답게 다듬는다(QA 12-02).
 * 받아쓰기가 말끝마다 붙인 마침표는 빼고, 끝에 물음표나 느낌표가 없으면 물음표를 붙인다.
 * 아이가 직접 쓴 글은 건드리지 않는다(받아 적은 말에만 쓴다).
 */
export function asInterviewQuestion(transcript: string): string {
  const text = transcript.replace(/\s+/g, ' ').trim()
    .replace(/[.。]+(?=\s)/g, '')
    .replace(/[\s.。,~…]+$/, '');
  if (!text) return '';
  return /[?!？！]$/.test(text) ? text : `${text}?`;
}

/** 문장을 끝내는 말끝. 이 글자 뒤 마침표는 아이가 정말 문장을 끊은 것으로 본다. */
const SENTENCE_END = /[다요어아야지해애네까자래게니죠걸데군나라]$/;

/**
 * 말로 들려준 기자의 생각을 신문에 넣을 문장으로 다듬는다(QA 12-14).
 * 받아쓰기는 아이가 잠깐 쉰 자리에도 마침표를 찍는다("그레텔은 참. 용감하고…").
 * 말끝이 아닌 자리의 마침표만 빼고, 말끝 뒤 마침표는 둔다. 끝에 문장부호가 없으면 마침표를 붙인다.
 */
export function asThoughtSentence(transcript: string): string {
  const text = transcript.replace(/\s+/g, ' ').trim()
    .replace(/([^\s.。]+)[.。]+(?=\s)/g, (match, word: string) => (SENTENCE_END.test(word) ? match : word))
    .replace(/[\s,~]+$/, '');
  if (!text) return '';
  return /[.?!。？！…]$/.test(text) ? text : `${text}.`;
}
