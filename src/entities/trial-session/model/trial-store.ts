import { apiBaseUrl } from '@/shared/config';
import { authorizationHeader } from '@/shared/api';
import { authStorages } from '@/shared/qa';

export type TrialActivity = 'PRE_READING' | 'READING' | 'ROBOT' | 'AUTHOR' | 'REPORTER';
export type Snapshot = Record<string, unknown>;
export type TrialResult = { id: string; activityType: Exclude<TrialActivity, 'READING'>; createdAt: string; payload: Snapshot };
type Part = { id: string; activity: TrialActivity; revision: number; snapshot: Snapshot };
type Reply = { id: string; storyId: string; readingSessionId: string; reading: Snapshot; readingRevision: number; activities: Part[]; turns: unknown[]; results: TrialResult[] };
export type TrialLocal = { id: string; token: string; betaSessionId: string; storyId: string; archived?: boolean; finished?: boolean; parts: Partial<Record<TrialActivity, Part>>; pending: TrialActivity[]; results?: TrialResult[]; guardianCodeSet?: boolean; qaSample?: boolean };
const KEY = 'qstory.trials.v1';
const claimedIds = new Set<string>();
type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>;
// QA 칸(iframe) 안의 체험은 바깥 창 메모리에 둔다. 같은 브라우저의 다른 체험·QA와 섞이지 않는다.
function storage(): Storage | null { try { return authStorages().local() ?? null; } catch { return null; } }
export function loadTrials(target: Storage | null = storage()): TrialLocal[] {
  try { const rows: unknown = JSON.parse(target?.getItem(KEY) ?? '[]'); return Array.isArray(rows) ? rows.filter((v): v is TrialLocal => Boolean(v && typeof v.id === 'string' && typeof v.token === 'string' && typeof v.storyId === 'string' && v.parts && Array.isArray(v.pending))) : []; } catch { return []; }
}
function persist(local: TrialLocal, target: Storage | null) {
  if (claimedIds.has(local.id)) return;
  if (!target) throw new Error('체험 기록을 보관하려면 브라우저 저장 공간을 허용해 주세요.');
  const rows = loadTrials(target).filter(row => row.id !== local.id);
  target.setItem(KEY, JSON.stringify([...rows, local]));
}
function remove(id: string) { const target = storage(); target?.setItem(KEY, JSON.stringify(loadTrials(target).filter(row => row.id !== id))); }
export async function trialRequest<T>(path: string, input?: unknown, authToken?: string): Promise<T> {
  const response = await fetch(`${apiBaseUrl}/v1/trial-sessions/${path}`, {
    method: input === undefined ? 'GET' : 'POST',
    headers: { 'content-type': 'application/json', ...authorizationHeader(), ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}) },
    ...(input === undefined ? {} : { body: JSON.stringify(input) }),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error('체험 기록을 저장하지 못했어요. 연결을 확인하고 다시 시도해 주세요.');
  return response.json() as Promise<T>;
}

