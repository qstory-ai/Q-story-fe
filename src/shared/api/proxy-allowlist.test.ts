/// <reference types="node" />
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

/**
 * 앱이 부르는 API 경로가 모두 Vercel 프록시 허용 목록(api/_qstory-proxy-core.mjs)에 있는지 본다.
 * 빠지면 운영에서만 "요청한 API 경로가 프록시 허용 목록에 없어요"가 뜬다(원장 반 상세 최근 리포트에서 실제로 있었음).
 */
const here = fileURLToPath(new URL('.', import.meta.url));
const srcRoot = join(here, '..', '..');
const corePath = join(srcRoot, '..', 'api', '_qstory-proxy-core.mjs');
const SAMPLE_ID = '0a1b2c3d-1111-4222-8333-444455556666';
const SAMPLE_CODE = 'ABCD1234';
const SAMPLE_REPORT_TOKEN = 'A'.repeat(43);
const SAMPLE_PHOTO_KEY = 'abcd2345';
const SAMPLE_UT_CODE = 'A1B2C3';

test('trial proxy permits only creation, checkpoint, claim and owned completion lookup', async () => {
  const { isAllowedRoute } = await import(pathToFileURL(corePath).href);
  for (const suffix of ['', '/checkpoint', '/claim', '/guardian-code', '/guardian-code/status', '/guardian-code/verify']) assert.equal(isAllowedRoute('POST', `v1/trial-sessions/${SAMPLE_ID}${suffix}`), true);
  assert.equal(isAllowedRoute('GET', `v1/trial-sessions/for-completion/${SAMPLE_ID}`), true);
  assert.equal(isAllowedRoute('GET', `v1/trial-sessions/${SAMPLE_ID}`), false);
  assert.equal(isAllowedRoute('GET', `v1/trial-sessions/${SAMPLE_ID}/guardian-code`), false);
  assert.equal(isAllowedRoute('POST', `v1/trial-sessions/${SAMPLE_ID}/guardian-code/reset`), false);
  assert.equal(isAllowedRoute('GET', 'v1/trial-sessions'), false);
  assert.equal(isAllowedRoute('DELETE', `v1/trial-sessions/${SAMPLE_ID}`), false);
});

test('부모 리포트 비밀번호는 조회·정하기·확인·지우기만 연다', async () => {
  const { isAllowedRoute } = await import(pathToFileURL(corePath).href);
  assert.equal(isAllowedRoute('GET', 'v1/me/parent-pin'), true);
  assert.equal(isAllowedRoute('PUT', 'v1/me/parent-pin'), true);
  assert.equal(isAllowedRoute('DELETE', 'v1/me/parent-pin'), true);
  assert.equal(isAllowedRoute('POST', 'v1/me/parent-pin/verify'), true);
  assert.equal(isAllowedRoute('POST', 'v1/me/parent-pin'), false);
  assert.equal(isAllowedRoute('GET', 'v1/me/parent-pin/verify'), false);
});

test('QA 계정 관리 프록시는 필요한 경로만 열고 STAFF 가입은 열지 않는다', async () => {
  const { isAllowedRoute } = await import(pathToFileURL(corePath).href);
  assert.equal(isAllowedRoute('POST', 'v1/auth/signup/qa'), true);
  assert.equal(isAllowedRoute('GET', 'v1/qa/access'), true);
  assert.equal(isAllowedRoute('POST', 'v1/qa/access/request'), true);
  assert.equal(isAllowedRoute('GET', 'v1/admin/qa/accounts'), true);
  for (const path of ['checks', 'issues', 'screens']) assert.equal(isAllowedRoute('GET', 'v1/qa/' + path), true);
  for (const path of ['checks', 'issues', 'screens/visit', 'screens/favorite']) assert.equal(isAllowedRoute('POST', 'v1/qa/' + path), true);
  assert.equal(isAllowedRoute('PATCH', `v1/qa/issues/${SAMPLE_ID}`), true);
  assert.equal(isAllowedRoute('GET', `v1/qa/issues/${SAMPLE_ID}`), true);
  assert.equal(isAllowedRoute('DELETE', `v1/qa/issues/${SAMPLE_ID}`), false);
  assert.equal(isAllowedRoute('GET', `v1/qa/issues/${SAMPLE_ID}/screenshot`), true);
  assert.equal(isAllowedRoute('DELETE', `v1/qa/issues/${SAMPLE_ID}/screenshot`), false);
  assert.equal(isAllowedRoute('POST', 'v1/qa/screens/another-user'), false);
  assert.equal(isAllowedRoute('POST', `v1/admin/qa/accounts/${SAMPLE_ID}/review`), true);
  assert.equal(isAllowedRoute('POST', 'v1/auth/signup/staff'), false);
  assert.equal(isAllowedRoute('DELETE', `v1/admin/qa/accounts/${SAMPLE_ID}`), false);
  assert.equal(isAllowedRoute('POST', `v1/admin/qa/accounts/${SAMPLE_ID}/promote`), false);
});

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\./.test(name) ? [path] : [];
  });
}

