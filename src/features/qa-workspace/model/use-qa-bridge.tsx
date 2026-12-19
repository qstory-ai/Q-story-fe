import { useCallback, useEffect, useRef, useState } from 'react';
import { QA_BRIDGE_PATH, QA_SERVERS, parseQaBridgeEvent, type QaBridgeCheck, type QaBridgeRequest, type QaCheckStatus, type QaScreen, type QaServer } from '@/shared/qa';

/** connecting: 답을 기다리는 중. auth-required: 그 주소에 로그인이 없다. unavailable: 다리가 아직 배포되지 않았거나 막혔다. */
export type QaBridgeStatus = 'connecting' | 'ready' | 'auth-required' | 'unavailable';

class QaBridgeError extends Error {
  status?: number;
  constructor(message: string, status?: number) { super(message); this.status = status; }
}

/** 답이 이 시간 안에 없으면 다리가 없는 것으로 본다. 운영에 아직 배포되지 않았거나 프레임이 막힌 경우다. */
const HELLO_TIMEOUT = 12_000;
const REQUEST_TIMEOUT = 20_000;
type Pending = { resolve: (checks: QaBridgeCheck[] | undefined) => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout> };
type Distribute<T> = T extends unknown ? Omit<T, 'id'> : never;

/**
 * 다른 QA 주소(server)의 /qa/bridge를 숨은 iframe으로 띄우고 확인 상태를 주고받는다.
 * 돌려주는 frame을 화면 어딘가에 그려야 연결된다. 메시지는 그 서버 출처로만 보내고, 그 출처에서 온 답만 받는다.
 */
export function useQaBridge(server: QaServer) {
  const origin = QA_SERVERS[server].origin;
  const frame = useRef<HTMLIFrameElement>(null);
  const pending = useRef(new Map<string, Pending>());
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ attempt: number; status: QaBridgeStatus; user: string } | null>(null);
  const status: QaBridgeStatus = result?.attempt === attempt ? result.status : 'connecting';

  useEffect(() => {
    const requests = pending.current;
    let answered = false;
    const settle = (next: QaBridgeStatus, user = '') => { answered = true; setResult({ attempt, status: next, user }); };
    const listener = (event: MessageEvent) => {
      if (event.origin !== origin || !frame.current || event.source !== frame.current.contentWindow) return;
      const message = parseQaBridgeEvent(event.data);
      if (!message) return;
      if (message.type === 'qa-bridge:ready') { settle('ready', message.user); return; }
      if (message.type === 'qa-bridge:unavailable') { settle('unavailable'); return; }
      const request = 'id' in message && message.id ? requests.get(message.id) : undefined;
      if (message.id) requests.delete(message.id);
      if (request) clearTimeout(request.timer);
      if (message.type === 'qa-bridge:auth-required') {
        settle('auth-required');
        request?.reject(new QaBridgeError(`${QA_SERVERS[server].label} 로그인이 필요해요.`, 401));
        return;
      }
      if (message.ok) request?.resolve(message.checks);
      else {
        if (message.status === 401) settle('auth-required');
        request?.reject(new QaBridgeError(message.error, message.status));
      }
    };
    window.addEventListener('message', listener);
    // 다리 화면은 늦게 뜰 수 있어서 답이 올 때까지 인사를 되풀이한다.
    const hello = () => { if (!answered) frame.current?.contentWindow?.postMessage({ type: 'qa-bridge:hello' } satisfies QaBridgeRequest, origin); };
    const ping = setInterval(hello, 1000);
    const giveUp = setTimeout(() => { if (!answered) settle('unavailable'); clearInterval(ping); }, HELLO_TIMEOUT);
    return () => {
      window.removeEventListener('message', listener);
      clearInterval(ping); clearTimeout(giveUp);
      for (const request of requests.values()) { clearTimeout(request.timer); request.reject(new QaBridgeError('연결이 끊겼어요.')); }
      requests.clear();
    };
  }, [attempt, origin, server]);

  // 다른 탭에서 로그인하고 돌아오면 다시 연결한다.
  useEffect(() => {
    if (status !== 'auth-required' && status !== 'unavailable') return;
    const retry = () => { if (document.visibilityState === 'visible') setAttempt(value => value + 1); };
    window.addEventListener('focus', retry);
    return () => window.removeEventListener('focus', retry);
  }, [status]);

  const send = useCallback((message: Distribute<Exclude<QaBridgeRequest, { type: 'qa-bridge:hello' }>>) => new Promise<QaBridgeCheck[] | undefined>((resolve, reject) => {
    const target = frame.current?.contentWindow;
    if (!target) { reject(new QaBridgeError('연결되지 않았어요.')); return; }
    const id = crypto.randomUUID();
    const timer = setTimeout(() => { pending.current.delete(id); reject(new QaBridgeError('응답이 없어요. 다시 시도해 주세요.')); }, REQUEST_TIMEOUT);
    pending.current.set(id, { resolve, reject, timer });
    target.postMessage({ ...message, id }, origin);
  }), [origin]);

  const listChecks = useCallback((storyId: string) => send({ type: 'qa-bridge:list', storyId }).then(checks => checks ?? []), [send]);
  const setCheck = useCallback((body: { screen: QaScreen; status: QaCheckStatus; expectedVersion: number }) =>
    send({ type: 'qa-bridge:set', screen: body.screen, status: body.status, expectedVersion: body.expectedVersion }).then(() => undefined), [send]);
  const retry = useCallback(() => setAttempt(value => value + 1), []);

  const element = <iframe key={attempt} ref={frame} src={origin + QA_BRIDGE_PATH} title={`${QA_SERVERS[server].label} 연결`} className="qa-bridge-frame" aria-hidden="true" tabIndex={-1} />;
  return { server, status, user: result?.attempt === attempt ? result.user : '', frame: element, listChecks, setCheck, retry };
}

export type QaBridge = ReturnType<typeof useQaBridge>;

/** 다리로 받은 한 책의 확인 상태. 이 주소 목록(useQaResource)처럼 30초마다, 창으로 돌아올 때 새로 읽는다. */
export function useQaBridgeChecks(bridge: QaBridge, storyId: string | null) {
  const { status, listChecks } = bridge;
  const key = `${status}:${storyId}`;
  const [result, setResult] = useState<{ key: string; data?: QaBridgeCheck[]; error?: string }>({ key: '' });
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision(value => value + 1), []);
  useEffect(() => {
    if (status !== 'ready' || !storyId) return;
    let active = true;
    listChecks(storyId).then(data => { if (active) setResult({ key, data }); })
      .catch((failure: unknown) => { if (active) setResult({ key, error: failure instanceof Error ? failure.message : '불러오지 못했어요.' }); });
    return () => { active = false; };
  }, [status, storyId, key, listChecks, revision]);
  useEffect(() => {
    if (status !== 'ready') return;
    const focus = () => { if (document.visibilityState === 'visible') refresh(); };
    const timer = setInterval(focus, 30_000);
    window.addEventListener('focus', focus);
    return () => { clearInterval(timer); window.removeEventListener('focus', focus); };
  }, [status, refresh]);
  return { data: result.key === key ? result.data : undefined, error: result.key === key ? result.error : undefined, refresh };
}
