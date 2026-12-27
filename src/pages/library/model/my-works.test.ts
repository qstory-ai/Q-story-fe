// @ts-nocheck
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  againPathFor,
  collectWorks,
  credentialSubtitle,
  credentialTitle,
  formatWorkDate,
  libraryPathFor,
  libraryViewFrom,
  paperFrom,
  pickWorkCredential,
  printableWork,
  workCaption,
  workChipTone,
  workMadeLine,
  workRows,
} from './my-works';

test('서재 주소로 책장 · 내 작품 · 작품 크게 보기를 고른다', () => {
  assert.deepEqual(libraryViewFrom(''), { view: 'shelf', workId: null });
  assert.deepEqual(libraryViewFrom('?view=works'), { view: 'works', workId: null });
  assert.deepEqual(libraryViewFrom('?view=works&work=a1'), { view: 'works', workId: 'a1' });
  // 작품 id만 있어도 내 작품 화면이다.
  assert.deepEqual(libraryViewFrom('?work=a1'), { view: 'works', workId: 'a1' });
  assert.equal(libraryPathFor('shelf'), '/library');
  assert.equal(libraryPathFor('works'), '/library?view=works');
  assert.equal(libraryPathFor('works', 'a 1'), '/library?view=works&work=a%201');
});

test('작품 칩 색과 자격증 이름은 활동마다 다르다', () => {
  assert.equal(workChipTone('REPORTER'), 'sky');
  assert.equal(workChipTone('AUTHOR'), 'pink');
  assert.equal(workChipTone('ROBOT'), 'orange');
  assert.equal(credentialTitle('REPORTER'), '꼬마 기자 자격증');
  assert.equal(credentialTitle('AUTHOR', ''), '동화 작가 자격증');
  assert.equal(credentialTitle('ROBOT', '로봇 박사 자격증'), '로봇 박사 자격증');
  assert.equal(credentialTitle('ROBOT', '집 설계사 자격증'), '집 설계사 자격증');
  assert.equal(credentialSubtitle('REPORTER'), '어린이신문을 완성하고 받은 자격증이에요.');
  assert.equal(credentialSubtitle('ROBOT', true), '집 설계도를 완성하고 받은 자격증이에요.');
});

test('날짜와 책 이름 줄은 시안 모양이다', () => {
  // 2026-12-13은 일요일이다. 시간대와 상관없게 정오로 둔다.
  assert.equal(workCaption('나 대신 좀 자 줘!', '2026-12-13T12:00:00'), '<나 대신 좀 자 줘!> · 12월 13일 (일)');
  assert.equal(workCaption(null, '2026-12-13T12:00:00'), '12월 13일 (일)');
  assert.equal(workCaption('헨젤과 그레텔', 'not-a-date'), '<헨젤과 그레텔>');
  assert.equal(formatWorkDate('2026-12-19T12:00:00'), '2026년 12월 19일 (토)');
  assert.equal(workMadeLine('나 대신 좀 자 줘!'), '<나 대신 좀 자 줘!>를 읽고 만들었어요.');
  assert.equal(workMadeLine('헨젤과 그레텔'), '<헨젤과 그레텔>을 읽고 만들었어요.');
  assert.equal(workMadeLine(null), '동화를 읽고 만들었어요.');
});

test('한 번 더 만들기는 같은 활동을 고른 아이로 연다', () => {
  assert.equal(againPathFor('SLEEP', 'REPORTER', 'c1'), '/stories/SLEEP/activities/reporter?childId=c1');
  assert.equal(againPathFor('SLEEP', 'AUTHOR', null), '/stories/SLEEP/activities/author');
  assert.equal(againPathFor('HG', 'ROBOT', 'c1'), '/stories/HG/activities/robot?childId=c1');
});

test('크게 보기 줄: 동화는 장면, 로봇은 생김새 · 하는 일 · 만든 이유, 신문은 없다', () => {
  assert.deepEqual(workRows({ activityType: 'AUTHOR', pairs: [], pages: [{ text: '바다로 나갔어요.' }, { text: '' }, { text: '강을 건넜어요.' }] }), [
    { label: '장면 1', value: '바다로 나갔어요.' },
    { label: '장면 2', value: '강을 건넜어요.' },
  ]);
  const robot = [
    { question: '어떻게 생겼으면 좋겠어?', answer: '동그란 머리' },
    { question: '어떤 일을 했으면 좋겠어?', answer: '자장가 불러 주기' },
    { question: '왜 그런 걸 했으면 해?', answer: '단이가 푹 자게' },
  ];
  assert.deepEqual(workRows({ activityType: 'ROBOT', pairs: robot }).map((row) => row.label), ['생김새', '하는 일', '만든 이유']);
  // 집 짓기는 질문이 달라서 저장된 질문을 그대로 쓴다.
  assert.equal(workRows({ activityType: 'ROBOT', pairs: robot, house: true })[0].label, '어떻게 생겼으면 좋겠어?');
  assert.deepEqual(workRows({ activityType: 'REPORTER', pairs: robot }), []);
});

