// @ts-nocheck -- Node 테스트 러너 타입은 Expo 번들에서 의도적으로 제외한다.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { mergeReadingActivities, pickParentSessions, selectReadingActivities, sessionToSource, toReadingActivity, type ActivitySource } from './reading-activities';

const completedAt = '2026-12-01T10:30:00.000Z';
const scope = { completedAt, durationSeconds: 600 };

function source(partial: Partial<ActivitySource> & Pick<ActivitySource, 'activityType' | 'createdAt'>): ActivitySource {
  return { id: `${partial.activityType}-${partial.createdAt}`, payload: { scripted: false }, ...partial };
}

const preReading = (createdAt: string, extra: Partial<ActivitySource> = {}) => source({
  activityType: 'PRE_READING', createdAt, ...extra,
  payload: { scripted: false, question: '두두는 어떤 친구일까?', turns: [
    { question: '두두는 어떤 친구일까?', child: '착한 로봇', buddy: '그렇구나', inputMode: 'VOICE' },
    { child: '같이 놀아 줄 것 같아', buddy: '좋아', inputMode: 'TEXT' },
    { question: '어디로 갈까?', child: '소파섬', buddy: '멋지다', inputMode: 'VOICE' },
  ] },
});
const reporter = (createdAt: string, title = '상자 배를 타고 소파섬으로 출발!', extra: Partial<ActivitySource> = {}) => source({
  activityType: 'REPORTER', createdAt, ...extra,
  payload: { scripted: false, selection: 'dudu', thought: '용감했다', work: { title, body: '오늘 두두를 만났다.', paper: {
    guestName: '두두', interviews: [{ question: '무섭지 않았어?', answer: '조금 무서웠어' }], thought: '두두는 용감해요', editorComment: '멋진 기사예요',
  } } },
});

describe('toReadingActivity', () => {
  it('읽기 전 대화는 질문이 빈 턴에 앞 질문을 이어 쓴다', () => {
    const activity = toReadingActivity(preReading('2026-12-01T10:00:00.000Z'));
    assert.deepEqual(activity?.pairs, [
      { question: '두두는 어떤 친구일까?', answer: '착한 로봇' },
      { question: '두두는 어떤 친구일까?', answer: '같이 놀아 줄 것 같아' },
      { question: '어디로 갈까?', answer: '소파섬' },
    ]);
  });

  it('꼬마 기자단은 기사 · 인터뷰 · 기자의 생각 · 편집장 한마디를 꺼낸다', () => {
    const activity = toReadingActivity(reporter('2026-12-01T10:40:00.000Z'));
    assert.deepEqual([activity?.label, activity?.title, activity?.pairsTitle], ['꼬마 기자단', '상자 배를 타고 소파섬으로 출발!', '두두 인터뷰']);
    assert.deepEqual(activity?.notes.map((note) => note.heading), ['기자의 생각', '편집장 한마디']);
    assert.equal(activity?.answeredBy, '두두');
  });

  it('보여 줄 내용이 없으면 null', () => {
    assert.equal(toReadingActivity(source({ activityType: 'AUTHOR', createdAt: completedAt })), null);
    assert.equal(toReadingActivity(source({ activityType: 'PRE_READING', createdAt: completedAt, payload: { turns: [] } })), null);
  });

  it('로봇은 이름과 설계 답을 쓴다', () => {
    const activity = toReadingActivity(source({ activityType: 'ROBOT', createdAt: completedAt, payload: {
      scripted: false, robotName: '지우봇', answers: [{ question: '무엇을 도와줄까?', answer: '숙제' }, { question: '모양은?', answer: '' }],
    } }));
    assert.equal(activity?.title, '지우봇');
    assert.deepEqual(activity?.pairs, [{ question: '무엇을 도와줄까?', answer: '숙제' }]);
    assert.equal(activity?.label, '나만의 로봇 만들기');
    assert.equal(activity?.house, undefined);
  });

  it('헨젤과 그레텔 집 짓기는 저장한 활동 이름과 집 설계로 적는다(QA 12-18)', () => {
    const answers = [{ question: '어떤 집을 지을까?', answer: '구름 지붕' }];
    const named = toReadingActivity(source({ activityType: 'ROBOT', createdAt: completedAt, payload: {
      scripted: false, robotName: '무지개 구름집', answers, theme: 'HOUSE', activityTitle: '나만의 집 꾸미기',
    } }));
    assert.equal(named?.label, '나만의 집 꾸미기');
    assert.equal(named?.pairsTitle, '집 설계');
    assert.equal(named?.house, true);
    const unnamed = toReadingActivity(source({ activityType: 'ROBOT', createdAt: completedAt, payload: { answers, theme: 'HOUSE' } }));
    assert.equal(unnamed?.label, '나만의 집 짓기');
    assert.equal(unnamed?.title, '나만의 집 짓기');
  });
});

