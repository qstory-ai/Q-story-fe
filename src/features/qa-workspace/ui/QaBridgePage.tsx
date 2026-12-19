import { useEffect } from 'react';
import { useAuth } from '@/entities/auth';
import { envFlag, isDevBuild } from '@/shared/config';
import { parseQaBridgeRequest, qaBridgeOriginAllowed, qaHostAllowed, qaServerForHost, type QaBridgeCheck, type QaBridgeEvent } from '@/shared/qa';
import { QaApiError, qaRequest } from '../model/toolkit-api';
import { qaRelease } from './QaBuildInfo';

/**
 * 다른 QA 주소가 숨은 iframe으로 띄우는 다리(/qa/bridge). 화면은 없다.
 * 이 주소에 저장된 로그인과 이 주소의 API로 확인 상태를 읽고 바꿔서 결과만 돌려준다. 토큰은 보내지 않는다.
 * 허용한 출처(qaBridgeOriginAllowed)에서 온 부모 창 메시지에만, 그 출처를 targetOrigin으로 정해 답한다.
 */
export function QaBridgePage() {
  const { state, verified } = useAuth();
  const pending = state.status === 'loading' || (state.status === 'authenticated' && !verified);
  const token = state.status === 'authenticated' ? state.token : '';
  const user = state.status === 'authenticated' ? state.user.displayName : '';

  useEffect(() => {
    if (pending || window.parent === window) return;
    const enabled = (isDevBuild() || envFlag('VITE_QSTORY_QA_ENABLED')) && qaHostAllowed(window.location.hostname);
    const server = qaServerForHost(window.location.hostname);
    const listener = (event: MessageEvent) => {
      if (event.source !== window.parent || !qaBridgeOriginAllowed(event.origin, isDevBuild())) return;
      const request = parseQaBridgeRequest(event.data);
      if (!request) return;
      const reply = (message: QaBridgeEvent) => window.parent.postMessage(message, event.origin);
      if (!enabled) { reply({ type: 'qa-bridge:unavailable' }); return; }
      const id = request.type === 'qa-bridge:hello' ? undefined : request.id;
      if (!token) { reply(id ? { type: 'qa-bridge:auth-required', id } : { type: 'qa-bridge:auth-required' }); return; }
      if (request.type === 'qa-bridge:hello') { reply({ type: 'qa-bridge:ready', server, user }); return; }
      const call = request.type === 'qa-bridge:list'
        ? qaRequest<QaBridgeCheck[]>(token, `checks?storyId=${encodeURIComponent(request.storyId)}`).then(checks => ({ checks }))
        // 배포 정보는 부모가 보낸 값이 아니라 이 주소의 빌드 값을 남긴다.
        : qaRequest(token, 'checks', { screen: request.screen, status: request.status, expectedVersion: request.expectedVersion, release: qaRelease() }).then(() => ({}));
      call.then(result => reply({ type: 'qa-bridge:result', id: request.id, ok: true, ...result }))
        .catch((failure: unknown) => {
          const status = failure instanceof QaApiError ? failure.status : undefined;
          if (status === 401) { reply({ type: 'qa-bridge:auth-required', id: request.id }); return; }
          reply({ type: 'qa-bridge:result', id: request.id, ok: false, error: failure instanceof Error ? failure.message : '요청을 처리하지 못했어요.', ...(status === undefined ? {} : { status }) });
        });
    };
    window.addEventListener('message', listener);
    return () => window.removeEventListener('message', listener);
  }, [pending, token, user]);

  return null;
}
