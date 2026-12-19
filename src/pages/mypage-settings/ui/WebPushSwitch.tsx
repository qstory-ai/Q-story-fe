import { useState } from 'react';

import { StatusBanner, SwitchField } from '@/shared/ui';
import { messageForError } from '@/shared/api';
import { currentWebPushState, disableWebPush, enableWebPush, type WebPushState } from '@/features/push-notifications';

const DESCRIPTIONS: Record<Exclude<WebPushState, 'unavailable'>, string> = {
  off: '이 브라우저로 수업 소식과 큐스토리 안내를 휴대폰 알림처럼 받아요.',
  on: '이 브라우저로 알림을 받고 있어요. 다른 기기는 그 기기에서 따로 켜 주세요.',
  'needs-install': '아이폰·아이패드는 Safari 공유 버튼에서 "홈 화면에 추가"를 한 뒤, 홈 화면의 큐스토리에서 켤 수 있어요.',
  denied: '브라우저에서 알림을 막아 두었어요. 브라우저 설정에서 이 사이트 알림을 허용한 뒤 다시 켜 주세요.',
};

/**
 * 마이페이지 설정 "이 기기에서 알림 받기"(웹·홈 화면 PWA 전용). 네이티브 앱은 로그인할 때 알아서 등록하므로 숨긴다.
 * 켜면 브라우저 알림 권한을 묻고 FCM 웹 토큰을 계정에 올린다(features/push-notifications/model/web-push.ts).
 * 브라우저가 웹 푸시를 못 하거나 Firebase 웹 설정이 없는 배포본이면 숨긴다.
 */
export function WebPushSwitch({ token, userId }: { token: string; userId: string }) {
  const [state, setState] = useState<WebPushState>(() => currentWebPushState(userId));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (state === 'unavailable') return null;

  async function change(next: boolean) {
    setBusy(true);
    setError(null);
    try {
      if (next) {
        const result = await enableWebPush(token, userId);
        setState(result);
        if (result === 'unavailable') setError('이 브라우저에서는 알림을 켤 수 없어요.');
      } else {
        await disableWebPush(token);
        setState(currentWebPushState(userId));
      }
    } catch (cause: unknown) {
      // 서버 응답 오류만 서버 문구를 쓴다. 브라우저·Firebase 오류는 영어 원문이라 한국어 안내로 바꾸고 콘솔에만 남긴다.
      const fromServer = typeof (cause as { status?: unknown } | null)?.status === 'number';
      if (!fromServer) console.warn('[web-push] 켜기 실패', cause);
      setError(fromServer
        ? messageForError(cause, '알림을 켜지 못했어요. 잠시 뒤 다시 해 주세요.')
        : '이 브라우저에서 알림을 켜지 못했어요. 잠시 뒤 다시 해 보거나 다른 브라우저로 켜 주세요.');
      setState(currentWebPushState(userId));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <SwitchField
        label="이 기기에서 알림 받기"
        description={DESCRIPTIONS[state]}
        checked={state === 'on'}
        onChange={(next) => void change(next)}
        disabled={busy || state === 'needs-install' || state === 'denied'}
      />
      {error ? <StatusBanner variant="warning" label={error} /> : null}
    </>
  );
}
