import assert from 'node:assert/strict';
import test from 'node:test';
import { QA_ACTIVITIES, QA_ADVENTURE_ACTIVITY, QA_ADVENTURE_PHASES, QA_TRIAL_ACTIVITY, qaAppActivity, QA_WEBSITE, isAdminHost, qaAppUrl, qaActivityEnabled, qaCheckpointEnabled, qaHostAllowed, qaPath, qaSelection } from './catalog';

test('every QA checkpoint has a stable, unambiguous deep link', () => {
  const paths = QA_ACTIVITIES.flatMap(group => group.checkpoints.map(checkpoint => {
    const path = qaPath('HG', group.id, checkpoint.id);
    const parsed = new URL(path, 'https://admin.qstory.ai.kr');
    assert.equal(qaSelection(group.id, parsed.searchParams.get('step'))?.checkpoint, checkpoint);
    return path;
  }));
  assert.equal(new Set(paths).size, paths.length);
  assert.equal(qaSelection('author', 'unknown'), null);
  assert.equal(qaSelection('unknown', 'intro'), null);
  assert.equal(qaSelection('author', null)?.checkpoint.id, 'intro');
  assert.equal(qaPath('HG', 'reporter'), '/qa/HG/reporter?step=request');
  assert.equal(qaPath('HG', 'after'), '/qa/HG/after?step=done');
});

test('after-reading selection respects the activities available for the book', () => {
  const enabled = ['PRE_READING', 'AUTHOR', 'REPORTER'];
  assert.equal(qaActivityEnabled('before', enabled), true);
  assert.equal(qaActivityEnabled('after', enabled), true);
  assert.equal(qaActivityEnabled('robot', enabled), false);
  assert.equal(qaActivityEnabled('after', ['PRE_READING']), false);
  assert.equal(qaCheckpointEnabled(qaSelection('after', 'robot')!.checkpoint, enabled), false);
  assert.equal(qaCheckpointEnabled(qaSelection('after', 'robot')!.checkpoint, [...enabled, 'ROBOT']), true);
  assert.equal(qaCheckpointEnabled(qaSelection('after', 'pick')!.checkpoint, enabled), true);
});

test('QA is restricted to explicit development hosts', () => {
  for (const host of ['admin.qstory.ai.kr', 'qa.qstory.ai.kr', 'dev.qstory.ai.kr', 'localhost', '127.0.0.1']) assert.ok(qaHostAllowed(host));
  for (const host of ['demo.qstory.ai.kr', 'app.qstory.ai.kr', 'admin.qstory.ai.kr.evil.test', 'evil-admin.qstory.ai.kr']) assert.equal(qaHostAllowed(host), false);
  assert.equal(isAdminHost('dev.qstory.ai.kr'), false);
});