test('앱이 부르는 API 경로는 모두 프록시 허용 목록에 있다', async () => {
  const { isAllowedRoute } = (await import(pathToFileURL(corePath).href)) as {
    isAllowedRoute: (method: string, path: string) => boolean;
  };
  const missing: string[] = [];
  for (const file of sourceFiles(srcRoot)) {
    const lines = readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, index) => {
      // `${baseUrl}/v1/...`처럼 앞에 주소 변수가 붙은 호출도 본다(실시간 분기 POST /v1/live-branch가 이 모양이라 빠졌었다).
      for (const match of line.matchAll(/[`'"](?:\$\{[^}]+\})?(\/v1\/[^`'"\s]*)[`'"]/g)) {
        // 경로 뒤 몇 줄 안의 method가 이 요청의 메서드다(requestJson 호출 모양). 가까이 없으면(요청을 다른 곳에서 만듦)
        // 어느 메서드로든 열려 있는지만 본다.
        const explicit = lines.slice(index, index + 6).join(' ').match(/method:\s*'([A-Z]+)'/)?.[1];
        const methods = explicit ? [explicit] : ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
        // `/v1/x${query}`처럼 경로 조각이 아닌 자리에 붙는 쿼리 문자열은 떼고, 경로 조각 자리의 `${...}`는 예시 id로 바꾼다.
        const raw = match[1].split('?')[0].replace(/(?<=[^/])\$\{[^}]*\}$/, '');
        const path = raw.replace(/\$\{[^}]*\}/g, SAMPLE_ID).replace(/^\//, '');
        const allowed = methods.some(
          (method) => isAllowedRoute(method, path) || isAllowedRoute(method, path.replaceAll(SAMPLE_ID, SAMPLE_CODE))
            || isAllowedRoute(method, path.replaceAll(SAMPLE_ID, SAMPLE_REPORT_TOKEN))
            || isAllowedRoute(method, path.replaceAll(SAMPLE_ID, SAMPLE_PHOTO_KEY))
            || isAllowedRoute(method, path.replaceAll(SAMPLE_ID, SAMPLE_UT_CODE)),
        );
        if (!allowed) missing.push(`${explicit ?? 'ANY'} ${raw} (${relative(srcRoot, file)}:${index + 1})`);
      }
    });
  }
  assert.deepEqual(missing, []);
});

