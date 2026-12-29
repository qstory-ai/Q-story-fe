/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { ClassReportItem, StoryCompletionDetail } from '@/entities/story-completion';
import type { PlayTurn } from '@/entities/play-session';

import {
  formatPrintDate, parsePrintIds, printActivity, printDialogue, printSummary, todayLatestPerStudent, printDateKey, latestPerStudent,
  printDuringLines, printJourney, printThoughtsEmpty, printTopics,
} from './report-print';

function item(id: string, studentId: string | null, completedAt: string, name = '', kind: ClassReportItem['sessionKind'] = 'TUTOR'): ClassReportItem {
  return {
    id,
    storyId: 's',
    completedAt,
    durationSeconds: null,
    childId: null,
    companionChatSummary: null,
    tutorStudentId: studentId,
    lessonId: null,
    sessionKind: kind,
    participantCount: 1,
    tutorName: null,
    studentNames: name ? [name] : [],
  };
}

function turn(seq: number, role: PlayTurn['role'], text: string, extra: Partial<PlayTurn> = {}): PlayTurn {
  return { seq, occurredAt: '2026-12-01T01:00:00Z', sceneId: 'S1', role, text, ...extra };
}

describe('todayLatestPerStudent', () => {
  const now = new Date(2026, 11, 1, 15, 0);
  it('오늘 기록만, 아이마다 가장 최근 하나를 이름순으로 고른다', () => {
    const items = [
      item('a1', 'A', new Date(2026, 11, 1, 10).toISOString(), '하늘'),
      item('a2', 'A', new Date(2026, 11, 1, 11).toISOString(), '하늘'),
      item('b1', 'B', new Date(2026, 11, 1, 9).toISOString(), '가람'),
      item('c1', 'C', new Date(2026, 10, 30, 11).toISOString(), '나래'),
      item('whole', null, new Date(2026, 11, 1, 12).toISOString(), '', 'CLASS'),
    ];
    assert.deepEqual(todayLatestPerStudent(items, now), ['b1', 'a2']);
  });
});

describe('UT print selection', () => {
  it('keeps all 61 students even when another student has many sessions', () => {
    const records = Array.from({ length: 61 }, (_, index) => item(String(index), 'student-' + index, '2026-12-02T01:00:00Z', '학생' + index));
    records.push(item('latest', 'student-0', '2026-12-02T03:00:00Z', '학생0'));
    records.push(item('group', null, '2026-12-02T04:00:00Z', '반', 'CLASS'));
    const selected = latestPerStudent(records);
    assert.equal(selected.length, 61);
    assert.equal(selected.find((record) => record.tutorStudentId === 'student-0')?.id, 'latest');
  });
  it('uses Korean midnight rather than the operator computer timezone', () => {
    assert.equal(printDateKey(new Date('2026-12-01T14:59:59Z')), '2026-12-01');
    assert.equal(printDateKey(new Date('2026-12-01T15:00:00Z')), '2026-12-02');
  });
});

describe('printDialogue', () => {
  it('아이 말과 바로 뒤 답을 짝지어 앞에서부터 자른다', () => {
    const turns = [
      turn(1, 'CHARACTER', '안녕'),
      turn(2, 'CHILD', '왜 숲에 가?'),
      turn(3, 'CHARACTER', '먹을 게 없어서야'),
      turn(4, 'SYSTEM', '', { event: 'INVITE_CLOSED' }),
      turn(5, 'CHILD', ' 빵 부스러기 '),
      turn(6, 'CHILD', '새가 먹었어'),
      turn(7, 'CHARACTER', '맞아'),
    ];
    assert.deepEqual(printDialogue(turns, 4), [
      { who: 'CHILD', text: '왜 숲에 가?' },
      { who: 'CHARACTER', text: '먹을 게 없어서야' },
      { who: 'CHILD', text: '빵 부스러기' },
      { who: 'CHILD', text: '새가 먹었어' },
    ]);
  });

  it('아이 말이 없으면 비운다', () => {
    assert.deepEqual(printDialogue([turn(1, 'CHARACTER', '안녕')]), []);
    assert.deepEqual(printDialogue(null), []);
  });
});

