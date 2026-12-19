/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_QSTORY_QA_ENABLED?: string;
  readonly VITE_QSTORY_API_URL?: string;
  readonly VITE_QSTORY_GUEST_REPORT_LOCK?: string;
  readonly VITE_QSTORY_ANALYTICS_URL?: string;
  readonly VITE_QSTORY_VOICE_RESEARCH_URL?: string;
  /** 초대·결제 복귀 링크에 쓰는 공개 웹 주소. 네이티브 셸 빌드(.env.native)에서만 설정하고 웹은 비워 둔다. */
  readonly VITE_QSTORY_WEB_ORIGIN?: string;
  /** 실시간 받아 적기 WebSocket 주소(wss://.../v1/stt/stream). 비우면 shared/config sttStreamUrl()이 정한다. */
  readonly VITE_QSTORY_STT_STREAM_URL?: string;
  /** 배포 표시 - 브라우저 에러 보고(client-errors.ts)에 붙는다. vite.config.ts가 Vercel 커밋으로 채운다. */
  readonly VITE_QSTORY_RELEASE?: string;
  readonly VITE_QSTORY_BUILD_TIME?: string;
  /** 공개 식별자 - 비밀값이 아니다(Google Identity Services 초기화에 그대로 노출된다). */
  readonly VITE_GOOGLE_OAUTH_CLIENT_ID?: string;
  /** 카카오 JS 키 - 이것도 공개 식별자다(REST API 키와 달리 클라이언트에 노출되도록 만들어졌다). */
  readonly VITE_KAKAO_JS_KEY?: string;
  /** 토스페이먼츠 위젯 클라이언트 키 - 공개값(비밀 키는 백엔드에만 있다). */
  readonly VITE_TOSS_CLIENT_KEY?: string;
  readonly VITE_GA_MEASUREMENT_ID?: string;
  /** 웹 푸시용 Firebase 웹 앱 설정 JSON(apiKey, projectId, messagingSenderId, appId, vapidKey). 모두 공개값이다. */
  readonly VITE_FIREBASE_WEB_CONFIG?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
