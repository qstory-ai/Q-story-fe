import { apiBaseUrl } from '@/shared/config';
import { requestJson, trialTokenHeader, type PublicRequestOptions as RequestOptions } from '@/shared/api';
import type { CompanionChatSummary, QuestionOutcome } from '@/entities/report';
import type { PlayTurn } from '@/entities/play-session';

export type StoryCompletionSummary = {
  id: string;
  storyId: string;
  completedAt: string;
  durationSeconds: number | null;
  /**
   * 부모(PARENT) 계정에서 어느 아이 프로필로 진행한 세션인지 - 리포트 페이지의 아이별 필터에
   * 이 값이 있는 항목만 노출한다. 선생님 세션이나 legacy 기록(childName 시절)은 null.
   */
  childId: string | null;
  /** 상시 대화(companion-chat) 태그 집계 스냅샷 - 완주 시점 기록. 대화 안 했으면 null. */
  companionChatSummary: CompanionChatSummary | null;
  /** 선생님 세션이면 어느 학생의 기록인지. 이름은 수업의 students로 조인한다. 가정 세션은 null. */
  tutorStudentId: string | null;
  /** 수업 상세에서 시작한 세션이면 그 수업 id. */
  lessonId: string | null;
  sessionKind: StorySessionKind;
  /** 선생님 세션에 참여한 학생 수 - 반 수업이면 반 전체, 개별 수업이면 1, 가정 세션은 0. */
  participantCount: number;
  /** COMPLETED | EXITED(멈춤). 옛 응답에는 없을 수 있다. */
  endStatus?: StoryEndStatus | null;
  /** 수업한 반의 그때 이름 - 반 이름을 바꾸거나 학생이 반을 옮겨도 기록 당시 이름. 가정 기록·옛 응답은 null/없음. */
  className?: string | null;
};

/**
 * CLASS: 반 수업 - 여러 아이가 함께 읽은 세션 하나(누가 말했는지 모르는 단체 기록).
 * TUTOR: 선생님과 한 아이의 개별 수업. HOME: 집에서 부모와 읽은 기록.
 */
export type StorySessionKind = 'CLASS' | 'TUTOR' | 'HOME';

/** COMPLETED: 끝까지 읽음. EXITED: 중간에 나감(잠시 나가기·오늘 체험 마치기) - 이어 읽으면 COMPLETED로 바뀐다. */
export type StoryEndStatus = 'COMPLETED' | 'EXITED';

export type ReportFollowUp = {
  type: 'REASON' | 'POSSIBILITY' | 'EXPERIENCE' | 'LOOK_TOGETHER' | 'RECALL';
  text: string;
};

/** 아이 말에서 드러난 관심·생각 하나 - 근거는 그 회차 대화 줄의 seq로 가리킨다. */
export type ReportObservation = {
  key: string;
  sceneId: string;
  anchorId: string | null;
  evidenceSeqs: number[];
  expressionTypes: string[];
  signals: string[];
  initiative: string;
  observation: string;
};

export type ReportTalkCard = {
  key: string;
  headline: string;
  explanation: string;
  acknowledge: string | null;
  openingLine: string;
  followUps: ReportFollowUp[];
};

/** 아이 말이 없을 때·반 수업에서 쓰는 "이 장면으로 나눌 수 있는 이야기". */
export type ReportSceneTalk = {
  sceneId: string;
  openingLine: string;
  followUps: ReportFollowUp[];
};

export type ReportAnalysis = {
  status: 'PENDING' | 'READY' | 'FAILED' | 'SKIPPED';
  /** 읽기 전후 활동(기자·작가·로봇·읽기 전 대화)에서 오간 말. seq는 100001부터라 turns와 겹치지 않는다(be 12-23). */
  activityTurns?: PlayTurn[] | null;
  modelId?: string | null;
  promptVersion?: string | null;
  observations: ReportObservation[];
  cards: ReportTalkCard[];
  commonScenes: ReportSceneTalk[];
  /** 보고서 개편 v1(report-v4) - 아이 말마다 LLM 분류. 옛 분석·옛 서버에는 없다. */
  questions?: ReportQuestion[] | null;
  questionSummary?: ReportQuestionSummary | null;
  personal?: ReportPersonal | null;
};

