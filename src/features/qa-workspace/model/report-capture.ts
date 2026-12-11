import { QA_SERVERS, qaServerForHost } from '@/shared/qa';

/** 노션 QA 카드 DB의 환경 칸 선택지. 여기에 없는 기기는 본문에만 적는다. */
export type QaDevice = 'Mac/Chrome' | '아이패드' | '갤럭시탭' | '아이폰' | '갤럭시폰';

export type QaEnvironmentInput = {
  userAgent: string;
  maxTouchPoints: number;
  viewport: { width: number; height: number };
  screen: { width: number; height: number };
  pixelRatio: number;
  hostname: string;
  host: string;
  language: string;
  native: boolean;
};

/** 아이패드 Safari는 데스크톱 모드에서 Mac이라고 말한다. 터치가 되면 아이패드로 본다. */
export function qaDevice(userAgent: string, maxTouchPoints: number): QaDevice | null {
  if (/iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)) return '아이패드';
  if (/iPhone|iPod/.test(userAgent)) return '아이폰';
  if (/Android/.test(userAgent)) return /Mobile/.test(userAgent) ? '갤럭시폰' : '갤럭시탭';
  if (/Macintosh/.test(userAgent) && /Chrome\//.test(userAgent) && !/Edg\//.test(userAgent)) return 'Mac/Chrome';
  return null;
}

export function qaBrowser(userAgent: string) {
  const pick = (name: string, pattern: RegExp) => { const match = userAgent.match(pattern); return match ? `${name} ${match[1]}` : null; };
  return pick('삼성 인터넷', /SamsungBrowser\/([\d.]+)/) ?? pick('Edge', /Edg\/([\d.]+)/) ?? pick('Chrome', /(?:Chrome|CriOS)\/([\d.]+)/)
    ?? pick('Firefox', /(?:Firefox|FxiOS)\/([\d.]+)/) ?? pick('Safari', /Version\/([\d.]+).*Safari/) ?? '알 수 없음';
}

export function qaOs(userAgent: string, maxTouchPoints: number) {
  const ios = userAgent.match(/OS (\d+[_.]\d+(?:[_.]\d+)?) like Mac OS X/);
  if (ios) return `iOS ${ios[1].replace(/_/g, '.')}`;
  const android = userAgent.match(/Android ([\d.]+)/);
  if (android) return `Android ${android[1]}`;
  if (/Macintosh/.test(userAgent)) return maxTouchPoints > 1 ? 'iPadOS (데스크톱 모드)' : 'macOS';
  if (/Windows/.test(userAgent)) return 'Windows';
  return '알 수 없음';
}

/** 제보와 함께 저장하는 접속 환경. 키 이름은 BE와 노션 본문 라벨(QaNotionSync.ENVIRONMENT_LABELS)과 같다. */
export function qaEnvironment(input: QaEnvironmentInput): Record<string, string> {
  const device = qaDevice(input.userAgent, input.maxTouchPoints);
  const environment: Record<string, string> = {
    server: QA_SERVERS[qaServerForHost(input.hostname)].label,
    host: input.host,
    viewport: `${input.viewport.width}x${input.viewport.height}`,
    screen: `${input.screen.width}x${input.screen.height}`,
    pixelRatio: String(Math.round(input.pixelRatio * 100) / 100),
    orientation: input.viewport.width >= input.viewport.height ? '가로' : '세로',
    browser: qaBrowser(input.userAgent),
    os: qaOs(input.userAgent, input.maxTouchPoints),
    userAgent: input.userAgent.slice(0, 500),
    language: input.language,
    app: input.native ? '앱(Capacitor)' : '웹 브라우저',
  };
  if (device) environment.device = device;
  return environment;
}

export function currentQaEnvironment() {
  const capacitor = (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return qaEnvironment({
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
    viewport: { width: window.innerWidth, height: window.innerHeight },
    screen: { width: window.screen.width, height: window.screen.height },
    pixelRatio: window.devicePixelRatio || 1,
    hostname: location.hostname,
    host: location.host,
    language: navigator.language,
    native: capacitor?.isNativePlatform?.() === true,
  });
}

/** BE 상한은 2MB다. data URL(base64)로 늘어나는 것까지 생각해 그림 자체는 1.4MB 안으로 맞춘다. */
export const MAX_SHOT_DATA_URL = Math.ceil((1.4 * 1024 * 1024) / 3) * 4;
const MAX_SHOT_WIDTH = 1600;

/**
 * 지금 QA 화면을 JPEG data URL로 찍는다. 앱 화면 QA는 같은 출처 iframe 안 문서를, 책 활동 QA는 .qa-stage를 찍는다.
 * 브라우저 스크린샷이 아니라 DOM을 다시 그린 그림이다. 다른 출처 그림이나 영상은 빠질 수 있다. 실패하면 null.
 */
export async function captureQaScreen(): Promise<string | null> {
  const stage = document.querySelector<HTMLElement>('.qa-stage');
  if (!stage) return null;
  let target: HTMLElement = stage;
  let width = stage.clientWidth;
  let height = stage.clientHeight;
  let shift: { x: number; y: number } | null = null;
  const frame = stage.querySelector<HTMLIFrameElement>('iframe');
  if (frame) {
    try {
      const view = frame.contentWindow;
      const root = frame.contentDocument?.documentElement;
      if (!view || !root) return null;
      target = root;
      width = view.innerWidth;
      height = view.innerHeight;
      shift = { x: view.scrollX, y: view.scrollY };
    } catch {
      return null;
    }
  }
  if (!width || !height) return null;
  try {
    const { domToJpeg } = await import('modern-screenshot');
    const scale = Math.min(1, MAX_SHOT_WIDTH / width);
    for (const quality of [0.8, 0.6, 0.45]) {
      const url = await domToJpeg(target, {
        width, height, scale, quality, backgroundColor: '#ffffff', timeout: 8000,
        style: shift && (shift.x || shift.y) ? { transform: `translate(${-shift.x}px, ${-shift.y}px)` } : undefined,
      });
      if (url.length <= MAX_SHOT_DATA_URL) return url;
    }
    return null;
  } catch {
    return null;
  }
}

/** 직접 올린 그림을 1600px 안의 JPEG로 줄인다. 크기를 못 맞추면 오류. */
export async function shrinkQaImage(file: Blob): Promise<string> {
  if (!/^image\/(png|jpeg|webp|gif|heic|heif)$/.test(file.type)) throw new Error('그림 파일만 올릴 수 있어요.');
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, MAX_SHOT_WIDTH / bitmap.width);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('그림을 읽지 못했어요.');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.85, 0.7, 0.5]) {
      const url = canvas.toDataURL('image/jpeg', quality);
      if (url.length <= MAX_SHOT_DATA_URL) return url;
    }
    throw new Error('그림이 너무 커요. 화면 일부만 잘라서 올려 주세요.');
  } finally {
    bitmap.close();
  }
}