describe('printSummary', () => {
  const base = {
    id: 'c',
    storyId: 's',
    completedAt: '2026-12-01T01:00:00Z',
    durationSeconds: 300,
    childId: null,
    companionChatSummary: null,
    tutorStudentId: 'A',
    lessonId: null,
    sessionKind: 'TUTOR',
    participantCount: 1,
    outcomes: [],
    className: null,
    organizationName: null,
    tutorDisplayName: null,
  } satisfies StoryCompletionDetail;

  it('분석 요약과 부모에게 보내는 한마디만 담는다', () => {
    const summary = printSummary({
      ...base,
      turns: [turn(1, 'CHILD', '왜?')],
      teacherNote: { internal: '내부 메모', forParents: '오늘 질문을 많이 했어요' },
      analysis: {
        status: 'READY',
        observations: [],
        cards: [{ key: 'k', headline: '이유를 궁금해해요', explanation: '설명', acknowledge: null, openingLine: '왜 그랬을까?', followUps: [] }],
        commonScenes: [],
        questionSummary: { questions: 3, whyHow: 2, followUps: 0, proposals: 0, byCategory: { NARRATIVE: 1, FACT_CAUSE: 2, MIND_RELATION: 0 }, topics: ['숲', '빵'] },
        personal: { todayLine: '오늘은 왜를 많이 물었어요', changeLine: null, interestLine: null, tonightQuestion: null },
      },
    });
    assert.equal(summary.todayLine, '오늘은 왜를 많이 물었어요');
    assert.equal(summary.questionLine, '질문 3번 · 왜·어떻게 질문 2번');
    assert.deepEqual(summary.topics, ['숲', '빵']);
    assert.deepEqual(summary.highlights, [{ title: '이유를 궁금해해요', body: '설명' }]);
    assert.equal(summary.homeQuestion, '왜 그랬을까?');
    assert.equal(summary.teacherNote, '오늘 질문을 많이 했어요');
    assert.equal(summary.analysisPending, false);
  });

  it('분석을 만드는 중이면 알린다', () => {
    const summary = printSummary({ ...base, turns: [], analysis: { status: 'PENDING', observations: [], cards: [], commonScenes: [] } });
    assert.equal(summary.analysisPending, true);
    assert.deepEqual(summary.highlights, []);
  });
});

describe('formatPrintDate · parsePrintIds', () => {
  it('날짜를 한국어로 쓴다', () => {
    assert.equal(formatPrintDate(new Date(2026, 11, 1, 10).toISOString()), '2026년 12월 1일 (화)');
  });
  it('ids를 나누고 중복을 뺀다', () => {
    assert.deepEqual(parsePrintIds('a, b,,a'), ['a', 'b']);
    assert.deepEqual(parsePrintIds(null), []);
  });
});

describe('printActivity', () => {
  const activity = {
    id: 'a', label: '꼬마 기자단', createdAt: '2026-12-01T01:00:00Z', pairsTitle: '', notes: [],
    title: '조약돌 기사', body: '가'.repeat(200), answeredBy: '헨젤',
    pairs: [{ question: 'q1', answer: 'a1' }, { question: 'q2', answer: 'a2' }, { question: 'q3', answer: 'a3' }],
  };
  it('읽기 전과 읽은 뒤를 나누고 글과 답을 짧게 자른다', () => {
    const after = printActivity({ ...activity, activityType: 'REPORTER' });
    assert.equal(after.phase, 'AFTER');
    assert.equal(after.excerpt.length, 85);
    assert.ok(after.excerpt.endsWith('…'));
    assert.deepEqual(after.pairs.map((pair) => pair.answer), ['a1']);
    assert.equal(activity.body.length, 200);
    assert.equal(activity.pairs.length, 3);
    assert.equal(printActivity({ ...activity, activityType: 'PRE_READING' }).phase, 'BEFORE');
  });
});