test('관리자 회원 메일 프록시는 화면이 쓰는 경로만 연다', async () => {
  const { isAllowedRoute } = await import(pathToFileURL(corePath).href);
  for (const route of ['GET v1/admin/mail/audience', 'POST v1/admin/mail/test', 'GET v1/admin/mail/campaigns', 'POST v1/admin/mail/campaigns',
    'POST v1/admin/mail/send-log',
    'GET v1/admin/mail/templates/welcome', 'PUT v1/admin/mail/templates/welcome',
    'POST v1/admin/mail/templates/welcome/preview', 'POST v1/admin/mail/templates/welcome/test',
    'GET v1/admin/mail/saved-templates', 'POST v1/admin/mail/saved-templates',
    'DELETE v1/admin/mail/saved-templates/0f8fad5b-d9cb-469f-a165-70867728950e',
    'GET v1/admin/mail/events', 'POST v1/admin/mail/events', 'PUT v1/admin/mail/events/0f8fad5b-d9cb-469f-a165-70867728950e',
    'PUT v1/admin/mail/events/0f8fad5b-d9cb-469f-a165-70867728950e/enabled',
    'GET v1/admin/mail/photos', 'POST v1/admin/mail/photos', 'GET v1/admin/mail/photos/abcd2345',
    'GET v1/admin/mail/system-templates', 'PUT v1/admin/mail/system-templates/system-email-verification',
    'DELETE v1/admin/mail/system-templates/system-password-reset',
    'POST v1/admin/mail/system-templates/system-reporter-article/test',
    'POST v1/admin/mail/system-templates/system-winter-prereg-confirmed/preview',
    'GET v1/admin/mail/system-templates/system-winter-purchase-guide/audience',
    'POST v1/admin/mail/system-templates/system-winter-purchase-guide/send']) {
    const [method, path] = route.split(' ');
    assert.equal(isAllowedRoute(method, path), true, route);
  }
  assert.equal(isAllowedRoute('DELETE', 'v1/admin/mail/campaigns'), false);
  assert.equal(isAllowedRoute('POST', 'v1/admin/mail/templates/welcome'), false);
  assert.equal(isAllowedRoute('DELETE', 'v1/admin/mail/saved-templates'), false);
  assert.equal(isAllowedRoute('GET', 'v1/admin/mail/photos/../audience'), false);
  assert.equal(isAllowedRoute('DELETE', 'v1/admin/mail/photos/abcd2345'), false);
  assert.equal(isAllowedRoute('DELETE', 'v1/admin/mail/saved-templates/not-a-uuid'), false);
  assert.equal(isAllowedRoute('DELETE', 'v1/admin/mail/events/0f8fad5b-d9cb-469f-a165-70867728950e'), false);
  assert.equal(isAllowedRoute('PUT', 'v1/admin/mail/events/winter-2027-1'), false);
  assert.equal(isAllowedRoute('POST', 'v1/admin/mail/system-templates/system-password-reset/send'), false);
  assert.equal(isAllowedRoute('GET', 'v1/admin/mail/system-templates/system-password-reset/audience'), false);
});

test('관리자 앱 알림 프록시는 화면이 쓰는 경로만 연다', async () => {
  const { isAllowedRoute } = await import(pathToFileURL(corePath).href);
  for (const route of ['GET v1/admin/notices/audience', 'POST v1/admin/notices/test', 'GET v1/admin/notices/campaigns', 'POST v1/admin/notices/campaigns']) {
    const [method, path] = route.split(' ');
    assert.equal(isAllowedRoute(method, path), true, route);
  }
  assert.equal(isAllowedRoute('POST', 'v1/admin/notices/audience'), false);
  assert.equal(isAllowedRoute('DELETE', 'v1/admin/notices/campaigns'), false);
});

test('관리자 이용권 프록시는 목록, 기록, 바꾸기만 연다', async () => {
  const { isAllowedRoute } = await import(pathToFileURL(corePath).href);
  assert.equal(isAllowedRoute('GET', 'v1/admin/subscriptions'), true);
  assert.equal(isAllowedRoute('GET', 'v1/admin/subscriptions/logs'), true);
  assert.equal(isAllowedRoute('POST', `v1/admin/subscriptions/PERSONAL/${SAMPLE_ID}/changes`), true);
  assert.equal(isAllowedRoute('POST', `v1/admin/subscriptions/ORGANIZATION/${SAMPLE_ID}/changes`), true);
  assert.equal(isAllowedRoute('POST', `v1/admin/subscriptions/OTHER/${SAMPLE_ID}/changes`), false);
  assert.equal(isAllowedRoute('DELETE', `v1/admin/subscriptions/PERSONAL/${SAMPLE_ID}`), false);
});

test('관리자 기록 열람 프록시는 종류별 목록과 회차 대화·흐름 읽기만 연다', async () => {
  const { isAllowedRoute } = await import(pathToFileURL(corePath).href);
  for (const kind of ['SIGNUPS', 'SURVEYS', 'TRIAL_SIGNUPS', 'LAUNCH_REQUESTS', 'PARTNERSHIPS', 'REVIEWS', 'RESPONSES', 'SESSIONS']) {
    assert.equal(isAllowedRoute('GET', `v1/admin/records/${kind}`), true);
    assert.equal(isAllowedRoute('POST', `v1/admin/records/${kind}`), false);
  }
  assert.equal(isAllowedRoute('GET', 'v1/admin/records/OTHER'), false);
  assert.equal(isAllowedRoute('GET', `v1/admin/records/sessions/${SAMPLE_UT_CODE}/turns`), true);
  assert.equal(isAllowedRoute('GET', `v1/admin/records/sessions/${SAMPLE_UT_CODE}/journey`), true);
  assert.equal(isAllowedRoute('GET', 'v1/admin/records/sessions/A1B2C/turns'), false);
  assert.equal(isAllowedRoute('GET', `v1/admin/records/sessions/${SAMPLE_UT_CODE}/other`), false);
  assert.equal(isAllowedRoute('DELETE', `v1/admin/records/sessions/${SAMPLE_UT_CODE}/turns`), false);
});

