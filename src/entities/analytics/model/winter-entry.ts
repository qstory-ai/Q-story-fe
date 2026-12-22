import { trackBetaEvent, type BetaMetadataInput } from './beta-events';

/**
 * 겨울방학 사전신청 페이지에 어디로 들어왔는지(12/28 오픈). 가입 때 남기는 첫 유입(acquisition.ts)과는 따로 둔다.
 *
 * - 진입점마다 주소에 `from=`을 붙인다. 메일 버튼은 서버가 email을 붙이고, 앱 홈 배너는 home_banner,
 *   완독 리포트는 report, 랜딩 사전신청 버튼은 landing이다.
 * - from 없이 utm만 있으면 외부 홍보 링크(utm)로, 둘 다 없으면 direct로 센다.
 * - 메일에서 로그인 화면으로 들어온 뒤 사전신청 페이지로 넘어가면 주소의 from이 사라진다. 그래서 앱을 열 때
 *   마지막으로 본 경로를 기기에 7일 동안 적어 두고, 사전신청 페이지에서 꺼내 쓴다.
 */
export type WinterEntryFrom = 'email' | 'home_banner' | 'report' | 'landing';

export type WinterEntry = {
  from: WinterEntryFrom | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmContent: string | null;
  seenAt: string;
};

export const WINTER_EVENT_CODE = 'winter-2027-1';
const WINTER_ENTRY_KEY = 'qstory.winter-prereg.entry.v1';
const WINTER_ENTRY_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const ENTRY_FROMS: ReadonlySet<string> = new Set<WinterEntryFrom>(['email', 'home_banner', 'report', 'landing']);

function clip(value: string | null): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed.slice(0, 80) : null;
}

/** 주소에서 사전신청 경로를 읽는다. 아는 from 값이나 utm_source가 없으면 null. */
export function winterEntryFromHref(href: string | null | undefined, now: Date = new Date()): WinterEntry | null {
  if (!href) return null;
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  const rawFrom = url.searchParams.get('from');
  const from = rawFrom && ENTRY_FROMS.has(rawFrom) ? (rawFrom as WinterEntryFrom) : null;
  const [utmSource, utmMedium, utmCampaign, utmContent] = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'].map((key) =>
    clip(url.searchParams.get(key)),
  );
  if (!from && !utmSource) return null;
  return { from, utmSource, utmMedium, utmCampaign, utmContent, seenAt: now.toISOString() };
}

export function readWinterEntry(now: Date = new Date()): WinterEntry | null {
  try {
    const raw = globalThis.localStorage?.getItem(WINTER_ENTRY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<WinterEntry>;
    if (typeof parsed.seenAt !== 'string') return null;
    const age = now.getTime() - Date.parse(parsed.seenAt);
    if (!(age >= 0 && age <= WINTER_ENTRY_TTL_MS)) return null;
    return parsed as WinterEntry;
  } catch {
    return null;
  }
}

/** 앱을 열 때 부른다. 첫 유입과 달리 가장 최근 경로로 덮는다(신청 순간에 가까운 경로를 남기려고). */
export function rememberWinterEntry(href: string, now: Date = new Date()) {
  const entry = winterEntryFromHref(href, now);
  if (!entry) return;
  try {
    globalThis.localStorage?.setItem(WINTER_ENTRY_KEY, JSON.stringify(entry));
  } catch {
    // 저장소가 없으면 사전신청 페이지 주소의 값만 쓴다.
  }
}

/** 지금 화면 주소의 경로를 먼저 보고, 없으면 기기에 적어 둔 최근 경로를 쓴다. */
export function currentWinterEntry(href?: string | null, now: Date = new Date()): WinterEntry | null {
  const fromHref = href === undefined && typeof window !== 'undefined' ? window.location.href : href;
  return winterEntryFromHref(fromHref, now) ?? readWinterEntry(now);
}

/** 통계와 신청 행에 같이 남기는 경로 이름. from이 없으면 utm, 둘 다 없으면 direct. */
export function winterEntryFromValue(entry: WinterEntry | null): WinterEntryFrom | 'utm' | 'direct' {
  if (entry?.from) return entry.from;
  return entry?.utmSource ? 'utm' : 'direct';
}

export function winterEntryMetadata(entry: WinterEntry | null): BetaMetadataInput {
  return {
    entry_from: winterEntryFromValue(entry),
    utm_source: entry?.utmSource,
    utm_medium: entry?.utmMedium,
    utm_campaign: entry?.utmCampaign,
    utm_content: entry?.utmContent,
  };
}

/** 사전신청 페이지가 열렸을 때 한 번 부른다. page는 상세·가격·신청 같은 화면 이름. */
export function trackWinterPreregView(page?: string, entry: WinterEntry | null = currentWinterEntry()) {
  return trackBetaEvent('winter_prereg_view', { event_code: WINTER_EVENT_CODE, page, ...winterEntryMetadata(entry) });
}

/** 신청이 저장된 뒤 부른다. 신청 API 본문에는 winterPreregEntryBody 값을 같이 보낸다. */
export function trackWinterPreregSubmitted(entry: WinterEntry | null = currentWinterEntry()) {
  return trackBetaEvent('winter_prereg_submitted', { event_code: WINTER_EVENT_CODE, ...winterEntryMetadata(entry) });
}

/** 사전신청 저장 API 본문에 붙일 경로 칸. 신청 행에 신청 순간의 경로가 남게 한다. */
export function winterPreregEntryBody(entry: WinterEntry | null = currentWinterEntry()) {
  return {
    entryFrom: winterEntryFromValue(entry),
    utmSource: entry?.utmSource ?? null,
    utmMedium: entry?.utmMedium ?? null,
    utmCampaign: entry?.utmCampaign ?? null,
    utmContent: entry?.utmContent ?? null,
  };
}

/** 사전신청으로 보내는 바깥 주소에 from을 붙인다. 이미 from이 있거나 주소가 아니면 그대로 둔다. */
export function winterProgramHref(href: string, from: WinterEntryFrom): string {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return href;
  }
  if (url.searchParams.has('from')) return href;
  url.searchParams.set('from', from);
  return url.toString();
}
