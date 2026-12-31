import { apiBaseUrl } from '@/shared/config';
import { requestJson, type PublicRequestOptions as RequestOptions } from '@/shared/api';

import { WinterOrderApiError } from './winter-order-api';

/**
 * 모험대 아이별 모험 기록(BE winter-adventure, 196).
 * - 목록은 홈과 이용권 화면용이라 payload가 없다. 이용권이 없으면 passOpen=false와 빈 목록이다.
 * - 한 아이 조회는 모험록용이라 payload가 있고, 이용 기간이 끝나도 읽힌다.
 * - 마치기는 이용권이 있고 그 요일이 열린 뒤에만 된다. 없으면 402, 열리기 전이면 403과 "1월 8일에 열려요."가 온다.
 *   같은 모험을 다시 하면 처음 마친 시각은 두고 payload만 바뀐다.
 */

export type AdventureStep = 'READ' | 'TALK' | 'CREATE';

export type AdventureDoneStep = {
  week: number;
  step: AdventureStep;
  storyId: string | null;
  completedAt: string;
  payload?: Record<string, unknown> | null;
};

export type AdventureChildProgress = { childId: string; name: string; done: AdventureDoneStep[] };

export type AdventureProgress = { passOpen: boolean; children: AdventureChildProgress[] };

function request<T>(path: string, init: RequestInit, token: string, options: RequestOptions = {}): Promise<T> {
  return requestJson(WinterOrderApiError, path, init, { baseUrl: apiBaseUrl, ...options, token });
}

export function fetchAdventureProgress(token: string, options?: RequestOptions): Promise<AdventureProgress> {
  return request('/v1/winter-adventure/progress', { method: 'GET' }, token, options);
}

export function fetchAdventureChild(token: string, childId: string, options?: RequestOptions): Promise<AdventureChildProgress> {
  return request(`/v1/winter-adventure/children/${encodeURIComponent(childId)}`, { method: 'GET' }, token, options);
}

export function completeAdventureStep(
  token: string,
  childId: string,
  input: { week: number; step: AdventureStep; payload?: Record<string, unknown> },
  options?: RequestOptions,
): Promise<AdventureDoneStep> {
  return request(
    `/v1/winter-adventure/children/${encodeURIComponent(childId)}/steps`,
    { method: 'POST', body: JSON.stringify(input) },
    token,
    options,
  );
}

/* -------------------------------------------------------------- 하다 만 모험(BE 204 winter_adventure_draft) */

/**
 * 하다 만 모험. 다시 로그인하거나 다른 기기에서 그 자리부터 잇게 서버에 둔다.
 * payload 모양은 FE(adventure-step/model/resume.ts)가 정한다. 없거나 그 뒤에 모험을 마쳤으면 payload가 null이다.
 */
export type AdventureDraftRecord = { week: number; step: AdventureStep; payload: Record<string, unknown> | null; updatedAt: string | null };

function draftPath(childId: string, week: number, step: AdventureStep): string {
  return `/v1/winter-adventure/children/${encodeURIComponent(childId)}/drafts/${week}/${step}`;
}

export function fetchAdventureDraft(token: string, childId: string, week: number, step: AdventureStep, options?: RequestOptions): Promise<AdventureDraftRecord> {
  return request(draftPath(childId, week, step), { method: 'GET' }, token, options);
}

/** 덮어쓴다. 탭을 닫는 중에도 끝까지 가도록 keepalive로 보낸다(본문 64KB 아래, 서버 상한 32KB). */
export function saveAdventureDraft(
  token: string,
  childId: string,
  week: number,
  step: AdventureStep,
  payload: Record<string, unknown>,
  options?: RequestOptions,
): Promise<AdventureDraftRecord> {
  return request(draftPath(childId, week, step), { method: 'PUT', body: JSON.stringify({ payload }), keepalive: true }, token, options);
}

/** 처음부터 다시 하거나 모험을 마쳤을 때 지운다. 없어도 204다. */
export function discardAdventureDraft(token: string, childId: string, week: number, step: AdventureStep, options?: RequestOptions): Promise<void> {
  return request(draftPath(childId, week, step), { method: 'DELETE' }, token, options);
}

/* -------------------------------------------------------------- 수·금 대화와 금요일 작품(BE WinterAdventureAiController) */

