// @ts-nocheck -- Node test runner types are excluded from the application bundle.
import assert from 'node:assert/strict';
import test from 'node:test';
import { claimTrials, loadTrials, openTrial, TrialStore, resumableTrialValue } from './trial-store';

function fixture(send = async () => ({ saved: true })) {
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const local = { id: 'reading', storyId: 'SLEEP', betaSessionId: 'beta', token: 'a'.repeat(64), pending: [], parts: {
    ROBOT: { id: 'robot', activity: 'ROBOT', revision: 0, snapshot: {} },
  } };
  return { store: new TrialStore(local, storage, send), storage, local };
}
test('checkpoint failure survives reload and retries the exact session and result', async () => {
  const { store, storage } = fixture(async () => { throw Error('offline'); });
  store.patch('ROBOT', { state: { step: 'done', answer: 'my robot' }, result: { title: 'robot' }, completed: true });
  await assert.rejects(store.flush());
  assert.equal(store.getStatus(), 'error');
  const [local] = loadTrials(storage);
  assert.deepEqual(local.pending, ['ROBOT']);
  const sent=[];
  const resumed = new TrialStore(local, storage, async (path, body) => { sent.push({ path, body }); return {}; });
  assert.equal(resumed.read('ROBOT', 'state', null).answer, 'my robot');
  assert.equal(resumed.sessionId('ROBOT'), 'robot');
  await resumed.flush();
  assert.equal(sent[0].path, 'reading/checkpoint');
  assert.equal(sent[0].body.snapshot.completed, true);
  assert.equal(loadTrials(storage)[0].pending.length, 0);
});
test('a newer edit during an upload is also sent and is never acknowledged early', async () => {
  let release;
  const first = new Promise(resolve => { release = resolve; });
  const sent=[];
  const { store, local }=fixture(async (path, body) => { sent.push(body); if (sent.length === 1) await first; return {}; });
  store.patch('ROBOT', { answer: 'first' });
  const saving=store.flush();
  store.patch('ROBOT', { answer: 'second' });
  release(); await saving;
  assert.deepEqual(sent.map(row => row.snapshot.answer), ['first','second']);
  assert.ok(sent[1].revision > sent[0].revision);
  assert.deepEqual(local.pending, []);
});
test('open preserves unsent local progress and restores server reading revision', async () => {
  const { store, local }=fixture(async path => path.endsWith('/checkpoint') ? {} : {
    id: 'reading', reading: { state: { status: 'reading' } }, readingRevision: 500,
    activities: [{ id:'robot', activity:'ROBOT', revision:1, snapshot:{ answer:'old' } }], turns:[], results:[],
  });
  store.patch('ROBOT', { answer:'new' });
  await store.open(); await store.flush();
  assert.equal(store.read('ROBOT','answer',''), 'new');
  assert.equal(local.parts.READING.revision,500);
  store.patch('READING', { turns: [{ seq: 1, text:'hello' }] }); await store.flush();
  assert.equal(store.read('READING','state',null).status,'reading');
});
test('reload releases microphone state and excludes inline photos while retaining answers', () => {
  assert.deepEqual(resumableTrialValue({ paused:true, stage:'listening', draft:'answer', photo:'data:image/jpeg;base64,test', imageUrl:'https://example.test/image.png' }),
    { paused:false, stage:'heard', draft:'answer', photo:null, imageUrl:'https://example.test/image.png' });
  assert.equal(resumableTrialValue({ stage:'thinking', draft:'' }).stage,'ask');
});

test('report restores server results even when the activity checkpoint has no result', async () => {
  const result = { id: 'saved-robot', activityType: 'ROBOT', createdAt: '2026-12-03T03:00:00Z', payload: { work: { title: '친구 로봇', body: '함께 놀아요.' } } };
  const { store, storage } = fixture(async () => ({ id: 'reading', reading: {}, readingRevision: 0,
    activities: [{ id: 'robot', activity: 'ROBOT', revision: 1, snapshot: { completed: true } }], turns: [], results: [result] }));
  await store.open();
  assert.deepEqual(store.results(), [result]);
  const resumed = new TrialStore(loadTrials(storage)[0], storage);
  assert.deepEqual(resumed.results(), [result]);
});

test('report uses the pending local result once and keeps results from other activities', async () => {
  const { store, local } = fixture();
  local.results = [
    { id: 'old-robot', activityType: 'ROBOT', createdAt: '2026-12-03T03:00:00Z', payload: { work: { title: '옛 로봇' } } },
    { id: 'author', activityType: 'AUTHOR', createdAt: '2026-12-03T03:00:00Z', payload: { work: { title: '내 동화' } } },
  ];
  let notifications = 0;
  const unsubscribe = store.subscribe(() => notifications++);
  store.patch('ROBOT', { result: { work: { title: '새 로봇' } }, completed: true });
  assert.equal(notifications, 1);
  assert.deepEqual(store.results().map(row => row.payload.work.title), ['새 로봇', '내 동화']);
  unsubscribe();
  await store.flush();
});

