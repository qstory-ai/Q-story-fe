import assert from 'node:assert/strict';
import test from 'node:test';
import type { MailEvent } from '@/entities/admin-mail';
import {
  activeEvent, copyDraft, draftFromEvent, draftToInput, editionOptions, editionValue, emptyDraft, emptyPhase, emptyPrice, eventDraftProblems, eventStatus,
  formatSeoul, fromSeoulInput, parseEdition, phaseIndexAt, toSeoulInput,
} from './mail-event-form';

/** 서버가 돌려주는 모양(시각은 UTC). BE 174 시드와 같은 기간과 단계. */
const winter: MailEvent = {
  id: '00000000-0000-0000-0000-000000002027', code: 'winter-2027-1', name: '겨울방학 그림책 모험대 1기', enabled: true,
  startsAt: '2026-12-17T15:00:00Z', endsAt: '2027-01-03T15:00:00Z',
  block: {
    eyebrow: '겨울방학 그림책 모험대 1기 · 5~7세', title: '“오늘은 무슨 책 읽지?”\n“다 읽고 나면 뭘 해 주지?”', intro: '본문',
    schedule: [{ label: '월', text: '읽어요' }, { label: '수', text: '물어봐요' }, { label: '금', text: '만들어요' }], outro: '맺음', icon: 'snow',
  },
  phases: [
    { name: '사전 신청 예고', startsAt: '2026-12-17T15:00:00Z', endsAt: null, notice: '12월 28일에 시작해요.', buttonLabel: '', buttonUrl: '' },
    { name: '사전 신청', startsAt: '2026-12-27T15:00:00Z', endsAt: null, notice: '1월 3일까지 받아요.', buttonLabel: '보기 →', buttonUrl: 'https://demo.qstory.ai.kr/login?next=/' },
  ],
  createdAt: '2026-12-19T00:00:00Z', updatedAt: '2026-12-19T00:00:00Z',
};
const seoul = (local: string) => Date.parse(`${local}+09:00`);

test('times are shown and entered in Seoul time whatever the browser zone is', () => {
  assert.equal(toSeoulInput('2026-12-27T15:00:00Z'), '2026-12-28T00:00');
  assert.equal(fromSeoulInput('2026-12-28T00:00'), '2026-12-27T15:00:00.000Z');
  assert.equal(fromSeoulInput(''), null);
  assert.equal(formatSeoul('2027-01-03T15:00:00Z'), '2027-01-04 00:00');
  assert.equal(formatSeoul(null), '—');
});

test('phase follows the clock like the server', () => {
  assert.equal(phaseIndexAt(winter, seoul('2026-12-17T23:59:59')), -1);
  assert.equal(phaseIndexAt(winter, seoul('2026-12-27T23:59:59')), 0);
  assert.equal(phaseIndexAt(winter, seoul('2026-12-28T00:00:00')), 1);
  assert.equal(phaseIndexAt(winter, seoul('2027-01-04T00:00:00')), -1);
  assert.equal(eventStatus(winter, seoul('2026-12-19T12:00:00')), '진행 중 · 1단계 사전 신청 예고');
  assert.equal(eventStatus(winter, seoul('2027-01-05T00:00:00')), '끝남');
  assert.equal(eventStatus({ ...winter, enabled: false }, seoul('2026-12-19T12:00:00')), '꺼짐');
});

test('a gap between phases is not running', () => {
  const gap: MailEvent = { ...winter, phases: [{ ...winter.phases[0], endsAt: '2026-12-20T15:00:00Z' }, winter.phases[1]] };
  assert.equal(phaseIndexAt(gap, seoul('2026-12-22T00:00:00')), -1);
  assert.equal(eventStatus(gap, seoul('2026-12-22T00:00:00')), '단계 사이(안 붙음)');
});

