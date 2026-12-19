import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isAppleMobile, parseFirebaseWebConfig, parseWebPushRecord, webPushState, type WebPushEnv } from './web-push-logic';

const FULL = { apiKey: 'k', projectId: 'p', messagingSenderId: '1', appId: 'a', vapidKey: 'v' };

test('Firebase 웹 설정은 다섯 칸이 다 있어야 읽는다', () => {
  assert.deepEqual(parseFirebaseWebConfig(JSON.stringify({ ...FULL, extra: 'x' })), FULL);
  assert.equal(parseFirebaseWebConfig(''), null);
  assert.equal(parseFirebaseWebConfig('{oops'), null);
  assert.equal(parseFirebaseWebConfig(JSON.stringify({ ...FULL, vapidKey: '' })), null);
  assert.equal(parseFirebaseWebConfig('"text"'), null);
});

const base: WebPushEnv = {
  configured: true, isNativePlatform: false, hasServiceWorker: true, hasPushManager: true, hasNotification: true,
  isAppleMobile: false, isStandalone: false, permission: 'default', enabledFor: null, userId: 'u1',
};

test('설정이 없거나 네이티브 앱이면 웹 푸시를 숨긴다', () => {
  assert.equal(webPushState({ ...base, configured: false }), 'unavailable');
  assert.equal(webPushState({ ...base, isNativePlatform: true }), 'unavailable');
  assert.equal(webPushState({ ...base, hasServiceWorker: false }), 'unavailable');
});

test('아이폰 사파리는 홈 화면에 추가해야 켤 수 있다', () => {
  assert.equal(webPushState({ ...base, isAppleMobile: true, hasPushManager: false }), 'needs-install');
  assert.equal(webPushState({ ...base, isAppleMobile: true, isStandalone: true }), 'off');
});

test('권한과 켠 계정을 따른다', () => {
  assert.equal(webPushState({ ...base, permission: 'denied' }), 'denied');
  assert.equal(webPushState({ ...base, permission: 'granted', enabledFor: 'u1' }), 'on');
  assert.equal(webPushState({ ...base, permission: 'granted', enabledFor: 'u2' }), 'off');
  assert.equal(webPushState({ ...base, permission: 'granted' }), 'off');
});

test('아이폰과 데스크톱 모드 아이패드를 알아본다', () => {
  assert.equal(isAppleMobile('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)', 'iPhone', 5), true);
  assert.equal(isAppleMobile('Mozilla/5.0 (Macintosh)', 'MacIntel', 5), true);
  assert.equal(isAppleMobile('Mozilla/5.0 (Macintosh)', 'MacIntel', 0), false);
  assert.equal(isAppleMobile('Mozilla/5.0 (Linux; Android 14)', 'Linux armv8l', 5), false);
});

test('켠 기록은 토큰과 계정이 다 있어야 읽는다', () => {
  assert.deepEqual(parseWebPushRecord(JSON.stringify({ token: 't', userId: 'u' })), { token: 't', userId: 'u' });
  assert.equal(parseWebPushRecord(JSON.stringify({ token: 't' })), null);
  assert.equal(parseWebPushRecord('nope'), null);
  assert.equal(parseWebPushRecord(null), null);
});
