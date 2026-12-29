import type { AdventureStep } from '../api/winter-adventure-api';
import { addDays } from './adventure-home';

/**
 * 모험 기록(payload)과 리포트 정리 글(insights)을 화면용으로 읽는다(시안 RPT-15 · LIB-14 · LIB-16).
 *
 * payload 모양은 아이 모험 화면(/adventure/:week/:step)이 정한다. 아직 확정 전이라 아래 키를 너그럽게 읽는다.
 * - 대표 한마디: highlight.text, 없으면 answer · text · utterance · question 순서
 * - 그 말이 나온 장면: highlight.context
 * - 그림: imageUrl
 * - 금요일 작품 이름: title
 * - 아이 질문: questions(글 목록)
 * - 보낸 선물: gifts(목록이나 숫자) 또는 giftCount
 * - 활동 시간: minutes 또는 durationSec
 * - 동글이 한마디(모험록 아래 카드): reply
 * - 리포트 펼쳐 보기(RPT-15 펼친 상태): turns(장면 · 말한 사람 · 말), summary(한 줄 정리), caption(그림 이름)
 * - 요일 화면이 지금 남기는 값: cover(월요일 표지 대답), summer(수요일 여름 이야기), design(금요일 설계 노트 세 칸)
 * - 금요일 작품 정보: picked(두 그림 중에서 골랐는지), ideas(아이의 생각), added(그림에 더해진 것)
 * 없는 값은 null로 두고, 화면은 비어 있다고 분명히 보여 준다.
 */

/** 대화 한 줄. guide는 월요일 큐돌이, 수요일 동글이다. */
export type AdventureTurn = { scene: string | null; from: 'guide' | 'child'; text: string };

export type AdventureRecord = {
  quote: string | null;
  context: string | null;
  imageUrl: string | null;
  title: string | null;
  questions: string[];
  gifts: number | null;
  minutes: number | null;
  reply: string | null;
  caption: string | null;
  summary: string | null;
  turns: AdventureTurn[];
  cover: string | null;
  summer: string | null;
  /** 칸 순서를 지키려고 빈 칸은 ''로 둔다. */
  design: string[];
  picked: boolean;
  ideas: string[];
  added: string[];
};