/** Remove transient microphone/network state and base64 photos before resuming or uploading. */
export function resumableTrialValue<T>(value: T): T {
  if (typeof value === 'string') return (/^data:(image|audio)\//.test(value) ? null : value) as T;
  if (Array.isArray(value)) return value.map(resumableTrialValue) as T;
  if (!value || typeof value !== 'object') return value;
  const result = Object.fromEntries(Object.entries(value).map(([key, item]) => [key, resumableTrialValue(item)]));
  if ('paused' in result) result.paused = false;
  if (['requesting', 'listening', 'transcribing', 'thinking'].includes(String(result.stage))) result.stage = result.draft ? 'heard' : 'ask';
  return result as T;
}

export class TrialStore {
  private listeners = new Set<() => void>();
  private status: 'saved' | 'saving' | 'error' = 'saved';
  private timer: ReturnType<typeof setTimeout> | null = null;
  private inFlight: Promise<void> | null = null;
  turns: unknown[] = [];
  constructor(readonly local: TrialLocal, private readonly target: Storage | null = storage(), private readonly send = trialRequest) {}
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  getStatus = () => this.status;
  private notify(status: typeof this.status) { this.status = status; this.listeners.forEach(fn => fn()); }
  read<T>(activity: TrialActivity, field: string, fallback: T): T { return (this.local.parts[activity]?.snapshot[field] as T | undefined) ?? fallback; }
  /** 보호자 코드를 서버에 저장했다는 표시. 상태 조회가 실패해도 이 기기에서는 코드를 묻는다. */
  markGuardianCodeSet() {
    if (this.local.guardianCodeSet) return;
    this.local.guardianCodeSet = true;
    try { persist(this.local, this.target); } catch { /* 저장 공간이 없으면 서버 상태만 믿는다 */ }
  }
  /** 아이가 마무리 화면(TR-04)까지 왔다는 표시. 다음에 체험 화면을 새로 열면 이 기록은 보관하고 처음부터 시작한다. */
  markFinished() {
    if (this.local.finished) return;
    this.local.finished = true;
    try { persist(this.local, this.target); } catch { /* 저장 공간이 없으면 다음 체험도 처음부터 열린다 */ }
  }
  sessionId(activity: TrialActivity) { return activity === 'READING' ? this.local.id : this.local.parts[activity]?.id; }
  results(): TrialResult[] {
    // 서버 결과와 아직 업로드되지 않은 결과를 합친다. 진행 스냅샷에 result가 없어도
    // 이미 저장된 결과물은 리포트에서 사라지지 않는다.
    const results = new Map((this.local.results ?? []).map(result => [result.activityType, result]));
    for (const part of Object.values(this.local.parts)) {
      if (!part || part.activity === 'READING' || !part.snapshot.result) continue;
      results.set(part.activity, { id: part.id, activityType: part.activity, payload: part.snapshot.result as Snapshot, createdAt: new Date(part.revision).toISOString() });
    }
    return [...results.values()];
  }
  patch(activity: TrialActivity, patch: Snapshot) {
    if (claimedIds.has(this.local.id)) return;
    const previous = this.local.parts[activity] ?? { id: this.local.id, activity, revision: 0, snapshot: {} };
    const snapshot = { ...previous.snapshot, ...resumableTrialValue(patch) };
    if (JSON.stringify(previous.snapshot) === JSON.stringify(snapshot)) return;
    this.local.parts[activity] = { ...previous, snapshot, revision: Math.max(Date.now(), previous.revision + 1) };
    if (!this.local.pending.includes(activity)) this.local.pending.push(activity);
    try { persist(this.local, this.target); } catch { this.notify('error'); return; }
    this.notify('saving');
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => { void this.flush().catch(() => undefined); }, 350);
  }
  async open() {
    const reply = await this.send<Reply>(this.local.id, { token: this.local.token, storyId: this.local.storyId, betaSessionId: this.local.betaSessionId });
    for (const part of reply.activities) {
      const local = this.local.parts[part.activity];
      if (!local || !this.local.pending.includes(part.activity) || part.revision > local.revision) this.local.parts[part.activity] = part;
      else this.local.parts[part.activity] = { ...local, id: part.id };
    }
    if (!this.local.pending.includes('READING')) this.local.parts.READING = { id: reply.id, activity: 'READING', revision: reply.readingRevision, snapshot: reply.reading };
    const localTurns = this.local.parts.READING?.snapshot.turns;
    this.turns = Array.isArray(localTurns) && localTurns.length >= reply.turns.length ? localTurns : reply.turns;
    this.local.results = reply.results ?? [];
    persist(this.local, this.target);
    this.notify(this.status);
    if (this.local.pending.length) void this.flush().catch(() => undefined);
    return this;
  }
  flush = (): Promise<void> => {
    if (this.timer) { clearTimeout(this.timer); this.timer = null; }
    if (this.inFlight) return this.inFlight;
    const run = async () => {
      try {
        while (this.local.pending.length) {
          this.notify('saving');
          const activity = this.local.pending[0];
          const part = this.local.parts[activity]!;
          await this.send(`${this.local.id}/checkpoint`, { token: this.local.token, activity, revision: part.revision, snapshot: part.snapshot });
          if (this.local.parts[activity]?.revision === part.revision) this.local.pending = this.local.pending.filter(item => item !== activity);
          persist(this.local, this.target);
        }
        this.notify('saved');
      } catch (error) { this.notify('error'); throw error; }
    };
    this.inFlight = run().finally(() => { this.inFlight = null; });
    return this.inFlight;
  };
  async restart() {
    await this.flush();
    this.local.archived = true;
    persist(this.local, this.target);
    window.location.assign(`/stories/${encodeURIComponent(this.local.storyId)}/before`);
  }
}

const opening = new Map<string, Promise<TrialStore>>();
// Route unmounts can still finish an upload after the next activity has mounted.
// Share the store so an old page cannot overwrite the next page's pending edits.
const activeStores = new Map<string, TrialStore>();
/**
 * keepFinished: 마무리 화면과 부모 리포트처럼 끝난 체험을 그대로 보여 줘야 하는 화면에서만 true.
 * 그 밖의 화면(무료 체험 시작, 독서 전·독후 활동)은 끝난 체험을 보관하고 새 체험을 연다.
 */