describe('selectReadingActivities', () => {
  it('explicit reading association wins over time windows and excludes a different reread', () => {
    const original = reporter('2026-12-01T10:40:00.000Z');
    const same = { ...original, payload: { ...original.payload, readingSessionRef: 'reading-a' } };
    const other = { ...original, id: 'other', createdAt: '2026-12-01T10:50:00.000Z', payload: { ...original.payload, readingSessionRef: 'reading-b' } };
    const legacy = { ...original, id: 'legacy', createdAt: '2026-12-01T11:00:00.000Z' };
    assert.deepEqual(selectReadingActivities([legacy, other, same], { ...scope, readingSessionRef: 'reading-a' }).map(row => row.id), [same.id]);
  });
  it('a different lesson cannot match just because it has the same student', () => {
    const other = reporter('2026-12-01T10:40:00.000Z', 'other class', { tutorStudentId: 'me', lessonId: 'other' });
    assert.deepEqual(selectReadingActivities([other], { ...scope, tutorStudentId: 'me', lessonId: 'lesson' }), []);
  });
  it('읽기 전은 읽기 전에, 읽은 뒤는 읽은 뒤에 한 것만 고르고 활동마다 최신 하나를 순서대로 둔다', () => {
    const picked = selectReadingActivities([
      reporter('2026-12-01T10:50:00.000Z', '새 기사'),
      reporter('2026-12-01T10:45:00.000Z', '예전 기사'),
      preReading('2026-12-01T10:15:00.000Z'),
      preReading('2026-11-28T10:00:00.000Z', { id: 'old' }),
      reporter('2026-12-03T10:00:00.000Z', '다른 날 기사'),
    ], scope);
    assert.deepEqual(picked.map((activity) => [activity.activityType, activity.title]), [
      ['PRE_READING', ''],
      ['REPORTER', '새 기사'],
    ]);
    assert.notEqual(picked[0].id, 'old');
  });

  it('선생님 기록은 같은 학생이거나 학생 없이 남긴 같은 수업 기록만', () => {
    const picked = selectReadingActivities([
      reporter('2026-12-01T10:50:00.000Z', '다른 학생', { tutorStudentId: 'other' }),
      reporter('2026-12-01T10:40:00.000Z', '우리 학생', { tutorStudentId: 'me' }),
      preReading('2026-12-01T10:10:00.000Z', { lessonId: 'lesson-1' }),
      source({ activityType: 'AUTHOR', createdAt: '2026-12-01T10:40:00.000Z', lessonId: 'lesson-2', payload: { scripted: false, work: { title: '다른 수업', body: '…' } } }),
    ], { ...scope, tutorStudentId: 'me', lessonId: 'lesson-1' });
    assert.deepEqual(picked.map((activity) => activity.title || activity.activityType), ['PRE_READING', '우리 학생']);
  });

  it('반 수업 리포트는 같은 수업의 학생마다 최신 하나씩, 그날 수업이면 다 읽은 뒤에 한 읽기 전 활동도 고른다', () => {
    const lesson = { ...scope, lessonId: 'lesson-1' };
    const picked = selectReadingActivities([
      preReading('2026-12-01T10:31:00.000Z', { lessonId: 'lesson-1' }),
      reporter('2026-12-01T09:00:00.000Z', '하늘 기사', { lessonId: 'lesson-1', tutorStudentId: 'sky', learnerName: '김하늘' }),
      reporter('2026-12-01T08:00:00.000Z', '하늘 예전 기사', { lessonId: 'lesson-1', tutorStudentId: 'sky', learnerName: '김하늘' }),
      reporter('2026-12-01T10:40:00.000Z', '바다 기사', { lessonId: 'lesson-1', tutorStudentId: 'sea', learnerName: '이바다' }),
      reporter('2026-12-01T10:40:00.000Z', '다른 수업', { lessonId: 'lesson-2', tutorStudentId: 'sea' }),
    ], lesson);
    assert.deepEqual(picked.map((activity) => [activity.activityType, activity.learnerName ?? '', activity.title]), [
      ['PRE_READING', '', ''],
      ['REPORTER', '김하늘', '하늘 기사'],
      ['REPORTER', '이바다', '바다 기사'],
    ]);
  });

  it('대본으로 한 체험(scripted)은 빼고, 시각을 읽을 수 없으면 빈 목록', () => {
    assert.deepEqual(selectReadingActivities([{ ...reporter('2026-12-01T10:40:00.000Z'), payload: { scripted: true } }], scope), []);
    assert.deepEqual(selectReadingActivities([reporter('2026-12-01T10:40:00.000Z')], { completedAt: 'nope', durationSeconds: null }), []);
  });
});