describe('printJourney', () => {
  const base = { id: 'a', createdAt: '2026-12-01T01:00:00Z', pairsTitle: '', notes: [], body: '', answeredBy: '' };
  const pre = { ...base, id: 'pre', activityType: 'PRE_READING' as const, label: '표지 살펴보기', title: '',
    pairs: [{ question: '어디로 가 보고 싶어?', answer: '우리 집' }, { question: '왜?', answer: '좋아서' }] };
  const reporter = { ...base, id: 'rep', activityType: 'REPORTER' as const, label: '꼬마 기자단', title: '빨간 양말 기사', answeredBy: '두두',
    pairs: [{ question: '양말 좋아해?', answer: '응' }] };
  const detail = (turns: PlayTurn[] | null) => ({ turns, turnsAvailable: true }) as unknown as StoryCompletionDetail;

  const talk = [turn(1, 'CHARACTER', '안녕'), turn(2, 'CHILD', '응'), turn(3, 'CHARACTER', '좋아')];
  it('단계마다 앞 두 줄만 찍고, 읽기 전과 읽은 후가 있으면 읽는 중은 뺀다', () => {
    const phases = printJourney(detail(talk), [pre, reporter], '상자 배');
    assert.deepEqual(phases.map((phase) => [phase.key, phase.title, phase.lines.length, phase.hidden, phase.result]), [
      ['before', '표지 살펴보기', 2, 2, null],
      ['after', '꼬마 기자단', 2, 0, '빨간 양말 기사'],
    ]);
    // 꼬마 기자단은 아이가 묻고 책 속 친구가 답한다.
    assert.deepEqual(phases[1].lines.map((line) => [line.who, line.speaker]), [['child', undefined], ['qdori', '두두']]);
  });

  it('다른 단계가 하나뿐이면 읽는 중 대화를 순서대로 넣는다', () => {
    const phases = printJourney(detail(talk), [reporter], '상자 배');
    assert.deepEqual(phases.map((phase) => [phase.key, phase.lines.length, phase.hidden]), [['during', 2, 1], ['after', 2, 0]]);
  });

  it('아이 말이 없으면 읽는 중 단계를 만들지 않는다', () => {
    assert.deepEqual(printDuringLines([turn(1, 'CHARACTER', '안녕')]), []);
    assert.equal(printJourney(detail(null), [], '상자 배').length, 0);
  });
});

describe('printThoughtsEmpty · printTopics', () => {
  it('아이 말이 없으면 웹 리포트와 같은 문장을 쓴다', () => {
    const silent = { turns: [turn(1, 'CHARACTER', '안녕')], analysis: null } as unknown as StoryCompletionDetail;
    assert.equal(printThoughtsEmpty(silent, 0), '아이가 남긴 말이 없어 이번에는 관심을 추측하지 않았어요.');
    assert.equal(printThoughtsEmpty(silent, 1), null);
  });

  it('오늘 밤 질문과 대화 카드에서 두 개만 고른다', () => {
    const ready = { analysis: { status: 'READY',
      personal: { tonightQuestion: { text: '네가 두두라면 뭐라고 할래?', childQuestion: '왜?' } },
      cards: [{ openingLine: '배를 타고 어디로 갈까?', followUps: [{ type: 'POSSIBILITY', text: '' }] }, { openingLine: '세 번째', followUps: [] }],
      commonScenes: [] } } as unknown as StoryCompletionDetail;
    assert.deepEqual(printTopics(ready), [
      { chip: '오늘 밤 이어갈 질문', text: '네가 두두라면 뭐라고 할래?' },
      { chip: '상상 확장', text: '배를 타고 어디로 갈까?' },
    ]);
  });
});
