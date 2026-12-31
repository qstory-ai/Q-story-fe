import { childGivenName, hasKoreanBatchim } from '@/shared/lib';
import { readAdventureRecord, type AdventureDoneStep } from '@/entities/winter-order';

/**
 * 디지털 모험록(시안 LIB-16) 한 주 두 쪽.
 * - 왼쪽 "내가 만난 이야기": 그 주 그림책과 수요일(없으면 월요일)에 아이가 한 말.
 * - 오른쪽 "내가 더한 이야기": 금요일 작품 이름 · 그림 · 한 말.
 * - 아래 카드: 금요일 기록의 reply(동글이 한마디). 없으면 그리지 않는다.
 *
 * 공통 원고가 정해진 주(BOOK_PAGES)는 왼쪽에 아이 말 대신 원고를 싣는다. 아이 이름만 바꾼다.
 * 모험 1만 읽은 아이에게는 친구의 부탁 줄을 빼고 공통 장면까지만 보인다.
 * 금요일 기록은 작품이 동글이에게 배달될 때만 남으므로(adventure-step) 오른쪽과 한마디는 마지막 전달본이다.
 */

type BookPage = { storyTitle: string; leftTitle: string; lines: string[]; request: (call: string) => string };

export const BOOK_PAGES: Record<number, BookPage> = {
  1: {
    storyTitle: '동글이에게 여름을 배달했어요',
    leftTitle: '겨울을 배달하는 눈사람',
    lines: [
      '동글이는 여름에도 친구들에게 시원한 겨울을 배달했어.',
      '하지만 따뜻한 햇볕에 녹을까 봐 트럭 밖에서 여름을 마음껏 즐길 수가 없었지.',
      '동글이도 친구들처럼 여름에 신나게 놀고 싶었어.',
    ],
    request: (call) => `“${call}, 이번에는 네가 나한테 여름을 배달해 줄 수 있어?”`,
  },
};

/** 원고에서 아이를 부르는 말(하람아 · 윤지야). 세 글자 이름은 성을 뺀다. */
export function bookCall(childName: string): string {
  const name = childGivenName(childName) || '친구';
  const code = name.at(-1)?.charCodeAt(0);
  if (code === undefined || code < 0xac00 || code > 0xd7a3) return name;
  return `${name}${hasKoreanBatchim(name) ? '아' : '야'}`;
}

export type BookSpread = {
  week: number;
  storyId: string | null;
  /** 공통 원고가 있는 주의 이야기 제목(동글이에게 여름을 배달했어요). */
  storyTitle: string | null;
  left: { quote: string | null; imageUrl: string | null; title: string | null; lines: string[] } | null;
  right: { title: string | null; quote: string | null; imageUrl: string | null } | null;
  reply: string | null;
};

export function bookWeeks(done: readonly Pick<AdventureDoneStep, 'week'>[]): number[] {
  return [...new Set(done.map((item) => item.week))].sort((a, b) => a - b);
}

/** 고른 주차. 주소에 있고 기록이 있으면 그 주, 아니면 기록이 있는 가장 늦은 주, 없으면 1주차. */
export function pickBookWeek(requested: number | null, weeks: readonly number[]): number {
  if (requested && weeks.includes(requested)) return requested;
  return weeks[weeks.length - 1] ?? requested ?? 1;
}

export function bookSpread(done: readonly AdventureDoneStep[], week: number, childName = ''): BookSpread {
  const rows = done.filter((item) => item.week === week);
  const read = rows.find((item) => item.step === 'READ');
  const talk = rows.find((item) => item.step === 'TALK');
  const create = rows.find((item) => item.step === 'CREATE');
  const talkRecord = talk ? readAdventureRecord(talk.payload) : null;
  const readRecord = read ? readAdventureRecord(read.payload) : null;
  const createRecord = create ? readAdventureRecord(create.payload) : null;
  const page = BOOK_PAGES[week];
  const lines = page ? [...page.lines, ...(talk || create ? [page.request(bookCall(childName))] : [])] : [];
  return {
    week,
    storyId: rows.find((item) => item.storyId)?.storyId ?? null,
    storyTitle: page?.storyTitle ?? null,
    left:
      read || talk
        ? { quote: talkRecord?.quote ?? readRecord?.quote ?? null, imageUrl: readRecord?.imageUrl ?? null, title: page?.leftTitle ?? null, lines }
        : null,
    right: createRecord ? { title: createRecord.title, quote: createRecord.quote, imageUrl: createRecord.imageUrl } : null,
    reply: createRecord?.reply ?? null,
  };
}
