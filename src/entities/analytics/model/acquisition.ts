import { apiBaseUrl } from '@/shared/config';

import { getBetaSessionId } from './beta-events';

/**
 * 가입한 계정의 첫 유입 경로(노션 Q-120). 홍보 링크(맘카페, 오픈채팅, 당근, 지인, 인스타)별로
 * 가입과 완독, 결제가 이어지는지 보려고 둔다.
 *
 * - 앱을 열 때 주소에 utm_source가 있으면 그 값을 처음 한 번만 기기에 적어 둔다. 나중에 utm 없이 다시 와도 지우지 않는다.
 * - 가입 직후 그 값과 통계 세션 id를 서버(POST /v1/me/acquisition)에 한 번 보낸다. 서버도 계정당 첫 기록만 남긴다.
 * - utm이 없으면 서버가 통계 세션의 utm(랜딩에서 들어온 값)으로 채운다.
 */
const FIRST_TOUCH_KEY = 'qstory.acquisition.first-touch.v1';
const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'] as const;

export type FirstTouch = {
  utmSource: string;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmContent: string | null;
  firstSeenAt: string;
};

function clip(value: string | null): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed.slice(0, 120) : null;
}

/** 주소에서 첫 유입 값을 읽는다. utm_source가 없으면 null. */
export function firstTouchFromHref(href: string, now: Date = new Date()): FirstTouch | null {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  const [source, medium, campaign, content] = UTM_KEYS.map((key) => clip(url.searchParams.get(key)));
  if (!source) return null;
  return { utmSource: source, utmMedium: medium, utmCampaign: campaign, utmContent: content, firstSeenAt: now.toISOString() };
}

export function readFirstTouch(): FirstTouch | null {
  try {
    const raw = globalThis.localStorage?.getItem(FIRST_TOUCH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FirstTouch>;
    return typeof parsed.utmSource === 'string' && typeof parsed.firstSeenAt === 'string' ? (parsed as FirstTouch) : null;
  } catch {
    return null;
  }
}

/** 앱을 열 때 부른다. 이미 적어 둔 값이 있으면 그대로 둔다. */
export function rememberFirstTouch(href: string) {
  if (readFirstTouch()) return;
  const touch = firstTouchFromHref(href);
  if (!touch) return;
  try {
    globalThis.localStorage?.setItem(FIRST_TOUCH_KEY, JSON.stringify(touch));
  } catch {
    // 저장소가 없으면 가입 때 서버가 통계 세션의 utm으로 채운다.
  }
}

export function acquisitionBody(touch: FirstTouch | null, betaSessionId: string | null) {
  return {
    betaSessionId,
    utmSource: touch?.utmSource ?? null,
    utmMedium: touch?.utmMedium ?? null,
    utmCampaign: touch?.utmCampaign ?? null,
    utmContent: touch?.utmContent ?? null,
    firstSeenAt: touch?.firstSeenAt ?? null,
  };
}

/** 가입 직후 한 번. 실패해도 가입 흐름은 막지 않는다. */
export async function reportSignupAcquisition(token: string) {
  try {
    await fetch(`${apiBaseUrl}/v1/me/acquisition`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(acquisitionBody(readFirstTouch(), getBetaSessionId())),
      keepalive: true,
    });
  } catch {
    // 통계용 기록이라 다시 시도하지 않는다.
  }
}
