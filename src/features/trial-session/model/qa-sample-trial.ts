import { TrialStore, type Snapshot, type TrialLocal, type TrialResult } from '@/entities/trial-session';
import { qaSandboxParam } from '@/shared/qa';

/**
 * 유저 플로우 QA(피그마 2-8 체험 종료와 보호자 리포트)를 앞 단계 없이 바로 여는 예시 체험.
 * QA iframe 주소에 qaTrial이 있을 때만 쓴다. 서버에 회차를 만들지 않고, 저장도 iframe 메모리에서 끝난다.
 * - done: 책을 끝까지 읽고 꼬마 기자단·로봇 만들기를 마친 체험. 보호자 코드(123456)를 정해 둔 상태라 리포트 전에 코드를 묻는다
 * - report: done과 같지만 보호자 코드를 정하지 않은 체험. 리포트가 바로 열린다
 */
export type QaTrialPreset = 'done' | 'report';

export function qaTrialPreset(value: string | null): QaTrialPreset | null {
  return value === 'done' || value === 'report' ? value : null;
}

const CHILD_NAME = '하늘';
const REPORTER_QUESTION = '친구들과 함께할 때 어떤 기분이었나요?';
const REPORTER_ANSWER = '서로 도와주니까 든든하고 기뻤어.';
const REPORTER_THOUGHT = '어려울 때 서로 도와주는 모습이 멋졌어요.';

/** 독서 중 대화 예시. 장면 id는 그 책의 실제 장면을 쓴다. */
function sampleTurns(sceneIds: readonly string[]): Snapshot[] {
  const first = sceneIds[1] ?? sceneIds[0] ?? 'SCENE-1';
  const second = sceneIds[Math.floor(sceneIds.length / 2)] ?? first;
  const at = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
  return [
    { seq: 1, occurredAt: at(8), sceneId: first, role: 'CHILD', speaker: 'UNVERIFIED', entryMode: 'SPONTANEOUS', inputMode: 'TEXT', text: '왜 잠이 안 와?' },
    { seq: 2, occurredAt: at(8), sceneId: first, role: 'CHARACTER', text: '눈을 감아도 자꾸 생각이 떠올라서 그래. 너도 그런 적 있어?' },
    { seq: 3, occurredAt: at(5), sceneId: second, role: 'CHILD', speaker: 'UNVERIFIED', entryMode: 'INVITE', inputMode: 'TEXT', text: '나는 엄마가 노래 불러 주면 잠이 와.' },
    { seq: 4, occurredAt: at(5), sceneId: second, role: 'CHARACTER', text: '포근한 노래를 들으면 마음이 편해지는구나.' },
  ];
}