/** 질문 종류 - 서사 / 사실·원인 / 인물 마음·관계. */
export type ReportQuestionCategory = 'NARRATIVE' | 'FACT_CAUSE' | 'MIND_RELATION';

/**
 * 아이 말 하나의 분류. level은 Glaubman 4단계(1 예/아니오, 2 사실, 3 이유·방법, 4 가설·예측)이고 질문이 아니면 0.
 * 화면에는 숫자를 보이지 않고 "왜·어떻게", "만약·앞으로" 같은 말로만 푼다.
 */
export type ReportQuestion = {
  seq: number;
  kind: 'QUESTION' | 'PROPOSAL' | 'OTHER';
  level: number;
  category: ReportQuestionCategory | null;
  followUp: boolean;
  topic: string;
  /** 왜 그 종류·수준으로 나눴는지 LLM이 적은 한 줄. 검수·연구용이고 부모 화면에는 아직 띄우지 않는다. */
  reason?: string | null;
};

export type ReportQuestionSummary = {
  questions: number;
  whyHow: number;
  followUps: number;
  proposals: number;
  byCategory: Record<ReportQuestionCategory, number>;
  topics: string[];
};

/** 같은 아이의 지난 회차와 함께 본 개인화 문장. changeLine·interestLine은 첫 회차면 null. */
export type ReportPersonal = {
  todayLine: string | null;
  changeLine: string | null;
  interestLine: string | null;
  tonightQuestion: { seq: number; childQuestion: string; text: string } | null;
};

export type TeacherNote = {
  /** 선생님만 보는 메모 - 기록 주인 선생님과 같은 기관 관리자에게만 온다. */
  internal: string | null;
  /** 부모에게 공유하는 한마디. */
  forParents: string | null;
};

export type StoryCompletionDetail = StoryCompletionSummary & {
  outcomes: QuestionOutcome[];
  /** 리포트 머리말용 - 반 수업이면 반 이름, 기관 반이면 기관 이름, 선생님 세션이면 진행한 선생님. */
  className: string | null;
  organizationName: string | null;
  tutorDisplayName: string | null;
  /** Q-39 - 옛 서버·옛 기록에는 없을 수 있다. */
  contentVersion?: string | null;
  endStatus?: StoryEndStatus | null;
  readFromSceneId?: string | null;
  readThroughSceneId?: string | null;
  /** 그 회차 대화 전부(seq 순). 반 수업을 부모가 보면 아이 말 text는 비어 온다. */
  turns?: PlayTurn[] | null;
  /** 읽기 전후 활동(기자·작가·로봇·읽기 전 대화)에서 오간 말. seq는 100001부터라 turns와 겹치지 않는다(be 12-23). */
  activityTurns?: PlayTurn[] | null;
  /** false면 보관 기간이 지나 대화 원문이 지워진 기록 - outcomes 요약으로만 보여 준다. */
  turnsAvailable?: boolean | null;
  teacherNote?: TeacherNote | null;
  analysis?: ReportAnalysis | null;
  /** 보는 사람이 부모일 때 이 기록과 이어진 자기 아이 - "아이랑 다시 읽기"가 이 중에서 고른다. */
  linkedChildren?: { id: string; name: string }[] | null;
  /** 이 기록의 회차 id(play_session) - 기록을 남긴 본인에게만 온다(be#43). 화면에는 sessionCode를 우선 쓴다(Q-40). */
  sessionId?: string | null;
  readingSessionRef?: string | null;
  /**
   * UT 회차 코드(6자리, 대문자 hex) - 서버가 회차 id 전체 대신 내려 줄 수 있다(소유자가 아닌 보는 사람에게는
   * sessionId를 빼고 이 값만 준다). 있으면 이것을 쓰고, 없으면 sessionId 앞 6자로 만든다.
   */
  sessionCode?: string | null;
};

