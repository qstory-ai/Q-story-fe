import { qaSelection, type QaActivity } from './catalog';
import { QA_SERVERS, type QaServer } from './servers';
import { QA_SCENARIOS, QA_STATUSES, qaScenario, qaScreenPath, type QaCheckStatus, type QaScenario, type QaScreen } from './toolkit';

/**
 * 다른 QA 주소의 확인 상태를 읽고 바꾸는 다리(/qa/bridge).
 * 다리는 자기를 띄운 주소의 저장소와 API를 쓴다. 토큰은 다리 밖으로 나가지 않고, 요청과 결과만 postMessage로 오간다.
 */
export const QA_BRIDGE_PATH = '/qa/bridge';

export type QaBridgeRequest =
  | { type: 'qa-bridge:hello' }
  | { type: 'qa-bridge:list'; id: string; storyId: string }
  | { type: 'qa-bridge:set'; id: string; screen: QaScreen; status: QaCheckStatus; expectedVersion: number };

export type QaBridgeCheck = { path: string; screen: QaScreen; status: QaCheckStatus; version: number; updatedBy: string; updatedAt: string; release: string };

export type QaBridgeEvent =
  | { type: 'qa-bridge:ready'; server: QaServer; user: string }
  | { type: 'qa-bridge:auth-required'; id?: string }
  | { type: 'qa-bridge:unavailable' }
  | { type: 'qa-bridge:result'; id: string; ok: true; checks?: QaBridgeCheck[] }
  | { type: 'qa-bridge:result'; id: string; ok: false; error: string; status?: number };

const LOCAL_ORIGIN = /^http:\/\/(?:localhost|127\.0\.0\.1|\[::1\]):\d{1,5}$/;

/** 다리와 말을 주고받을 수 있는 출처. QA 두 주소만 정확히 맞으면 되고, 로컬 개발 빌드에서는 localhost도 받는다. */
export function qaBridgeOriginAllowed(origin: string, devBuild: boolean) {
  return Object.values(QA_SERVERS).some(server => server.origin === origin) || (devBuild && LOCAL_ORIGIN.test(origin));
}

const ID = /^[A-Za-z0-9-]{1,64}$/;
const STORY_ID = /^[A-Za-z0-9_-]{1,40}$/;
const STEP = /^[A-Za-z0-9_-]{1,40}$/;
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value: unknown, max: number): value is string => typeof value === 'string' && value.length <= max;
const isStatus = (value: unknown): value is QaCheckStatus => typeof value === 'string' && Object.hasOwn(QA_STATUSES, value);

function parseScreen(value: unknown): QaScreen | null {
  if (!isRecord(value)) return null;
  const { storyId, storyTitle, activity, step, scenario, runtimeStage } = value;
  if (!isText(storyId, 40) || !STORY_ID.test(storyId) || !isText(storyTitle, 200) || !isText(step, 40) || !STEP.test(step) || !isText(runtimeStage, 80)) return null;
  if (typeof activity !== 'string' || !qaSelection(activity, step)) return null;
  if (typeof scenario !== 'string' || !Object.hasOwn(QA_SCENARIOS, scenario)) return null;
  return { storyId, storyTitle, activity: activity as QaActivity, step, scenario: scenario as QaScenario, runtimeStage };
}

/** 부모 창이 다리에 보낸 요청. 모양이 조금이라도 다르면 null이라 다리는 답하지 않는다. */
export function parseQaBridgeRequest(data: unknown): QaBridgeRequest | null {
  if (!isRecord(data)) return null;
  if (data.type === 'qa-bridge:hello') return { type: 'qa-bridge:hello' };
  if (!isText(data.id, 64) || !ID.test(data.id)) return null;
  if (data.type === 'qa-bridge:list') return isText(data.storyId, 40) && STORY_ID.test(data.storyId) ? { type: 'qa-bridge:list', id: data.id, storyId: data.storyId } : null;
  if (data.type !== 'qa-bridge:set') return null;
  const screen = parseScreen(data.screen);
  const version = data.expectedVersion;
  if (!screen || !isStatus(data.status) || typeof version !== 'number' || !Number.isSafeInteger(version) || version < 0) return null;
  return { type: 'qa-bridge:set', id: data.id, screen, status: data.status, expectedVersion: version };
}

function parseCheck(value: unknown): QaBridgeCheck | null {
  if (!isRecord(value)) return null;
  const screen = parseScreen(value.screen);
  const { path, status, version, updatedBy, updatedAt, release } = value;
  if (!screen || !isText(path, 300) || !isStatus(status) || typeof version !== 'number' || !isText(updatedBy, 200) || !isText(updatedAt, 64)) return null;
  return { path, screen, status, version, updatedBy, updatedAt, release: isText(release, 200) ? release : '' };
}

/** 다리가 부모 창에 보낸 답. 확인 상태 목록은 하나씩 모양을 보고, 모르는 항목은 버린다. */
export function parseQaBridgeEvent(data: unknown): QaBridgeEvent | null {
  if (!isRecord(data)) return null;
  if (data.type === 'qa-bridge:ready') return (data.server === 'dev' || data.server === 'prod') && isText(data.user, 200) ? { type: 'qa-bridge:ready', server: data.server, user: data.user } : null;
  if (data.type === 'qa-bridge:unavailable') return { type: 'qa-bridge:unavailable' };
  const id = isText(data.id, 64) && ID.test(data.id) ? data.id : null;
  if (data.type === 'qa-bridge:auth-required') return id ? { type: 'qa-bridge:auth-required', id } : { type: 'qa-bridge:auth-required' };
  if (data.type !== 'qa-bridge:result' || !id) return null;
  if (data.ok === true) {
    if (data.checks === undefined) return { type: 'qa-bridge:result', id, ok: true };
    if (!Array.isArray(data.checks)) return null;
    return { type: 'qa-bridge:result', id, ok: true, checks: data.checks.map(parseCheck).filter((item): item is QaBridgeCheck => item !== null) };
  }
  if (data.ok !== false) return null;
  const status = typeof data.status === 'number' && Number.isInteger(data.status) ? data.status : undefined;
  return { type: 'qa-bridge:result', id, ok: false, error: isText(data.error, 300) ? data.error : '요청을 처리하지 못했어요.', ...(status === undefined ? {} : { status }) };
}

/** 나란히 보기에서 띄울 단계. 주소 값이 이상하면 null. */
export type QaSplitTarget = { storyId: string; activity: QaActivity; step: string; scenario: QaScenario };

export function qaSplitTarget(params: URLSearchParams): QaSplitTarget | null {
  const storyId = params.get('story') ?? '';
  const selection = qaSelection(params.get('activity') ?? undefined, params.get('step'));
  const scenario = qaScenario(params.get('scenario'));
  if (!STORY_ID.test(storyId) || !selection || !scenario) return null;
  return { storyId, activity: selection.group.id, step: selection.checkpoint.id, scenario };
}

/** 나란히 보기 주소. 단계 화면 주소(qaScreenPath)와 같은 값을 쿼리로 넘긴다. */
export function qaSplitPath(target: QaSplitTarget) {
  const params = new URLSearchParams({ story: target.storyId, activity: target.activity, step: target.step });
  if (target.scenario !== 'normal') params.set('scenario', target.scenario);
  return `/qa/split?${params}`;
}

/** 나란히 보기의 한쪽 iframe 주소. 서버 출처는 고정이고 경로만 단계에서 만든다. */
export function qaSplitFrameUrl(server: QaServer, target: QaSplitTarget) {
  return QA_SERVERS[server].origin + qaScreenPath(target);
}