export function openTrial(storyId: string, betaSessionId: string, keepFinished = false): Promise<TrialStore> {
  const existing = opening.get(storyId);
  if (existing) return existing;
  let latest = loadTrials().filter(row => row.storyId === storyId && !row.archived).at(-1);
  if (latest?.finished && !keepFinished) {
    // 이미 열린 스토어가 있으면 그 객체에 표시해야 나중 저장이 보관 표시를 지우지 않는다.
    const finished = activeStores.get(latest.id)?.local ?? latest;
    finished.archived = true;
    try { persist(finished, storage()); } catch { /* 아래 새 체험 저장에서 같은 오류를 알린다 */ }
    latest = undefined;
  }
  const local = latest ?? {
    id: crypto.randomUUID(), token: crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().replaceAll('-', ''), betaSessionId, storyId, parts: {}, pending: [],
  };
  persist(local, storage());
  const store = activeStores.get(local.id) ?? new TrialStore(local);
  activeStores.set(local.id, store);
  const promise = store.open().finally(() => opening.delete(storyId));
  opening.set(storyId, promise);
  return promise;
}
/**
 * 이 브라우저의 체험 기록을 로그인한 계정으로 옮긴다. childId를 주면 그 아이의 리포트로 남는다(be 142~).
 * 그 전 서버는 모르는 필드라 무시하고 아이 없이 옮긴다.
 */
export async function claimTrials(authToken: string, childId?: string | null): Promise<string[]> {
  const claimed: string[] = [];
  for (const local of loadTrials()) {
    // A failed first open has no server session or activity to claim.
    if (!Object.keys(local.parts).length) { remove(local.id); continue; }
    const store = new TrialStore(local);
    await store.flush();
    await trialRequest(`${local.id}/claim`, { token: local.token, ...(childId ? { childId } : {}) }, authToken);
    claimedIds.add(local.id);
    activeStores.delete(local.id);
    remove(local.id);
    claimed.push(local.id);
  }
  return claimed;
}
export function trialActivitiesForCompletion(completionId: string, token: string): Promise<TrialResult[]> {
  return trialRequest(`for-completion/${encodeURIComponent(completionId)}`, undefined, token);
}

/**
 * 보호자 코드(시안 TR-05). 체험 시작 때 보호자가 6자리 숫자를 정하고(필수, 12-12), 아이가 활동을 마치고
 * 리포트로 넘어갈 때 그 숫자를 다시 묻는다. 상태 조회가 실패하면 이 기기에서 코드를 정했는지로 판단한다.
 * 코드를 정한 적 없는 예전 체험은 묻지 않고 바로 리포트로 간다.
 */
export const GUARDIAN_CODE_LENGTH = 6;
export type GuardianCodeCheck = { verified: true } | { verified: false; remaining?: number; locked?: boolean };

export function isGuardianCode(code: string): boolean {
  return new RegExp(`^[0-9]{${GUARDIAN_CODE_LENGTH}}$`).test(code);
}

/**
 * 유저 플로우 QA의 예시 체험(qaSample)은 서버에 회차가 없다. 보호자 코드도 서버 대신 이 값과 비교한다.
 * 예시 체험은 QA iframe에서만 만들어지므로 실제 체험에는 쓰이지 않는다.
 */
export const QA_SAMPLE_GUARDIAN_CODE = '123456';

export async function setTrialGuardianCode(trial: TrialStore, code: string): Promise<boolean> {
  if (!isGuardianCode(code)) return false;
  if (trial.local.qaSample) { trial.markGuardianCodeSet(); return true; }
  try { await trialRequest(`${trial.local.id}/guardian-code`, { token: trial.local.token, code }); } catch { return false; }
  trial.markGuardianCodeSet();
  return true;
}

export async function trialGuardianCodeRequired(trial: TrialStore): Promise<boolean> {
  if (trial.local.qaSample) return trial.local.guardianCodeSet === true;
  try {
    const reply = await trialRequest<{ required?: unknown }>(`${trial.local.id}/guardian-code/status`, { token: trial.local.token });
    return reply.required === true || trial.local.guardianCodeSet === true;
  } catch { return trial.local.guardianCodeSet === true; }
}

export async function verifyTrialGuardianCode(trial: TrialStore, code: string): Promise<GuardianCodeCheck> {
  if (trial.local.qaSample) return code === QA_SAMPLE_GUARDIAN_CODE ? { verified: true } : { verified: false, remaining: 4 };
  const response = await fetch(`${apiBaseUrl}/v1/trial-sessions/${trial.local.id}/guardian-code/verify`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...authorizationHeader() },
    body: JSON.stringify({ token: trial.local.token, code }),
    signal: AbortSignal.timeout(20000),
  });
  if (response.status === 429) return { verified: false, locked: true };
  if (!response.ok) throw new Error('코드를 확인하지 못했어요. 연결을 확인하고 다시 시도해 주세요.');
  const reply = await response.json() as { verified?: unknown; remaining?: unknown };
  return reply.verified === true ? { verified: true } : { verified: false, remaining: typeof reply.remaining === 'number' ? reply.remaining : undefined };
}