export class StoryCompletionApiError extends Error {
  constructor(
    message: string,
    public readonly code?: string,
    public readonly status?: number,
  ) {
    super(message);
  }
}

function request<T>(path: string, init: RequestInit, token: string, options: RequestOptions = {}): Promise<T> {
  return requestJson(StoryCompletionApiError, path, init, { baseUrl: apiBaseUrl, ...options, token });
}

/**
 * 방금 끝난 세션의 리포트를 저장한다. outcomes는 실시간 리포트 화면이 이미 구성해 둔 것과 동일한
 * QuestionOutcome[]이다.
 * - tutorStudentId: 선생님이 자신이 등록한 학생과 진행한 세션일 때만 (StoryPlayerRoute의
 *   ?tutorStudentId= 참고). 가정 세션은 생략.
 * - childId: 부모 계정에서 어느 아이 프로필로 진행한 세션인지 - 아이별 리포트 필터를 위해 첨부.
 *   선생님 세션은 childId를 생략하고 대신 tutorStudentId만 넘긴다.
 */
export function recordStoryCompletion(
  token: string,
  input: {
    storyId: string;
    durationSeconds: number | null;
    outcomes: QuestionOutcome[];
    tutorStudentId?: string;
    childId?: string;
    /** 이 세션에서 사용한 companion-chat conversationId - 있으면 서버가 태그 집계를 스냅샷 저장. */
    companionConversationId?: string;
    /** 수업 상세에서 시작한 세션이면 그 수업 id. 반 수업이면 서버가 참여 학생 전원을 묶어 기록 한 건으로 남긴다. */
    lessonId?: string;
    /** 끝까지 읽었는지(COMPLETED, 기본) 중간에 나갔는지(EXITED). 같은 회차를 다시 저장하면 서버가 갱신한다. */
    endStatus?: StoryEndStatus;
    /** 수업 진행 형태(개별·소그룹·전체 반). 개별이고 참여 학생이 한 명이면 서버가 반 수업이 아니라 그 학생의 기록으로 남긴다. */
    playSetting?: 'INDIVIDUAL' | 'SMALL_GROUP' | 'WHOLE_CLASS';
    contentVersion?: string;
    readFromSceneId?: string;
    readThroughSceneId?: string;
    /**
     * 이 기기의 베타 세션 id - 로그인 전에 읽은 데모 회차(익명 회차)를 로그인한 뒤 저장할 때 보낸다. 같은 베타 세션의
     * 익명 회차면 서버가 이 계정으로 가져온다(be#43).
     */
    betaSessionId?: string;
  },
  options?: RequestOptions,
): Promise<StoryCompletionSummary> {
  return request('/v1/story-completions', { method: 'POST', body: JSON.stringify(input) }, token, options);
}

export function listStoryCompletions(
  token: string,
  filters?: { childId?: string | null },
  options?: RequestOptions,
): Promise<StoryCompletionSummary[]> {
  const query = filters?.childId ? `?childId=${encodeURIComponent(filters.childId)}` : '';
  return request(`/v1/story-completions${query}`, { method: 'GET' }, token, options);
}

/** 반 리포트 목록 한 줄 - 요약 필드에 진행 선생님·참여 학생 이름이 붙는다. */
export type ClassReportItem = StoryCompletionSummary & {
  tutorName: string | null;
  studentNames: string[];
};

/** 이 반의 최근 수업 리포트(최신순). 이 반 기관 관리자와 담임 선생님만 볼 수 있다(담임은 자기가 진행한 회차만). */
export function listClassReports(
  token: string,
  classId: string,
  limit = 10,
  options?: RequestOptions,
): Promise<ClassReportItem[]> {
  return request(`/v1/classes/${classId}/reports?limit=${limit}`, { method: 'GET' }, token, options);
}

export function getStoryCompletion(
  token: string,
  id: string,
  options?: RequestOptions,
): Promise<StoryCompletionDetail> {
  return request(`/v1/story-completions/${id}`, { method: 'GET' }, token, options);
}