test('user-flow steps keep valid unique ids and open sample screens with known presets', () => {
  const ids = QA_TRIAL_ACTIVITY.checkpoints.map(checkpoint => checkpoint.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.match(id, /^[A-Za-z0-9_-]{1,40}$/);
  for (const checkpoint of QA_TRIAL_ACTIVITY.checkpoints) {
    const params = new URL(checkpoint.url.replaceAll(':story', 'SLEEP'), 'https://admin.qstory.ai.kr').searchParams;
    const preset = params.get('qaTrial');
    if (preset) assert.ok(['done', 'report'].includes(preset), checkpoint.id);
    const finish = params.get('qaFinish');
    if (finish) assert.ok(['bye', 'code'].includes(finish), checkpoint.id);
  }
  // 피그마 2-8 순서: TRY-01, TRY-02, TR-07, TR-05, TR-05 오류, TRY-03
  const order = ['try01', 'try02', 'tr07', 'tr05', 'tr05wrong', 'try03'].map(id => ids.indexOf(id));
  assert.deepEqual([...order].sort((a, b) => a - b), order);
  assert.ok(order.every(index => index >= 0));
  // TRY-03 리포트는 끝까지 읽은 예시 체험으로 바로 연다(12-23 기획 요청).
  assert.match(QA_TRIAL_ACTIVITY.checkpoints.find(checkpoint => checkpoint.id === 'try03')?.url ?? '', /qaTrial=report/);
});

test('winter pre-registration steps sit at the end of the user flow and open /winter states', () => {
  const winter = QA_TRIAL_ACTIVITY.checkpoints.filter(checkpoint => checkpoint.group === '6 겨울 사전신청');
  const adventure = QA_TRIAL_ACTIVITY.checkpoints.filter(checkpoint => checkpoint.group === '7 그림책 모험대');
  assert.equal(winter.length, 19);
  assert.deepEqual(QA_TRIAL_ACTIVITY.checkpoints.slice(-(winter.length + adventure.length), -adventure.length), winter);
  // 모험대는 사전신청 다음, 맨 끝이다. 이용권이 열린 보호자(이용권) 계정으로 홈·서재·요일 활동·리포트를 연다.
  assert.deepEqual(QA_TRIAL_ACTIVITY.checkpoints.slice(-adventure.length), adventure);
  for (const url of ['/adventure/1/read', '/adventure/1/talk', '/adventure/1/create', '/library/adventure/1/report']) {
    assert.ok(adventure.some(checkpoint => checkpoint.url === url), url);
  }
  assert.ok(adventure.every(checkpoint => checkpoint.login === '보호자(이용권)'));
  // 사전신청·구매 단계는 이용권 없는 보호자 계정 그대로다.
  assert.ok(winter.every(checkpoint => checkpoint.login !== '보호자(이용권)'));
  const urls = new Set(winter.map(checkpoint => checkpoint.url));
  for (const url of ['/winter', '/winter?step=apply', '/winter?step=buy', '/winter?view=me', '/winter?from=trial', '/winter?view=find', '/mail/unsubscribe']) assert.ok(urls.has(url), url);
  // 회원 폼은 보호자 테스트 계정으로, 비회원 폼은 로그인 없이 연다.
  const apply = winter.filter(checkpoint => checkpoint.url === '/winter?step=apply');
  assert.deepEqual(apply.map(checkpoint => checkpoint.login ?? null), ['보호자', null, null]);
  // 구매 단계는 주문 화면(step=buy)으로 연다. 비회원 단계 하나만 로그인 없이 연다.
  const buy = winter.filter(checkpoint => checkpoint.url === '/winter?step=buy');
  assert.deepEqual(buy.map(checkpoint => checkpoint.login ?? null), ['보호자', null, '보호자', '보호자', '보호자']);
});

test('website steps open qstory.ai.kr and send its buttons back to the same QA window', () => {
  const web = QA_TRIAL_ACTIVITY.checkpoints.filter(checkpoint => checkpoint.url.startsWith(QA_WEBSITE));
  assert.deepEqual(web.map(checkpoint => checkpoint.id), ['lp01', 'winterWeb', 'winterWebMember']);
  assert.equal(QA_TRIAL_ACTIVITY.checkpoints[0].id, 'lp01', '피그마 1 랜딩 웹사이트가 맨 앞');
  assert.equal(qaAppUrl(QA_WEBSITE, 'SLEEP', null, 'admin.qstory.ai.kr'), 'https://qstory.ai.kr/?app=admin');
  assert.equal(qaAppUrl(`${QA_WEBSITE}?prereg=1`, 'SLEEP', null, 'qa.qstory.ai.kr'), 'https://qstory.ai.kr/?prereg=1&app=qa');
  assert.equal(qaAppUrl(QA_WEBSITE, 'SLEEP', null, 'dev.qstory.ai.kr'), 'https://qstory.ai.kr/?app=dev');
  assert.equal(qaAppUrl(QA_WEBSITE, 'SLEEP', null, 'localhost'), 'https://qstory.ai.kr/?app=admin');
  assert.equal(qaAppUrl('/stories/:story/before', 'SLEEP', null, 'qa.qstory.ai.kr'), '/stories/SLEEP/before', '앱 화면 주소는 그대로');
  assert.deepEqual(web.map(checkpoint => checkpoint.login ?? null), [null, null, '보호자']);
});

test('그림책 모험대 QA 활동은 모험 전 → 모험 1·2·3 → 리포트 순서로 유저 플로우와 같은 주소를 연다', () => {
  assert.equal(qaAppActivity('adventure'), QA_ADVENTURE_ACTIVITY);
  assert.equal(qaActivityEnabled('adventure', ['PRE_READING', 'AUTHOR']), false);
  const groups = [...new Set(QA_ADVENTURE_ACTIVITY.checkpoints.map(item => item.group))];
  assert.deepEqual(groups, ['모험 전 화면', '모험 1 · 월요일 그림책 세계', '모험 2 · 수요일 비밀 우체국', '모험 3 · 금요일 상상력 연구소', '리포트']);
  const trial = QA_TRIAL_ACTIVITY.checkpoints.filter(item => item.group === '7 그림책 모험대');
  assert.deepEqual(QA_ADVENTURE_ACTIVITY.checkpoints.map(({ id, url, login }) => ({ id, url, login })), trial.map(({ id, url, login }) => ({ id, url, login })));
  assert.deepEqual(QA_ADVENTURE_PHASES.map(item => item.phase), ['모험 전', '모험 1', '모험 2', '모험 3', '리포트']);
  for (const phase of QA_ADVENTURE_PHASES) assert.ok(qaSelection('adventure', phase.step), phase.step);
  assert.equal(qaPath('ADVENTURE', 'adventure', 'advTalk'), '/qa/ADVENTURE/adventure?step=advTalk');
});
