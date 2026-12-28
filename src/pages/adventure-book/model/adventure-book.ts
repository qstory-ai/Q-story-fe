import { readAdventureRecord, type AdventureDoneStep } from '@/entities/winter-order';

/**
 * 디지털 모험록(시안 LIB-16) 한 주 두 쪽.
 * - 왼쪽 "내가 만난 이야기": 그 주 그림책과 수요일(없으면 월요일)에 아이가 한 말.
 * - 오른쪽 "내가 더한 이야기": 금요일 작품 이름 · 그림 · 한 말.
 * - 아래 카드: 금요일 기록의 reply(동글이 한마디). 없으면 그리지 않는다.
 */

export type BookSpread = {
  week: number;
  storyId: string | null;
  left: { quote: string | null; imageUrl: string | null } | null;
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

export function bookSpread(done: readonly AdventureDoneStep[], week: number): BookSpread {
  const rows = done.filter((item) => item.week === week);
  const read = rows.find((item) => item.step === 'READ');
  const talk = rows.find((item) => item.step === 'TALK');
  const create = rows.find((item) => item.step === 'CREATE');
  const talkRecord = talk ? readAdventureRecord(talk.payload) : null;
  const readRecord = read ? readAdventureRecord(read.payload) : null;
  const createRecord = create ? readAdventureRecord(create.payload) : null;
  return {
    week,
    storyId: rows.find((item) => item.storyId)?.storyId ?? null,
    left: read || talk ? { quote: talkRecord?.quote ?? readRecord?.quote ?? null, imageUrl: readRecord?.imageUrl ?? null } : null,
    right: createRecord ? { title: createRecord.title, quote: createRecord.quote, imageUrl: createRecord.imageUrl } : null,
    reply: createRecord?.reply ?? null,
  };
}