/** All individual records on the selected Korean event date; no recent-list cap. */
export function listPrintableReports(token: string, classId: string, date: string, options?: RequestOptions): Promise<ClassReportItem[]> {
  return request(`/v1/classes/${classId}/reports/print?date=${encodeURIComponent(date)}`, { method: 'GET' }, token, options);
}

export type PrintedReportPreview = {
  completionId: string;
  studentName: string;
  storyId: string;
  completedAt: string;
  className: string | null;
  linked: boolean;
};

export function issuePrintedReportLink(token: string, id: string, options?: RequestOptions): Promise<{ token: string; childName: string }> {
  return request(`/v1/story-completions/${id}/parent-link`, { method: 'POST' }, token, options);
}

export function previewPrintedReport(token: string, linkToken: string, options?: RequestOptions): Promise<PrintedReportPreview> {
  return request(`/v1/printed-reports/${encodeURIComponent(linkToken)}`, { method: 'GET' }, token, options);
}

export function claimPrintedReport(token: string, linkToken: string,
  input: { childId: string } | { childName: string; childBirthYear: number },
): Promise<PrintedReportPreview> {
  return request(`/v1/printed-reports/${encodeURIComponent(linkToken)}/claim`, { method: 'POST', body: JSON.stringify(input) }, token);
}

/** 최근 N회의 전체 리포트를 outcomes와 함께 가져온다 - 목록 화면의 누적 트렌드 카드(buildRecentApproachTrend)용. */
export function listRecentStoryCompletions(
  token: string,
  limit: number,
  filters?: { childId?: string | null },
  options?: RequestOptions,
): Promise<StoryCompletionDetail[]> {
  const params = new URLSearchParams({ limit: String(limit) });
  if (filters?.childId) params.set('childId', filters.childId);
  return request(`/v1/story-completions/recent?${params.toString()}`, { method: 'GET' }, token, options);
}

/** 반·개별 수업 기록의 교사 메모 저장 - 기록 주인 선생님만. */
export function saveTeacherNote(
  token: string,
  id: string,
  note: { internal: string | null; forParents: string | null },
  options?: RequestOptions,
): Promise<TeacherNote> {
  return request(`/v1/story-completions/${id}/teacher-note`, { method: 'PUT', body: JSON.stringify(note) }, token, options);
}

/** 분석이 실패한 기록의 분석만 다시 만든다(기본 기록은 그대로). */
export function retryReportAnalysis(token: string, id: string, options?: RequestOptions): Promise<unknown> {
  return request(`/v1/story-completions/${id}/analysis/retry`, { method: 'POST' }, token, options);
}

/**
 * 로그인하지 않은 무료체험 회차의 리포트 분석을 시작한다. 서버는 주인 없는 회차이고 betaSessionId가 맞을 때만 받는다.
 * 같은 회차로 다시 불러도 작업을 한 번만 넣고 지금 상태를 돌려준다.
 */
export function startDemoReportAnalysis(
  sessionId: string,
  betaSessionId: string,
  options?: RequestOptions,
): Promise<ReportAnalysis> {
  return requestJson(
    StoryCompletionApiError,
    `/v1/play-sessions/${encodeURIComponent(sessionId)}/demo-analysis`,
    // 무료체험 회차는 서버가 체험 토큰을 확인한다. 빠지면 404라서 리포트가 "남긴 말이 없어"로 나왔다(QA 12-23).
    { method: 'POST', body: JSON.stringify({ betaSessionId }), headers: trialTokenHeader() },
    { baseUrl: apiBaseUrl, ...options, token: null },
  );
}

/** 무료체험 회차의 리포트 분석 결과를 읽는다. */
export function getDemoReportAnalysis(
  sessionId: string,
  betaSessionId: string,
  options?: RequestOptions,
): Promise<ReportAnalysis> {
  return requestJson(
    StoryCompletionApiError,
    `/v1/play-sessions/${encodeURIComponent(sessionId)}/demo-analysis?betaSessionId=${encodeURIComponent(betaSessionId)}`,
    { method: 'GET', headers: trialTokenHeader() },
    { baseUrl: apiBaseUrl, ...options, token: null },
  );
}