/**
 * 모험 대화 장면.
 * - SUMMER: 수요일 내 여름 알려주기(WED-04). ALBUM: 사진첩 보며 묻기(WED-08). HELP: 큐돌이 도와줘(WED-10).
 * - RECALL: 금요일 수요일 이야기 떠올리기(FRI-02). DESIGN: 설계 노트 세 칸(FRI-03 · 05 · 06).
 */
export type AdventureChatScene = 'SUMMER' | 'ALBUM' | 'HELP' | 'RECALL' | 'DESIGN';

/** 앞서 오간 말. friend는 동글이, guide는 큐돌이다. scene은 리포트 펼쳐 보기에서 말을 묶는 장면 이름이다. */
export type AdventureChatTurn = { from: 'child' | 'friend' | 'guide'; text: string; scene?: string };

/** 사진첩 사진 키. BE WinterAdventurePrompts.PHOTOS와 같다. */
export type AdventurePhoto = 'birthday' | 'icecream' | 'bingsu' | 'skate' | 'vacation';

export type AdventureChatRequest = {
  scene: AdventureChatScene;
  text?: string;
  history?: AdventureChatTurn[];
  memory?: { summer?: string; question?: string; design?: string[] };
  photo?: AdventurePhoto | null;
  slot?: number;
};

/**
 * 대화 답. understood=false면 다시 말해 달라는 답이라 note · idea는 비어 있다.
 * nextQuestion은 DESIGN 0 · 1칸에서만 오고, alsoNotes는 아이가 다음 칸까지 한 번에 말했을 때 그 칸들 몫이다.
 */
export type AdventureChatReply = {
  speaker: 'FRIEND' | 'GUIDE';
  speakerId: string;
  text: string;
  understood: boolean;
  note: string | null;
  idea: string | null;
  photo: AdventurePhoto | null;
  needsHelp: boolean;
  nextQuestion: string | null;
  alsoNotes: string[] | null;
};

/** 금요일 작품. draw=false는 정리 글만(FRI-08), true는 그림까지(FRI-09). 그림은 이번 주 두 장까지다. */
export type AdventureWorkRequest = { design: string[]; summer?: string; question?: string; draw: boolean };

export type AdventureWorkReply = {
  title: string;
  summary: string | null;
  story: string | null;
  reaction: string | null;
  aftertale: string | null;
  imageJobId: string | null;
  imageUrl: string | null;
  speakerId: string;
  guideSpeakerId: string;
};

export function chatAdventure(token: string, childId: string, week: number, input: AdventureChatRequest, options?: RequestOptions): Promise<AdventureChatReply> {
  return request(`/v1/winter-adventure/children/${encodeURIComponent(childId)}/weeks/${week}/chat`, { method: 'POST', body: JSON.stringify(input) }, token, options);
}

export function workAdventure(token: string, childId: string, week: number, input: AdventureWorkRequest, options?: RequestOptions): Promise<AdventureWorkReply> {
  return request(`/v1/winter-adventure/children/${encodeURIComponent(childId)}/weeks/${week}/work`, { method: 'POST', body: JSON.stringify(input) }, token, options);
}

/**
 * 작품 그림이 다 그려질 때까지 3초마다 묻는다(GET /v1/realtime-images/{id}). 보통 20~50초 걸린다.
 * 실패 · 상한 · 중단이면 null이고, 화면은 그림 없이 이어 간다. 한 번 못 물은 건 다음 간격에 다시 묻는다.
 */
export async function waitAdventureImage(
  token: string,
  jobId: string,
  signal: AbortSignal,
  { intervalMs = 3_000, timeoutMs = 90_000 }: { intervalMs?: number; timeoutMs?: number } = {},
): Promise<string | null> {
  const startedAt = Date.now();
  while (!signal.aborted && Date.now() - startedAt < timeoutMs) {
    const status = await request<{ status?: string; imageUrl?: string }>(
      `/v1/realtime-images/${encodeURIComponent(jobId)}`, { method: 'GET' }, token, { signal },
    ).catch(() => null);
    if (status?.status === 'READY' && status.imageUrl) return status.imageUrl;
    if (status?.status === 'FAILED') return null;
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, intervalMs);
      signal.addEventListener('abort', () => { clearTimeout(timer); resolve(); }, { once: true });
    });
  }
  return null;
}