test('a saved event round-trips through the edit form', () => {
  const draft = draftFromEvent(winter);
  assert.equal(draft.startsAt, '2026-12-18T00:00');
  assert.deepEqual(eventDraftProblems(draft), []);
  const input = draftToInput(draft);
  assert.equal(input.startsAt, '2026-12-17T15:00:00.000Z');
  assert.equal(input.phases[1].startsAt, '2026-12-27T15:00:00.000Z');
  assert.equal(input.phases[0].endsAt, null);
  assert.deepEqual(input.block.schedule, winter.block.schedule);
});

test('a copy starts off with a new code', () => {
  const copy = copyDraft(winter);
  assert.equal(copy.code, '');
  assert.equal(copy.enabled, false);
  assert.equal(copy.phases.length, 2);
  assert.match(eventDraftProblems(copy)[0], /이벤트 코드/);
});

test('form checks match the server rules', () => {
  const ok = draftFromEvent(winter);
  const problems = (patch: Partial<typeof ok>) => eventDraftProblems({ ...ok, ...patch });
  assert.match(problems({ code: 'Bad Code' })[0], /이벤트 코드/);
  assert.match(problems({ endsAt: '2026-12-01T00:00' }).join(), /끝 시각/);
  assert.match(problems({ phases: [] }).join(), /단계를 하나 이상/);
  assert.match(problems({ phases: [ok.phases[1], ok.phases[0]] }).join(), /순서/);
  assert.match(problems({ phases: [{ ...ok.phases[0], startsAt: '2027-02-01T00:00' }] }).join(), /기간 안/);
  assert.match(problems({ phases: [{ ...ok.phases[0], buttonLabel: '보기' }] }).join(), /둘 다/);
  assert.match(problems({ phases: [{ ...ok.phases[0], buttonLabel: '보기', buttonUrl: 'javascript:alert(1)' }] }).join(), /버튼 링크/);
  assert.match(problems({ schedule: [{ label: '', text: '내용' }] }).join(), /목록 1번째/);
  assert.match(problems({ title: '' }).join(), /블록 제목/);
  assert.ok(eventDraftProblems(emptyDraft()).length > 0);
});

test('preview editions list basic first, then every phase of every event', () => {
  const options = editionOptions([winter, { ...winter, id: 'off', name: '여름', enabled: false, phases: [winter.phases[0]] }]);
  assert.deepEqual(options.map(item => item.value), ['basic', `${winter.id}:0`, `${winter.id}:1`, 'off:0']);
  assert.match(options[3].label, /꺼짐/);
  assert.deepEqual(parseEdition(`${winter.id}:1`), { kind: 'EVENT', eventId: winter.id, phase: 1 });
  assert.deepEqual(parseEdition('basic'), { kind: 'BASIC' });
  assert.equal(editionValue({ kind: 'EVENT', eventId: 'a', phase: 0 }), 'a:0');
});

test('latest starting enabled event wins like the server', () => {
  const now = seoul('2026-12-30T12:00:00');
  const later: MailEvent = { ...winter, id: 'new-year', startsAt: '2026-12-28T15:00:00Z', phases: [{ ...winter.phases[0], startsAt: '2026-12-28T15:00:00Z' }] };
  const off: MailEvent = { ...later, id: 'off', enabled: false, startsAt: '2026-12-29T15:00:00Z', phases: [{ ...winter.phases[0], startsAt: '2026-12-29T15:00:00Z' }] };
  assert.equal(activeEvent([winter, later, off], now)?.event.id, 'new-year');
  assert.deepEqual(activeEvent([winter], now), { event: winter, phase: 1 });
  assert.equal(activeEvent([winter], seoul('2027-01-04T00:00:00')), null);
});

