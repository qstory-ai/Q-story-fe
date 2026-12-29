import type { MailEvent, MailEventInput, MailEventPeriod, MailEventPrice, MailEventScheduleItem, WelcomeEdition } from '@/entities/admin-mail';
import { photoMarkProblem } from './mail-photo';

/**
 * 메일 이벤트 편집 화면 모델. 시각은 화면에서 늘 서울 시각으로 쓰고 읽는다(브라우저 시간대와 상관없음).
 * 검사 규칙은 서버 MailEvent.validate()와 같다. 서버가 최종으로 다시 검사한다.
 */
export const EVENT_MAX_PHASES = 10;
export const EVENT_MAX_SCHEDULE = 7;
export const EVENT_MAX_LINE = 120;
export const EVENT_MAX_BODY = 2000;
/** 단계 티켓 안 가격표와 기간은 각각 4줄까지. 칸은 한 줄로, 가격표 칸은 20자, 기간 칸은 30자까지. */
export const EVENT_MAX_ROWS = 4;
export const EVENT_MAX_PRICE_CELL = 20;
export const EVENT_MAX_PERIOD_CELL = 30;
/** 기본 그림. 이 밖에 올린 사진 키(8자)도 쓸 수 있다. */
export const EVENT_ICONS = [{ value: 'snow', label: '겨울 사진 (시안)' }] as const;

const SEOUL_MS = 9 * 60 * 60 * 1000;
const URL_RE = /^https:\/\/[^\s<>"']+$/;

export type PhaseDraft = {
  name: string; startsAt: string; endsAt: string; notice: string; buttonLabel: string; buttonUrl: string;
  badge: string; prices: MailEventPrice[]; periods: MailEventPeriod[];
};
/** 편집 중인 이벤트. 시각 칸은 datetime-local 모양의 서울 시각 글자(YYYY-MM-DDTHH:mm)다. */
export type EventDraft = {
  code: string; name: string; enabled: boolean; startsAt: string; endsAt: string;
  eyebrow: string; title: string; intro: string; schedule: MailEventScheduleItem[]; outro: string; icon: string;
  phases: PhaseDraft[];
};

/** ISO 시각 → 서울 시각 datetime-local 글자. 없으면 빈 글자. */
export function toSeoulInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? '' : new Date(ms + SEOUL_MS).toISOString().slice(0, 16);
}

/** 서울 시각 datetime-local 글자 → ISO(UTC) 시각. 비었거나 모양이 틀리면 null. */
export function fromSeoulInput(local: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) return null;
  const ms = Date.parse(`${local}:00+09:00`);
  return Number.isNaN(ms) ? null : new Date(ms).toISOString();
}

/** 목록에 보여 줄 서울 시각. 예: 2026-12-28 00:00 */
export function formatSeoul(iso: string | null | undefined) {
  return toSeoulInput(iso).replace('T', ' ') || '—';
}

export const emptyPhase = (startsAt = ''): PhaseDraft => ({
  name: '', startsAt, endsAt: '', notice: '', buttonLabel: '', buttonUrl: '', badge: '', prices: [], periods: [],
});
export const emptyPrice = (): MailEventPrice => ({ name: '', discount: '', list: '', sale: '' });
export const emptyPeriod = (): MailEventPeriod => ({ label: '', value: '' });

export function emptyDraft(): EventDraft {
  return {
    code: '', name: '', enabled: false, startsAt: '', endsAt: '',
    eyebrow: '', title: '', intro: '', schedule: [], outro: '', icon: '', phases: [emptyPhase()],
  };
}

export function draftFromEvent(event: MailEvent): EventDraft {
  return {
    code: event.code, name: event.name, enabled: event.enabled, startsAt: toSeoulInput(event.startsAt), endsAt: toSeoulInput(event.endsAt),
    eyebrow: event.block.eyebrow, title: event.block.title, intro: event.block.intro,
    schedule: event.block.schedule.map(item => ({ ...item })), outro: event.block.outro, icon: event.block.icon,
    phases: event.phases.map(phase => ({
      name: phase.name, startsAt: toSeoulInput(phase.startsAt), endsAt: toSeoulInput(phase.endsAt),
      notice: phase.notice, buttonLabel: phase.buttonLabel, buttonUrl: phase.buttonUrl,
      // 예전 이벤트는 셋이 없이 올 수 있다. 없으면 빈 값으로 본다.
      badge: phase.badge ?? '', prices: (phase.prices ?? []).map(row => ({ ...row })), periods: (phase.periods ?? []).map(row => ({ ...row })),
    })),
  };
}

/** 다음 기수처럼 내용을 이어 쓸 때. 코드는 새로 정해야 하고 꺼진 채로 시작한다. */
export function copyDraft(event: MailEvent): EventDraft {
  return { ...draftFromEvent(event), code: '', name: `${event.name} 복사`, enabled: false };
}

