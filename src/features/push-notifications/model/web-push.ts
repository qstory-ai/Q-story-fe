import { Capacitor } from '@capacitor/core';

import { readEnv } from '@/shared/config';

import { registerPushToken, removePushToken } from '../api/push-token-api';
import {
  isAppleMobile,
  parseFirebaseWebConfig,
  parseWebPushRecord,
  webPushState,
  type FirebaseWebConfig,
  type WebPushRecord,
  type WebPushState,
} from './web-push-logic';

/**
 * 웹 브라우저와 홈 화면에 설치한 PWA의 푸시. 네이티브 앱(native-push.ts)과 같은 서버 경로를 쓰고 platform만 WEB이다.
 *
 * 흐름: 마이페이지 설정에서 "이 기기에서 알림 받기"를 누른다 → 브라우저 알림 권한을 묻는다 →
 * Firebase Messaging이 우리 서비스 워커(public/sw.js)로 푸시 구독을 만들고 FCM 토큰을 준다 →
 * POST /v1/me/push-tokens(platform WEB)로 계정에 묶는다. 서버는 앱과 똑같이 FCM HTTP v1로 보내고,
 * sw.js의 push 이벤트가 알림을 띄운다.
 *
 * 켠 기록(토큰, 계정)은 localStorage에 둔다. 다른 계정으로 로그인하면 꺼진 것으로 보고 그 계정으로 다시 켜야 한다.
 * 로그아웃하면 서버에서 토큰을 푼다. 같은 기기를 여럿이 써도 로그아웃한 계정의 알림은 오지 않는다.
 * firebase 코드는 버튼을 누르거나 켠 계정으로 로그인했을 때만 불러온다(첫 화면 번들에 넣지 않는다).
 */

const RECORD_KEY = 'qstory.web-push';

let configCache: FirebaseWebConfig | null | undefined;
function config(): FirebaseWebConfig | null {
  if (configCache === undefined) configCache = parseFirebaseWebConfig(readEnv('VITE_FIREBASE_WEB_CONFIG'));
  return configCache;
}

function readRecord(): WebPushRecord | null {
  try {
    return parseWebPushRecord(globalThis.localStorage?.getItem(RECORD_KEY) ?? null);
  } catch {
    return null;
  }
}

function writeRecord(record: WebPushRecord | null): void {
  try {
    if (record) globalThis.localStorage?.setItem(RECORD_KEY, JSON.stringify(record));
    else globalThis.localStorage?.removeItem(RECORD_KEY);
  } catch {
    // 저장소를 못 쓰면 다음 방문에 꺼진 것으로 보인다. 다시 누르면 된다.
  }
}

function isStandalone(): boolean {
  try {
    return window.matchMedia?.('(display-mode: standalone)').matches === true
      || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  } catch {
    return false;
  }
}

export function currentWebPushState(userId: string): WebPushState {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return 'unavailable';
  const hasNotification = typeof Notification !== 'undefined';
  return webPushState({
    configured: config() !== null,
    isNativePlatform: Capacitor.isNativePlatform(),
    hasServiceWorker: 'serviceWorker' in navigator,
    hasPushManager: 'PushManager' in window,
    hasNotification,
    isAppleMobile: isAppleMobile(navigator.userAgent, navigator.platform, navigator.maxTouchPoints ?? 0),
    isStandalone: isStandalone(),
    permission: hasNotification ? Notification.permission : null,
    enabledFor: readRecord()?.userId ?? null,
    userId,
  });
}

async function messaging(cfg: FirebaseWebConfig) {
  const [{ getApps, initializeApp }, fm] = await Promise.all([import('firebase/app'), import('firebase/messaging')]);
  if (!(await fm.isSupported())) return null;
  const app = getApps()[0] ?? initializeApp({
    apiKey: cfg.apiKey, projectId: cfg.projectId, messagingSenderId: cfg.messagingSenderId, appId: cfg.appId,
  });
  return { messaging: fm.getMessaging(app), getToken: fm.getToken, deleteToken: fm.deleteToken };
}

/** 배포본은 앱이 sw.js를 이미 등록해 둔다. 개발 서버처럼 없으면 여기서 등록한다. */
async function serviceWorker(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration('/');
  if (!existing) await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  return navigator.serviceWorker.ready;
}

async function fetchToken(cfg: FirebaseWebConfig): Promise<string | null> {
  const fm = await messaging(cfg);
  if (!fm) return null;
  return fm.getToken(fm.messaging, { vapidKey: cfg.vapidKey, serviceWorkerRegistration: await serviceWorker() });
}

/** 버튼을 눌렀을 때. 권한을 묻고 토큰을 서버에 올린다. 돌려준 값으로 화면 상태를 바꾼다. */
export async function enableWebPush(authToken: string, userId: string): Promise<WebPushState> {
  const cfg = config();
  if (!cfg) return 'unavailable';
  const permission = await Notification.requestPermission();
  if (permission === 'denied') return 'denied';
  if (permission !== 'granted') return 'off';
  const token = await fetchToken(cfg);
  if (!token) return 'unavailable';
  await registerPushToken(authToken, token, 'WEB');
  writeRecord({ token, userId });
  return 'on';
}

/** 끄기. 서버에서 이 기기 토큰을 풀고 브라우저 구독도 지운다. */
export async function disableWebPush(authToken: string): Promise<void> {
  const record = readRecord();
  writeRecord(null);
  if (!record) return;
  await removePushToken(authToken, record.token).catch((error: unknown) => console.warn('[web-push] 토큰 해제 실패', error));
  const cfg = config();
  if (!cfg) return;
  try {
    const fm = await messaging(cfg);
    if (fm) await fm.deleteToken(fm.messaging);
  } catch (error) {
    console.warn('[web-push] 브라우저 등록 삭제 실패', error);
  }
}

/**
 * 로그인 상태가 되면 부른다. 이 계정으로 켜 둔 기기면 토큰을 다시 받아 올린다.
 * FCM 웹 토큰은 가끔 바뀌고, 서버가 죽은 토큰으로 판단해 꺼 둔 경우도 다시 살린다.
 */
export async function refreshWebPush(authToken: string, userId: string): Promise<void> {
  if (currentWebPushState(userId) !== 'on') return;
  const cfg = config();
  if (!cfg) return;
  try {
    const token = await fetchToken(cfg);
    if (!token) return;
    await registerPushToken(authToken, token, 'WEB');
    writeRecord({ token, userId });
  } catch (error) {
    console.warn('[web-push] 토큰 갱신 실패', error);
  }
}

/**
 * 로그아웃 직전. 서버에서 토큰을 풀어 로그아웃한 동안에는 알림이 오지 않게 한다.
 * 켠 기록은 남겨 둔다. 같은 계정으로 다시 로그인하면 refreshWebPush가 다시 올리고, 다른 계정이면 꺼진 것으로 보인다.
 */
export function endWebPush(authToken: string): void {
  const record = readRecord();
  if (!record) return;
  removePushToken(authToken, record.token).catch((error: unknown) => console.warn('[web-push] 토큰 해제 실패', error));
}