test('unfinished checkpoints are not reported as completed activities', () => {
  const { store, local } = fixture();
  local.parts.ROBOT.snapshot = { state: { step: 'interview' }, answers: ['초안'] };
  assert.deepEqual(store.results(), []);
});

test('a route remount shares pending uploads instead of overwriting the next activity', async () => {
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const originalFetch = globalThis.fetch;
  const { storage } = fixture();
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
  let release;
  const held = new Promise(resolve => { release=resolve; });
  let uploads=0;
  globalThis.fetch = async url => {
    if(String(url).endsWith('/checkpoint')) { if (++uploads===1) await held; return Response.json({saved:true}); }
    const id=String(url).split('/').at(-1);
    return Response.json({id,reading:{},readingRevision:0,turns:[],results:[],activities:[{id:'robot',activity:'ROBOT',revision:0,snapshot:{}}]});
  };
  try {
    const first = await openTrial('route-race', 'beta');
    first.patch('ROBOT',{answer:'first'});
    const saving=first.flush();
    const next=await openTrial('route-race','beta');
    assert.equal(first,next);
    next.patch('ROBOT',{answer:'second'});
    release(); await saving;
    assert.equal(loadTrials(storage)[0].parts.ROBOT.snapshot.answer,'second');
    assert.deepEqual(loadTrials(storage)[0].pending,[]);
  } finally {
    release(); globalThis.fetch=originalFetch;
    if(originalStorage) Object.defineProperty(globalThis,'localStorage',originalStorage);
    else delete globalThis.localStorage;
  }
});
test('claim sends the chosen child only when one was picked', async () => {
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const originalFetch = globalThis.fetch;
  const sent = [];
  globalThis.fetch = async (url, init) => { sent.push({ url: String(url), body: JSON.parse(init.body) }); return Response.json({}); };
  const run = async childId => {
    const { storage, local } = fixture();
    storage.setItem('qstory.trials.v1', JSON.stringify([{ ...local, id: `claim-${childId ?? 'none'}` }]));
    Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
    const claimed = await claimTrials('auth', childId);
    assert.deepEqual(claimed, [`claim-${childId ?? 'none'}`]);
    assert.deepEqual(loadTrials(storage), []);
  };
  try {
    await run('child-1');
    await run(undefined);
    const claims = sent.filter(row => row.url.endsWith('/claim'));
    assert.equal(claims[0].body.childId, 'child-1');
    assert.equal('childId' in claims[1].body, false);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage);
    else delete globalThis.localStorage;
  }
});
test('a finished trial restarts fresh except on the finish screen and the report', async () => {
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const originalFetch = globalThis.fetch;
  const { storage } = fixture();
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
  globalThis.fetch = async url => {
    if (String(url).endsWith('/checkpoint')) return Response.json({ saved: true });
    const id = String(url).split('/').at(-1);
    return Response.json({ id, reading: {}, readingRevision: 0, turns: [], results: [], activities: [] });
  };
  try {
    const first = await openTrial('finish-reset', 'beta');
    first.patch('ROBOT', { result: { title: 'robot' }, completed: true });
    await first.flush();
    first.markFinished();
    const report = await openTrial('finish-reset', 'beta', true);
    assert.equal(report.local.id, first.local.id);
    const next = await openTrial('finish-reset', 'beta');
    assert.notEqual(next.local.id, first.local.id);
    assert.equal(next.local.parts.ROBOT, undefined);
    const rows = loadTrials(storage).filter(row => row.storyId === 'finish-reset');
    assert.equal(rows.length, 2);
    assert.equal(rows.find(row => row.id === first.local.id).archived, true);
    // 이미 열린 예전 스토어가 나중에 저장해도 보관 표시가 지워지지 않는다.
    first.patch('ROBOT', { answer: 'late' });
    assert.equal(loadTrials(storage).find(row => row.id === first.local.id).archived, true);
    assert.equal((await openTrial('finish-reset', 'beta')).local.id, next.local.id);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage);
    else delete globalThis.localStorage;
  }
});
test('a QA sample trial checks the guardian code locally without calling the server', async () => {
  const { trialGuardianCodeRequired, verifyTrialGuardianCode, QA_SAMPLE_GUARDIAN_CODE } = await import('./trial-store');
  const original = globalThis.fetch;
  globalThis.fetch = async () => { throw Error('no server for QA samples'); };
  try {
    const { store, local } = fixture();
    local.qaSample = true;
    assert.equal(await trialGuardianCodeRequired(store), false);
    local.guardianCodeSet = true;
    assert.equal(await trialGuardianCodeRequired(store), true);
    assert.deepEqual(await verifyTrialGuardianCode(store, QA_SAMPLE_GUARDIAN_CODE), { verified: true });
    assert.equal((await verifyTrialGuardianCode(store, '000000')).verified, false);
  } finally { globalThis.fetch = original; }
});