export function draftToInput(draft: EventDraft): MailEventInput {
  return {
    code: draft.code.trim(), name: draft.name.trim(), enabled: draft.enabled,
    startsAt: fromSeoulInput(draft.startsAt) ?? '', endsAt: fromSeoulInput(draft.endsAt) ?? '',
    block: {
      eyebrow: draft.eyebrow, title: draft.title, intro: draft.intro, outro: draft.outro, icon: draft.icon,
      schedule: draft.schedule.map(item => ({ label: item.label.trim(), text: item.text })),
    },
    phases: draft.phases.map(phase => ({
      name: phase.name, startsAt: fromSeoulInput(phase.startsAt) ?? '', endsAt: fromSeoulInput(phase.endsAt),
      notice: phase.notice, buttonLabel: phase.buttonLabel, buttonUrl: phase.buttonUrl.trim(), badge: phase.badge,
      prices: phase.prices.map(row => ({ name: row.name.trim(), discount: row.discount.trim(), list: row.list.trim(), sale: row.sale.trim() })),
      periods: phase.periods.map(row => ({ label: row.label.trim(), value: row.value.trim() })),
    })),
  };
}

/** 저장 전에 화면에서 먼저 막을 문제. 서버 문구와 비슷하게 쓴다. */
export function eventDraftProblems(draft: EventDraft): string[] {
  const out: string[] = [];
  const line = (label: string, value: string, required: boolean) => {
    if (required && !value.trim()) out.push(`${label}을(를) 채워 주세요.`);
    else if (value.length > EVENT_MAX_LINE) out.push(`${label}은(는) ${EVENT_MAX_LINE}자까지 쓸 수 있어요.`);
  };
  const body = (label: string, value: string) => {
    if (value.length > EVENT_MAX_BODY) out.push(`${label}은(는) ${EVENT_MAX_BODY}자까지 쓸 수 있어요.`);
    else if (photoMarkProblem(value)) out.push(`${label}: ${photoMarkProblem(value)}`);
  };
  if (!/^[a-z0-9][a-z0-9-]{1,59}$/.test(draft.code.trim())) out.push('이벤트 코드는 영문 소문자, 숫자, -로 2~60자 써 주세요. 예: winter-2027-1');
  line('이벤트 이름', draft.name, true);
  const start = fromSeoulInput(draft.startsAt);
  const end = fromSeoulInput(draft.endsAt);
  if (!start || !end) out.push('이벤트 시작과 끝 시각을 써 주세요.');
  else if (start >= end) out.push('이벤트 끝 시각은 시작 시각보다 뒤여야 해요.');
  line('머리 라벨', draft.eyebrow, false);
  if (!draft.title.trim()) out.push('블록 제목을 채워 주세요.');
  else if (draft.title.length > EVENT_MAX_LINE * 2) out.push(`블록 제목은 ${EVENT_MAX_LINE * 2}자까지 쓸 수 있어요.`);
  else if (photoMarkProblem(draft.title)) out.push(`블록 제목: ${photoMarkProblem(draft.title)}`);
  body('블록 본문', draft.intro);
  body('블록 맺음 본문', draft.outro);
  if (draft.schedule.length > EVENT_MAX_SCHEDULE) out.push(`목록은 ${EVENT_MAX_SCHEDULE}줄까지 쓸 수 있어요.`);
  draft.schedule.forEach((item, index) => {
    if (!item.label.trim() || !item.text.trim()) out.push(`목록 ${index + 1}번째 줄의 이름과 내용을 채워 주세요.`);
    else if (item.label.trim().length > 10) out.push(`목록 ${index + 1}번째 줄 이름은 10자까지 쓸 수 있어요.`);
  });
  if (!draft.phases.length) out.push('단계를 하나 이상 넣어 주세요.');
  if (draft.phases.length > EVENT_MAX_PHASES) out.push(`단계는 ${EVENT_MAX_PHASES}개까지 넣을 수 있어요.`);
  let prev: string | null = null;
  draft.phases.forEach((phase, index) => {
    const n = `${index + 1}단계`;
    line(`${n} 이름`, phase.name, true);
    const phaseStart = fromSeoulInput(phase.startsAt);
    const phaseEnd = phase.endsAt ? fromSeoulInput(phase.endsAt) : null;
    if (!phaseStart) out.push(`${n} 시작 시각을 써 주세요.`);
    else {
      if (start && end && (phaseStart < start || phaseStart >= end)) out.push(`${n} 시작 시각은 이벤트 기간 안이어야 해요.`);
      if (prev && prev >= phaseStart) out.push(`단계는 시작 시각 순서로 써 주세요(${n}).`);
      if (phase.endsAt && (!phaseEnd || phaseEnd <= phaseStart)) out.push(`${n} 끝 시각은 시작 시각보다 뒤여야 해요.`);
      prev = phaseStart;
    }
    body(`${n} 안내 문구`, phase.notice);
    if (!phase.buttonLabel.trim() !== !phase.buttonUrl.trim()) out.push(`${n} 버튼은 글자와 링크를 둘 다 쓰거나 둘 다 비워 주세요.`);
    else if (phase.buttonUrl.trim()) {
      line(`${n} 버튼 글자`, phase.buttonLabel, true);
      if (!URL_RE.test(phase.buttonUrl.trim())) out.push(`${n} 버튼 링크는 https://로 시작하는 주소로 써 주세요.`);
    }
    line(`${n} 강조 문구`, phase.badge, false);
    if (/[\r\n]/.test(phase.badge)) out.push(`${n} 강조 문구는 한 줄로 써 주세요.`);
    const cellBad = (value: string, max: number) => value.trim().length > max || /[\r\n]/.test(value);
    if (phase.prices.length > EVENT_MAX_ROWS) out.push(`${n} 가격표는 ${EVENT_MAX_ROWS}줄까지 쓸 수 있어요.`);
    if (phase.prices.some(row => !row.name.trim() || !row.sale.trim())) out.push(`${n} 가격표 줄마다 상품 이름과 판매가를 채워 주세요.`);
    else if (phase.prices.some(row => [row.name, row.discount, row.list, row.sale].some(value => cellBad(value, EVENT_MAX_PRICE_CELL)))) {
      out.push(`${n} 가격표 칸은 한 줄 ${EVENT_MAX_PRICE_CELL}자까지 쓸 수 있어요.`);
    }
    if (phase.periods.length > EVENT_MAX_ROWS) out.push(`${n} 기간은 ${EVENT_MAX_ROWS}줄까지 쓸 수 있어요.`);
    if (phase.periods.some(row => !row.label.trim() || !row.value.trim())) out.push(`${n} 기간 줄마다 이름과 날짜를 채워 주세요.`);
    else if (phase.periods.some(row => [row.label, row.value].some(value => cellBad(value, EVENT_MAX_PERIOD_CELL)))) {
      out.push(`${n} 기간 칸은 한 줄 ${EVENT_MAX_PERIOD_CELL}자까지 쓸 수 있어요.`);
    }
  });
  return out;
}

