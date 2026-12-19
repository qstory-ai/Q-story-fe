/**
 * 웹 푸시(브라우저, 홈 화면에 설치한 PWA)의 순수 판단 로직. 브라우저 API 없이 테스트할 수 있게 따로 둔다(web-push.ts가 쓴다).
 */

/** Firebase 웹 앱 설정과 웹 푸시 인증서 키(VAPID 공개 키). 모두 공개값이다. */
export type FirebaseWebConfig = {
  apiKey: string;
  projectId: string;
  messagingSenderId: string;
  appId: string;
  vapidKey: string;
};

const REQUIRED: (keyof FirebaseWebConfig)[] = ['apiKey', 'projectId', 'messagingSenderId', 'appId', 'vapidKey'];

/** 배포 변수 VITE_FIREBASE_WEB_CONFIG(JSON)를 읽는다. 비었거나 칸이 하나라도 빠지면 null이고 웹 푸시를 숨긴다. */
export function parseFirebaseWebConfig(raw: string): FirebaseWebConfig | null {
  if (!raw.trim()) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!value || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  const config = {} as FirebaseWebConfig;
  for (const key of REQUIRED) {
    const field = record[key];
    if (typeof field !== 'string' || !field.trim()) return null;
    config[key] = field.trim();
  }
  return config;
}

/**
 * 이 기기에서 알림을 받을 수 있는 상태.
 * - unavailable: 설정이 없거나 브라우저가 웹 푸시를 못 한다. 네이티브 앱도 여기다(앱은 따로 푸시를 받는다)
 * - needs-install: 아이폰·아이패드 사파리. 홈 화면에 추가한 앱에서만 웹 푸시가 된다
 * - denied: 브라우저에서 알림을 막았다. 브라우저 설정에서 직접 풀어야 한다
 * - off: 켤 수 있다
 * - on: 이 계정으로 이 기기에 알림이 온다
 */
export type WebPushState = 'unavailable' | 'needs-install' | 'denied' | 'off' | 'on';

export type WebPushEnv = {
  configured: boolean;
  isNativePlatform: boolean;
  hasServiceWorker: boolean;
  hasPushManager: boolean;
  hasNotification: boolean;
  isAppleMobile: boolean;
  isStandalone: boolean;
  permission: 'default' | 'granted' | 'denied' | null;
  /** 이 기기에서 알림을 켠 계정. 다른 계정으로 로그인하면 꺼진 것으로 본다. */
  enabledFor: string | null;
  userId: string;
};

export function webPushState(env: WebPushEnv): WebPushState {
  if (!env.configured || env.isNativePlatform) return 'unavailable';
  if (env.isAppleMobile && !env.isStandalone && !env.hasPushManager) return 'needs-install';
  if (!env.hasServiceWorker || !env.hasPushManager || !env.hasNotification) return 'unavailable';
  if (env.permission === 'denied') return 'denied';
  if (env.permission === 'granted' && env.enabledFor === env.userId) return 'on';
  return 'off';
}

/** 아이폰, 아이패드인지. 아이패드 사파리는 맥처럼 보고하므로 터치 지점 수로 가른다. */
export function isAppleMobile(userAgent: string, platform: string, maxTouchPoints: number): boolean {
  if (/iPhone|iPad|iPod/.test(userAgent)) return true;
  return platform === 'MacIntel' && maxTouchPoints > 1;
}

/** 이 기기에서 알림을 켠 (FCM 토큰, 계정) 기록. localStorage에 JSON으로 둔다. 모양이 틀리면 null. */
export type WebPushRecord = { token: string; userId: string };

export function parseWebPushRecord(raw: string | null): WebPushRecord | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<WebPushRecord>;
    if (typeof value?.token === 'string' && value.token && typeof value.userId === 'string' && value.userId) {
      return { token: value.token, userId: value.userId };
    }
  } catch {
    // 깨진 값은 없는 것으로 본다.
  }
  return null;
}