test('겨울방학 사전신청은 상태·내 신청·신청·비회원 신청·취소만 연다', async () => {
  const { isAllowedRoute } = await import(pathToFileURL(corePath).href);
  assert.equal(isAllowedRoute('GET', 'v1/winter-prereg/status'), true);
  assert.equal(isAllowedRoute('GET', 'v1/winter-prereg/me'), true);
  assert.equal(isAllowedRoute('DELETE', 'v1/winter-prereg/me'), true);
  assert.equal(isAllowedRoute('POST', 'v1/winter-prereg'), true);
  assert.equal(isAllowedRoute('POST', 'v1/winter-prereg/guest'), true);
  assert.equal(isAllowedRoute('POST', 'v1/winter-prereg/guest/mail'), true);
  assert.equal(isAllowedRoute('POST', 'v1/winter-prereg/guest/cancel'), true);
  assert.equal(isAllowedRoute('GET', 'v1/winter-prereg/guest/cancel'), false);
  assert.equal(isAllowedRoute('POST', 'v1/mail/unsubscribe'), true);
  assert.equal(isAllowedRoute('GET', 'v1/mail/unsubscribe'), false);
  assert.equal(isAllowedRoute('GET', 'v1/winter-prereg'), false);
  assert.equal(isAllowedRoute('DELETE', 'v1/winter-prereg'), false);
});

test('관리자 모험대 이용권 프록시는 찾기, 주기, 주문 동작만 연다', async () => {
  const { isAllowedRoute } = await import(pathToFileURL(corePath).href);
  assert.equal(isAllowedRoute('GET', 'v1/admin/winter-passes'), true);
  assert.equal(isAllowedRoute('POST', `v1/admin/winter-passes/${SAMPLE_ID}/grant`), true);
  assert.equal(isAllowedRoute('POST', `v1/admin/winter-orders/${SAMPLE_ID}/actions`), true);
  assert.equal(isAllowedRoute('GET', `v1/admin/winter-passes/${SAMPLE_ID}/grant`), false);
  assert.equal(isAllowedRoute('POST', 'v1/admin/winter-passes/not-a-uuid/grant'), false);
  assert.equal(isAllowedRoute('DELETE', `v1/admin/winter-orders/${SAMPLE_ID}`), false);
});

test('모험대 대화·작품·관리자 리포트 경로만 연다', async () => {
  const { isAllowedRoute } = await import(pathToFileURL(corePath).href);
  const child = `v1/winter-adventure/children/${SAMPLE_ID}/weeks/1`;
  assert.equal(isAllowedRoute('POST', `${child}/chat`), true);
  assert.equal(isAllowedRoute('POST', `${child}/work`), true);
  assert.equal(isAllowedRoute('GET', `${child}/chat`), false);
  assert.equal(isAllowedRoute('POST', child), false);
  assert.equal(isAllowedRoute('PUT', `${child}/report`), false);
  assert.equal(isAllowedRoute('GET', 'v1/admin/winter-adventure/weeks/1/reports'), true);
  const admin = `v1/admin/winter-adventure/children/${SAMPLE_ID}/weeks/1/report`;
  assert.equal(isAllowedRoute('POST', `${admin}/generate`), true);
  assert.equal(isAllowedRoute('PUT', admin), true);
  assert.equal(isAllowedRoute('DELETE', admin), false);
});

test('하다 만 모험은 읽기 · 남기기 · 지우기만 연다', async () => {
  const { isAllowedRoute } = await import(pathToFileURL(corePath).href);
  const draft = `v1/winter-adventure/children/${SAMPLE_ID}/drafts/2/CREATE`;
  assert.equal(isAllowedRoute('GET', draft), true);
  assert.equal(isAllowedRoute('PUT', draft), true);
  assert.equal(isAllowedRoute('DELETE', draft), true);
  assert.equal(isAllowedRoute('POST', draft), false);
  assert.equal(isAllowedRoute('GET', `v1/winter-adventure/children/${SAMPLE_ID}/drafts/1/READ/x`), false);
});