/** 서버 MailEvent.phaseAt과 같다. 단계 끝은 자기 끝, 다음 단계 시작, 이벤트 끝 중 가장 이른 때. 없으면 -1. */
export function phaseIndexAt(event: MailEvent, now: number): number {
  const start = Date.parse(event.startsAt);
  const end = Date.parse(event.endsAt);
  if (now < start || now >= end) return -1;
  for (let i = 0; i < event.phases.length; i++) {
    const phase = event.phases[i];
    const ends = [end, i + 1 < event.phases.length ? Date.parse(event.phases[i + 1].startsAt) : end];
    if (phase.endsAt) ends.push(Date.parse(phase.endsAt));
    if (Date.parse(phase.startsAt) <= now && now < Math.min(...ends)) return i;
  }
  return -1;
}

/** 목록에 보여 줄 상태. 켜져 있어도 기간이나 단계 밖이면 메일에 붙지 않는다. */
export function eventStatus(event: MailEvent, now: number): string {
  if (!event.enabled) return '꺼짐';
  if (now < Date.parse(event.startsAt)) return '시작 전';
  if (now >= Date.parse(event.endsAt)) return '끝남';
  const index = phaseIndexAt(event, now);
  return index < 0 ? '단계 사이(안 붙음)' : `진행 중 · ${index + 1}단계 ${event.phases[index].name}`;
}

/** 미리보기·시험 메일 판 고르기 칸. 값은 'basic' 또는 '이벤트id:단계번호'. */
export function editionOptions(events: MailEvent[]): { value: string; label: string }[] {
  return [
    { value: 'basic', label: '기본판 (광고 없음, 동의 안 한 보호자)' },
    ...events.flatMap(event => event.phases.map((phase, index) => ({
      value: `${event.id}:${index}`,
      label: `${event.name} · ${index + 1}단계 ${phase.name}${event.enabled ? '' : ' (꺼짐)'}`,
    }))),
  ];
}

export function editionValue(edition: WelcomeEdition) {
  return edition.kind === 'EVENT' ? `${edition.eventId}:${edition.phase}` : 'basic';
}

export function parseEdition(value: string): WelcomeEdition {
  const at = value.lastIndexOf(':');
  if (value === 'basic' || at < 0) return { kind: 'BASIC' };
  return { kind: 'EVENT', eventId: value.slice(0, at), phase: Number(value.slice(at + 1)) };
}

/** 서버 MailEvent.active와 같다. 켜져 있고 지금 단계가 있는 이벤트 중 시작이 가장 늦은 것(같으면 나중에 만든 것). */
export function activeEvent(events: MailEvent[], now: number): { event: MailEvent; phase: number } | null {
  let best: { event: MailEvent; phase: number } | null = null;
  for (const event of events) {
    const phase = event.enabled ? phaseIndexAt(event, now) : -1;
    if (phase < 0) continue;
    const later = !best || Date.parse(event.startsAt) > Date.parse(best.event.startsAt)
      || (Date.parse(event.startsAt) === Date.parse(best.event.startsAt) && Date.parse(event.createdAt) > Date.parse(best.event.createdAt));
    if (later) best = { event, phase };
  }
  return best;
}