/** 순수 함수. 책 장면 id와 마지막 장면 id로 예시 체험 기록을 만든다. */
export function qaSampleTrialLocal(storyId: string, preset: QaTrialPreset, sceneIds: readonly string[], endingSceneId: string | null): TrialLocal {
  const id = `qa-sample-${storyId}-${preset}`;
  const revision = Date.now();
  const reading: Snapshot = {
    state: { status: 'complete', storyId, completedSceneId: endingSceneId ?? sceneIds.at(-1) ?? '' },
    storyId, childName: CHILD_NAME, elapsedSeconds: 540, questionOutcomes: [], sessionId: id, nextTurnSeq: 5,
    turns: sampleTurns(sceneIds),
  };
  const reporterWork = {
    title: '함께하면 더 든든해요', body: `${REPORTER_QUESTION}\n${REPORTER_ANSWER}\n${REPORTER_THOUGHT}`, imageJobId: null,
    paper: { guestId: '', guestName: '이야기 속 친구', caption: '이야기 속 친구를 만났어요.', sectionLabel: '친구 인터뷰',
      interviews: [{ question: REPORTER_QUESTION, answer: REPORTER_ANSWER }], thought: REPORTER_THOUGHT,
      editorComment: '친구의 마음을 잘 들어 주었어요.', articleNumber: 1, articleLabel: 'QA 예시 신문' },
  };
  const robotResult: Snapshot = {
    robotName: '포근이 로봇', designer: CHILD_NAME,
    answers: [
      { question: '로봇은 어떻게 생겼어?', answer: '구름처럼 동그랗고 폭신해.' },
      { question: '로봇은 무슨 일을 해?', answer: '잠이 안 오는 친구에게 자장가를 불러 줘.' },
      { question: '왜 그런 로봇을 만들고 싶어?', answer: '밤에 무서워하는 친구가 편하게 잤으면 좋겠어.' },
    ],
  };
  // 꼬마 기자단은 마지막 화면(TRY-01)에 둔다. savedView라 다시 열어도 서버에 저장하거나 메일을 보내지 않는다.
  const reporterState = { screen: 'done', overlay: null, guest: '', angle: '', opening: '', thought: REPORTER_THOUGHT, savedView: true };
  return {
    id, token: `${id}-token`, betaSessionId: `${id}-beta`, storyId, qaSample: true, finished: false, pending: [],
    guardianCodeSet: preset === 'done',
    parts: {
      READING: { id, activity: 'READING', revision, snapshot: reading },
      REPORTER: { id: `${id}-reporter`, activity: 'REPORTER', revision, snapshot: { state: reporterState, work: reporterWork, result: { work: reporterWork, thought: REPORTER_THOUGHT } } },
      ROBOT: { id: `${id}-robot`, activity: 'ROBOT', revision, snapshot: { result: robotResult } },
    },
  };
}

/** 메모리에만 두는 저장소. 예시 체험이 iframe 바깥 QA 칸 기록(실제 체험)과 섞이지 않게 한다. */
function memoryStorage(): Pick<Storage, 'getItem' | 'setItem'> {
  const rows = new Map<string, string>();
  return { getItem: key => rows.get(key) ?? null, setItem: (key, value) => { rows.set(key, value); } };
}

/** 서버 대신 답하는 함수. 열 때는 가진 기록을 그대로 돌려주고, 중간 저장은 버린다. */
function sampleSend(local: TrialLocal) {
  return <T,>(path: string): Promise<T> => {
    if (path !== local.id) return Promise.resolve({} as T);
    const activities = Object.values(local.parts).filter(part => part && part.activity !== 'READING');
    const reading = local.parts.READING;
    return Promise.resolve({
      id: local.id, storyId: local.storyId, readingSessionId: local.id,
      reading: reading?.snapshot ?? {}, readingRevision: reading?.revision ?? 0,
      activities, turns: reading?.snapshot.turns ?? [], results: [] as TrialResult[],
    } as T);
  };
}

type ScenesLoader = () => Promise<{ sceneIds: string[]; endingSceneId: string | null }>;
/** 이 iframe 문서에서 만든 예시 체험. 화면을 옮겨 주소에서 qaTrial이 빠져도 같은 책이면 이어서 쓴다. */
const samples = new Map<string, { preset: QaTrialPreset; store: Promise<TrialStore> }>();

/** 주소의 qaTrial을 읽는다. QA iframe 밖에서는 늘 null이다. 이미 예시 체험을 연 책이면 그 체험을 쓴다. */
export function qaSampleTrialFor(storyId: string): QaTrialPreset | null {
  return qaTrialPreset(qaSandboxParam('qaTrial')) ?? samples.get(storyId)?.preset ?? null;
}

export function openQaSampleTrial(storyId: string, preset: QaTrialPreset, loadScenes: ScenesLoader): Promise<TrialStore> {
  const existing = samples.get(storyId);
  if (existing?.preset === preset) return existing.store;
  const store = build(storyId, preset, loadScenes);
  samples.set(storyId, { preset, store });
  store.catch(() => samples.delete(storyId));
  return store;
}

async function build(storyId: string, preset: QaTrialPreset, loadScenes: ScenesLoader) {
  const { sceneIds, endingSceneId } = await loadScenes();
  const local = qaSampleTrialLocal(storyId, preset, sceneIds, endingSceneId);
  return new TrialStore(local, memoryStorage(), sampleSend(local)).open();
}