describe('sessionToSource', () => {
  it('활동 세션 원장의 마지막 결과와 메일 상태를 기록 모양으로 바꾼다', () => {
    const converted = sessionToSource({
      id: 's1', storyId: 'SLEEP', activity: 'REPORTER', status: 'FINISHED', startedAt: '2026-12-01T10:35:00.000Z', tutorStudentId: 'me',
      thought: '재밌었다',
      works: [{ id: 'w1', createdAt: '2026-12-01T10:41:00.000Z', title: '기사', body: '본문', layout: { guestName: '두두', interviews: [] }, mail: 'SENT' }],
    });
    assert.deepEqual([converted?.activityType, converted?.createdAt, converted?.mail, converted?.tutorStudentId], ['REPORTER', '2026-12-01T10:41:00.000Z', 'SENT', 'me']);
    const activity = toReadingActivity(converted!);
    assert.deepEqual([activity?.title, activity?.pairsTitle, activity?.notes], ['기사', '두두 인터뷰', [{ heading: '기자의 생각', text: '재밌었다' }]]);
    assert.equal(sessionToSource({ id: 's2', storyId: 'SLEEP', activity: 'UNKNOWN', status: 'FINISHED', startedAt: completedAt }), null);
  });
});

describe('pickParentSessions', () => {
  const session = (id: string, extra = {}) => ({ id, storyId: 'SLEEP', activity: 'REPORTER', status: 'FINISHED', startedAt: completedAt, ...extra });

  it('반 수업이면 같은 수업 세션만, 한 학생 수업이면 그 학생 세션만 고른다', () => {
    const sessions = [
      session('class', { lessonId: 'lesson-1', tutorStudentId: 'sky' }),
      session('other-lesson', { lessonId: 'lesson-2', tutorStudentId: 'sky' }),
      session('other-story', { storyId: 'MOON', lessonId: 'lesson-1', tutorStudentId: 'sky' }),
      session('solo', { tutorStudentId: 'me' }),
    ];
    assert.deepEqual(pickParentSessions(sessions, { storyId: 'SLEEP', sessionKind: 'CLASS', lessonId: 'lesson-1' }).map((s) => s.id), ['class']);
    assert.deepEqual(pickParentSessions(sessions, { storyId: 'SLEEP', sessionKind: 'TUTOR', tutorStudentId: 'me' }).map((s) => s.id), ['solo']);
    assert.deepEqual(pickParentSessions(sessions, { storyId: 'SLEEP', sessionKind: 'CLASS', lessonId: null }), []);
  });

  it('같은 책을 여러 번 읽어도 네 번째 이전 회차를 잘라내지 않는다', () => {
    const sessions = ['a', 'b', 'c', 'd'].map((id) => session(id, { lessonId: 'lesson-1', tutorStudentId: 'sky' }));
    sessions.push(session('e', { lessonId: 'lesson-1', tutorStudentId: 'sea' }));
    assert.deepEqual(pickParentSessions(sessions, { storyId: 'SLEEP', sessionKind: 'CLASS', lessonId: 'lesson-1' }).map((s) => s.id), ['a', 'b', 'c', 'd', 'e']);
  });

  it('정확한 연결은 날짜보다 우선하고 연결 없는 기록은 해당 날짜만 조회한다', () => {
    const sessions = [session('exact', { tutorStudentId: 'sky', startedAt: '2020-01-01', readingSessionRef: 'ref' }),
      session('old', { tutorStudentId: 'sky', startedAt: '2020-01-01' }),
      session('other', { tutorStudentId: 'sky', readingSessionRef: 'other' }), session('legacy', { tutorStudentId: 'sky' })];
    assert.deepEqual(pickParentSessions(sessions, { storyId: 'SLEEP', tutorStudentId: 'sky', completedAt, readingSessionRef: 'ref' }).map(s => s.id), ['exact', 'legacy']);
  });
});

describe('mergeReadingActivities', () => {
  it('체험에서 읽기 전 활동을 했어도 가입 후 완료한 독후활동이 빠지지 않는다', () => {
    const before = toReadingActivity(preReading('2026-12-01T10:00:00Z'));
    const after = toReadingActivity(reporter('2026-12-01T10:40:00Z'));
    assert.deepEqual(mergeReadingActivities([before], [after]).map(row => row.activityType), ['PRE_READING', 'REPORTER']);
  });
  it('같은 활동은 최신 결과를 쓰고 반 수업의 다른 학생 결과는 유지한다', () => {
    const old = toReadingActivity(reporter('2026-12-01T10:40:00Z', '옛 기사'));
    const recent = toReadingActivity(reporter('2026-12-01T10:50:00Z', '새 기사'));
    const student = { ...recent, id: 'other', tutorStudentId: 'other', learnerName: '다른 학생' };
    assert.deepEqual(mergeReadingActivities([recent], [old, student]).map(row => row.title), ['새 기사', '새 기사']);
    assert.equal(mergeReadingActivities([old], [recent])[0].id, recent.id);
  });
});