test('신문 지면은 인물 이름이 있을 때만 꺼낸다', () => {
  assert.equal(paperFrom({ work: { paper: { guestName: '' } } }), null);
  assert.equal(paperFrom({}), null);
  const paper = paperFrom({ work: { paper: { guestName: '두두', caption: '깃발', interviews: [{ question: '왜?', answer: '바람' }, { question: '', answer: '' }], thought: ' 장갑 ' } } });
  assert.equal(paper.guestName, '두두');
  assert.deepEqual(paper.interviews, [{ question: '왜?', answer: '바람' }]);
  assert.equal(paper.thought, '장갑');
  assert.equal(paper.editorComment, '');
});

test('작품 자격증은 기록에 실린 것이 먼저고, 없으면 같은 작품 id로 찾는다. 기자증은 뺀다', () => {
  const listed = [
    { id: 'p', kind: 'PASS', workId: 'w1' },
    { id: 'l', kind: 'LICENSE', workId: 'w1' },
    { id: 'x', kind: 'LICENSE', workId: 'w2' },
  ];
  assert.equal(pickWorkCredential('w1', { id: 'e', kind: 'LICENSE', workId: 'w1' }, listed).id, 'e');
  assert.equal(pickWorkCredential('w1', { id: 'e', kind: 'PASS', workId: 'w1' }, listed).id, 'l');
  assert.equal(pickWorkCredential(null, null, listed), null);
  assert.equal(pickWorkCredential('w9', null, listed), null);
});

test('활동 기록을 내 작품으로: 읽기 전 활동과 빈 기록은 빼고 최근 것이 앞이다', () => {
  const records = [
    { id: 'pre', storyId: 'SLEEP', activityType: 'PRE_READING', createdAt: '2026-12-20T10:00:00Z', payload: {} },
    { id: 'r1', storyId: 'SLEEP', activityType: 'REPORTER', createdAt: '2026-12-13T10:00:00Z', payload: { work: { id: 'w1', paper: { guestName: '두두' } } } },
    { id: 'a1', storyId: 'SLEEP', activityType: 'AUTHOR', createdAt: '2026-12-19T10:00:00Z', payload: { work: { id: 'w2' } } },
    { id: 'b1', storyId: 'HG', activityType: 'ROBOT', createdAt: '2026-12-18T10:00:00Z', payload: {} },
  ];
  const activities = {
    r1: { id: 'r1', activityType: 'REPORTER', label: '꼬마 기자단', createdAt: '', title: '양말 깃발', body: '본문', pairs: [], images: [{ url: '' }, { url: 'https://x/news.png' }] },
    a1: { id: 'a1', activityType: 'AUTHOR', label: '오늘은 내가 동화작가', createdAt: '', title: '과자 섬 모험', body: '', pairs: [], pages: [{ text: '장면 글', imageUrl: 'https://x/p1.png' }], images: [{ url: 'https://x/p1.png' }] },
    b1: null,
  };
  const works = collectWorks({
    records,
    toActivity: (record) => activities[record.id] ?? null,
    bookTitles: new Map([['SLEEP', '나 대신 좀 자 줘!']]),
    embeddedCredential: () => null,
    credentials: [{ id: 'c', kind: 'LICENSE', workId: 'w2' }],
  });
  assert.deepEqual(works.map((work) => work.id), ['a1', 'r1']);
  const [author, reporter] = works;
  assert.equal(author.bookTitle, '나 대신 좀 자 줘!');
  assert.equal(author.credential.id, 'c');
  assert.deepEqual(author.rows, [{ label: '장면 1', value: '장면 글' }]);
  assert.equal(reporter.imageUrl, 'https://x/news.png');
  assert.equal(reporter.paper.guestName, '두두');
  assert.equal(reporter.credential, null);
  assert.equal(author.paper, null);
});

test('내려받기 작품: 동화는 컷을, 로봇은 설계 답을 글로 넘긴다', () => {
  const base = { id: 'x', storyId: 'S', label: '', createdAt: '', bookTitle: null, imageUrl: null, paper: null, house: false, credential: null };
  const author = printableWork({ ...base, kind: 'AUTHOR', title: '과자 섬', body: '', rows: [], pages: [{ text: '장면', imageUrl: '' }] });
  assert.deepEqual(author.panels, [{ turn: null, text: '장면', imageUrl: undefined }]);
  const robot = printableWork({ ...base, kind: 'ROBOT', title: '지킴이', body: '', rows: [{ label: '생김새', value: '동그란 머리' }], pages: [] });
  assert.equal(robot.body, '생김새: 동그란 머리');
  assert.equal(robot.panels, undefined);
});