/** 사전 신청 단계에 강조 문구, 가격표, 기간을 채운 모양(BE 응답과 같은 칸). */
const withTicket: MailEvent = {
  ...winter,
  phases: [winter.phases[0], {
    ...winter.phases[1],
    badge: '1월 3일까지 사전 신청하면 최대 10,000원 할인!',
    prices: [
      { name: '기본형', discount: '5,000원 할인', list: '24,900원', sale: '19,900원' },
      { name: '프리미엄', discount: '10,000원 할인', list: '59,900원', sale: '49,900원' },
    ],
    periods: [{ label: '사전 신청 기간', value: '12월 28일~1월 3일' }, { label: '1월 이용권 구매 기간', value: '1월 11일까지' }],
  }],
};

test('badge, prices and periods round-trip through the edit form', () => {
  const draft = draftFromEvent(withTicket);
  assert.deepEqual(eventDraftProblems(draft), []);
  const input = draftToInput(draft);
  assert.equal(input.phases[1].badge, withTicket.phases[1].badge);
  assert.deepEqual(input.phases[1].prices, withTicket.phases[1].prices);
  assert.deepEqual(input.phases[1].periods, withTicket.phases[1].periods);
  draft.phases[1].prices[0].name = '바뀜';
  assert.equal(withTicket.phases[1].prices?.[0].name, '기본형');
});

test('old events without the ticket fields load as empty', () => {
  const draft = draftFromEvent(winter);
  assert.deepEqual([draft.phases[0].badge, draft.phases[0].prices, draft.phases[0].periods], ['', [], []]);
  const input = draftToInput(draft);
  assert.deepEqual([input.phases[0].badge, input.phases[0].prices, input.phases[0].periods], ['', [], []]);
  assert.deepEqual([emptyPhase().badge, emptyPhase().prices, emptyPhase().periods], ['', [], []]);
});

test('ticket rows are trimmed before saving', () => {
  const draft = draftFromEvent(winter);
  draft.phases[1] = { ...draft.phases[1], prices: [{ name: ' 기본형 ', discount: '', list: '', sale: ' 19,900원 ' }], periods: [{ label: ' 기간 ', value: ' 1월 3일 ' }] };
  const input = draftToInput(draft);
  assert.deepEqual(input.phases[1].prices, [{ name: '기본형', discount: '', list: '', sale: '19,900원' }]);
  assert.deepEqual(input.phases[1].periods, [{ label: '기간', value: '1월 3일' }]);
});

test('ticket checks match the server rules', () => {
  const ok = draftFromEvent(withTicket);
  const phase = (patch: Partial<typeof ok.phases[1]>) => eventDraftProblems({ ...ok, phases: [ok.phases[0], { ...ok.phases[1], ...patch }] }).join();
  assert.equal(phase({ prices: [{ ...emptyPrice(), name: '기본형', sale: '19,900원' }] }), '');
  assert.match(phase({ prices: [{ ...emptyPrice(), name: '기본형' }] }), /2단계 가격표 줄마다 상품 이름과 판매가/);
  assert.match(phase({ prices: [{ ...emptyPrice(), name: '가'.repeat(21), sale: '1원' }] }), /가격표 칸은 한 줄 20자/);
  assert.match(phase({ prices: Array.from({ length: 5 }, () => ({ ...emptyPrice(), name: '기본형', sale: '1원' })) }), /가격표는 4줄/);
  assert.match(phase({ periods: [{ label: '기간', value: '' }] }), /기간 줄마다 이름과 날짜/);
  assert.match(phase({ periods: [{ label: '기간', value: '가'.repeat(31) }] }), /기간 칸은 한 줄 30자/);
  assert.match(phase({ periods: [{ label: '기간', value: '두\n줄' }] }), /기간 칸은 한 줄/);
  assert.match(phase({ periods: Array.from({ length: 5 }, () => ({ label: '기간', value: '1월' })) }), /기간은 4줄/);
  assert.match(phase({ badge: '가'.repeat(121) }), /강조 문구은\(는\) 120자/);
  assert.match(phase({ badge: '두\n줄' }), /강조 문구는 한 줄/);
});
