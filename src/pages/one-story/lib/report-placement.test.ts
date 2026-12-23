// @ts-nocheck -- Node 테스트 러너 타입은 Expo 번들에서 의도적으로 제외한다.
import assert from 'node:assert/strict';
import test from 'node:test';

import { entryAction, reportWaitsForReading, trialPlayerSearch, showsParentReportInPlayer, wantsReportOnEntry } from './report-placement';

const member = (role) => ({ status: 'authenticated', token: 't', user: { role } });
const plain = { isClassLesson: false, isKiosk: false, isNativeApp: false };
const app = { ...plain, isNativeApp: true };

test('로그인하지 않은 체험은 플레이어에서 보호자 리포트를 본다', () => {
  assert.equal(showsParentReportInPlayer({ authState: { status: 'anonymous' }, ...plain }), true);
  assert.equal(showsParentReportInPlayer({ authState: { status: 'loading' }, ...plain }), true);
});

test('웹에서는 로그인한 보호자 계정도 체험과 같이 플레이어에서 리포트를 본다', () => {
  for (const role of ['PARENT', 'DIRECTOR', 'STAFF']) {
    assert.equal(showsParentReportInPlayer({ authState: member(role), ...plain }), true, role);
  }
});

test('태블릿 앱의 로그인한 보호자 계정은 플레이어에서 리포트를 열지 않는다', () => {
  for (const role of ['PARENT', 'DIRECTOR', 'STAFF']) {
    assert.equal(showsParentReportInPlayer({ authState: member(role), ...app }), false, role);
  }
  assert.equal(showsParentReportInPlayer({ authState: { status: 'anonymous' }, ...app }), true);
  assert.equal(showsParentReportInPlayer({ authState: member('TUTOR'), ...app }), true);
  assert.equal(showsParentReportInPlayer({ authState: member('PARENT'), ...app, isKiosk: true }), true);
});

test('선생님, 반 수업, 체험 모드는 예전처럼 플레이어에서 기록을 연다', () => {
  assert.equal(showsParentReportInPlayer({ authState: member('TUTOR'), ...plain }), true);
  assert.equal(showsParentReportInPlayer({ authState: member('PARENT'), isClassLesson: true, isKiosk: false, isNativeApp: false }), true);
  assert.equal(showsParentReportInPlayer({ authState: member('PARENT'), isClassLesson: false, isKiosk: true, isNativeApp: false }), true);
});

test('report=1 주소만 리포트로 돌아온 것으로 본다', () => {
  assert.equal(wantsReportOnEntry('?resume=1&report=1'), true);
  assert.equal(wantsReportOnEntry('?resume=1'), false);
  assert.equal(wantsReportOnEntry('?report=0'), false);
});

test('리포트로 돌아오면 다 읽은 기록을 되살려 리포트를 열고, 기록이 없으면 새로 시작하지 않는다', () => {
  assert.equal(entryAction({ entry: 'resume', candidate: 'complete', openReport: true }), 'resume-report');
  assert.equal(entryAction({ entry: 'resume', candidate: 'none', openReport: true }), 'none');
  assert.equal(entryAction({ entry: 'resume', candidate: 'in-progress', openReport: true }), 'none');
});

test('리포트 요청이 없으면 예전 들어오기 규칙 그대로다', () => {
  assert.equal(entryAction({ entry: undefined, candidate: 'complete', openReport: false }), 'none');
  assert.equal(entryAction({ entry: 'resume', candidate: 'in-progress', openReport: false }), 'resume');
  assert.equal(entryAction({ entry: 'resume', candidate: 'none', openReport: false }), 'start');
  assert.equal(entryAction({ entry: 'start', candidate: 'none', openReport: false }), 'start');
  assert.equal(entryAction({ entry: 'start', candidate: 'in-progress', openReport: false }), 'none');
  assert.equal(entryAction({ entry: 'start', startSceneId: 'SLEEP-F02', candidate: 'in-progress', openReport: false }), 'resume');
});

test('리포트 주소로 왔는데 끝까지 읽지 않은 기록만 있으면 리포트 대기 안내를 띄운다', () => {
  assert.equal(reportWaitsForReading({ openReport: true, candidate: 'in-progress' }), true);
  assert.equal(reportWaitsForReading({ openReport: true, candidate: 'complete' }), false);
  assert.equal(reportWaitsForReading({ openReport: true, candidate: 'none' }), false);
  assert.equal(reportWaitsForReading({ openReport: false, candidate: 'in-progress' }), false);
});

test('체험 플레이어는 다 읽은 화면과 리포트를 주소에 남겨 새로고침해도 그 화면으로 돌아온다', () => {
  assert.equal(trialPlayerSearch('', { complete: false, report: false }), null);
  assert.equal(trialPlayerSearch('?from=detail', { complete: true, report: false }), '?from=detail&resume=1');
  assert.equal(trialPlayerSearch('?resume=1', { complete: true, report: true }), '?resume=1&report=1');
  assert.equal(trialPlayerSearch('?resume=1&report=1', { complete: true, report: false }), '?resume=1');
  assert.equal(trialPlayerSearch('?resume=1&report=1', { complete: true, report: true }), null);
  assert.equal(trialPlayerSearch('?scene=SLEEP-F02&restart=1', { complete: true, report: false }), '?resume=1');
});