function obj(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function str(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.map(str).filter((item): item is string => item !== null) : [];
}

const CHILD_SPEAKERS = new Set(['child', 'me', 'user', 'kid']);

function turns(value: unknown): AdventureTurn[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((raw): AdventureTurn[] => {
    const t = obj(raw);
    const text = str(t?.text);
    if (!t || !text) return [];
    const who = str(t.from) ?? str(t.speaker) ?? str(t.role) ?? '';
    return [{ scene: str(t.scene), from: CHILD_SPEAKERS.has(who.toLowerCase()) ? 'child' : 'guide', text }];
  });
}

export function readAdventureRecord(payload: Record<string, unknown> | null | undefined): AdventureRecord {
  const p = obj(payload) ?? {};
  const highlight = obj(p.highlight);
  const questions = strings(p.questions);
  const quote =
    str(highlight?.text) ?? str(p.answer) ?? str(p.text) ?? str(p.utterance) ?? str(p.question) ?? questions[0] ?? null;
  const giftList = Array.isArray(p.gifts) ? p.gifts.length : null;
  const seconds = num(p.durationSec);
  const minutes = num(p.minutes) ?? (seconds !== null ? Math.max(1, Math.round(seconds / 60)) : null);
  return {
    quote,
    context: str(highlight?.context),
    imageUrl: str(p.imageUrl),
    title: str(p.title),
    questions,
    gifts: giftList ?? num(p.gifts) ?? num(p.giftCount),
    minutes,
    reply: str(p.reply) ?? str(p.reaction),
    caption: str(p.caption) ?? str(highlight?.caption),
    summary: str(p.summary),
    turns: turns(p.turns ?? p.dialogue),
    cover: str(p.cover),
    summer: str(p.summer),
    design: Array.isArray(p.design) ? p.design.map((item) => str(item) ?? '') : [],
    // 금요일 화면은 고른 그림 이름 목록(picked: string[])과 아이 아이디어 한 줄(idea)을 남긴다.
    picked: p.picked === true || strings(p.picked).length > 0 || num(p.pickedFrom) !== null,
    ideas: [...strings(p.ideas), ...[str(p.idea)].filter((item): item is string => item !== null)],
    added: strings(p.added),
  };
}

/* ------------------------------------------------------------ insights */

export type ReportObservation = { title: string; body: string; evidence: { step: AdventureStep | null; quote: string } | null };
export type ReportTalk = {
  opener: string;
  hint: string | null;
  imageUrl: string | null;
  prompts: { kind: string; text: string }[];
  together: { title: string; body: string | null; minutes: number | null } | null;
};
export type ReportInsights = {
  highlight: { context: string | null; quote: string; body: string | null } | null;
  observations: ReportObservation[];
  talk: ReportTalk | null;
};

function step(value: unknown): AdventureStep | null {
  return value === 'READ' || value === 'TALK' || value === 'CREATE' ? value : null;
}

/**
 * 큐돌이 정리 글. 관리자 PUT이나 요약 작업이 아래 모양으로 넣는다.
 * { highlight: {context, quote, body}, observations: [{title, body, evidence: {step, quote}}],
 *   talk: {opener, hint, imageUrl, prompts: [{kind, text}], together: {title, body, minutes}} }
 */
export function readReportInsights(insights: Record<string, unknown> | null | undefined): ReportInsights {
  const i = obj(insights) ?? {};
  const h = obj(i.highlight);
  const highlightQuote = str(h?.quote);
  const observations = (Array.isArray(i.observations) ? i.observations : []).flatMap((raw): ReportObservation[] => {
    const o = obj(raw);
    const title = str(o?.title);
    const body = str(o?.body);
    if (!o || !title || !body) return [];
    const e = obj(o.evidence);
    const quote = str(e?.quote);
    return [{ title, body, evidence: quote ? { step: step(e?.step), quote } : null }];
  });
  const t = obj(i.talk);
  const opener = str(t?.opener);
  const together = obj(t?.together);
  const togetherTitle = str(together?.title);
  return {
    highlight: highlightQuote ? { context: str(h?.context), quote: highlightQuote, body: str(h?.body) } : null,
    observations,
    talk: opener
      ? {
          opener,
          hint: str(t?.hint),
          imageUrl: str(t?.imageUrl),
          prompts: (Array.isArray(t?.prompts) ? (t.prompts as unknown[]) : []).flatMap((raw) => {
            const p = obj(raw);
            const text = str(p?.text);
            return text ? [{ kind: str(p?.kind) ?? '이야기', text }] : [];
          }),
          together: togetherTitle ? { title: togetherTitle, body: str(together?.body), minutes: num(together?.minutes) } : null,
        }
      : null,
  };
}

/* ------------------------------------------------------------ 날짜 */

const WEEKDAY_SHORT = ['일', '월', '화', '수', '목', '금', '토'];

function parts(date: string) {
  const [y, m, d] = date.split('-').map(Number);
  return { y, m, d, weekday: new Date(Date.UTC(y, m - 1, d)).getUTCDay() };
}

/** "2027. 1. 4 (월) – 1. 10 (일)". 월요일부터 그 주 일요일까지다. */
export function adventureWeekRange(mondayOn: string): string {
  const start = parts(mondayOn);
  const end = parts(addDays(mondayOn, 6));
  const endText = end.y === start.y ? `${end.m}. ${end.d}` : `${end.y}. ${end.m}. ${end.d}`;
  return `${start.y}. ${start.m}. ${start.d} (${WEEKDAY_SHORT[start.weekday]}) – ${endText} (${WEEKDAY_SHORT[end.weekday]})`;
}

/** 디지털 모험록(LIB-16) 주소. */
export function adventureBookPath(childId?: string | null, week?: number | null): string {
  const query = new URLSearchParams();
  if (childId) query.set('child', childId);
  if (week) query.set('week', String(week));
  const text = query.toString();
  return text ? `/library/adventure-book?${text}` : '/library/adventure-book';
}
