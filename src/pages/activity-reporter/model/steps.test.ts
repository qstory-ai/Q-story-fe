// @ts-nocheck -- Node test runner.
import assert from 'node:assert/strict';
import test from 'node:test';
import { fitsStoryActivityPayload } from '@/entities/story-activity';
import { initialReporterState, interviewNotes, reporterNotes, reporterPayload, reporterReducer, savedPaper } from './steps';
import { doneScript, licenseScript, withJosa } from './script';

const run = (actions, from = initialReporterState) => actions.reduce(reporterReducer, from);
const toInterview = [{ type: 'next' }, { type: 'issuePass' }, { type: 'next' }, { type: 'pick', guest: 'dudu' }, { type: 'next' }];
const paper = {
  guestId: 'dudu', guestName: '두두', caption: '두두가 숲길을 걷는 모습', sectionLabel: '특별 인터뷰',
  interviews: [{ question: '왜 숲에 갔어?', answer: '친구를 찾으러 갔어.' }], thought: '두두는 용감해',
  editorComment: '질문이 아주 좋았어!', articleNumber: 2, articleLabel: '두 번째 기사',
};

test('기자증은 발급해야 다음으로 넘어가고, 인물을 골라야 인터뷰가 시작된다', () => {
  const pass = run([{ type: 'next' }, { type: 'next' }]);
  assert.equal(pass.screen, 'pass');
  const who = run([{ type: 'next' }], run([{ type: 'issuePass' }], pass));
  assert.equal(who.screen, 'who');
  assert.equal(run([{ type: 'next' }], who).screen, 'who');
  assert.equal(run(toInterview).screen, 'interview');
});

test('취재 노트 → 취재 마칠까 → 생각 한마디 순서로만 인터뷰를 끝낸다', () => {
  const interview = run(toInterview);
  assert.equal(run([{ type: 'finishInterview' }], interview).screen, 'interview');
  const finish = run([{ type: 'openNote' }, { type: 'writeArticle' }], interview);
  assert.equal(finish.overlay, 'finish');
  // 덮개가 떠 있는 동안 다른 행동은 무시한다.
  assert.equal(run([{ type: 'openHint' }], finish).overlay, 'finish');
  const thought = run([{ type: 'finishInterview' }], finish);
  assert.equal(thought.screen, 'thought');
  assert.equal(thought.overlay, null);
});

test('생각은 다듬어 넣고, 기사가 오면 신문 → 자격증 → 완료로 간다', () => {
  const thought = run([{ type: 'openNote' }, { type: 'writeArticle' }, { type: 'finishInterview' }], run(toInterview));
  const writing = run([{ type: 'keepThought', text: '  두두는 용감해 ' }], thought);
  assert.equal(writing.screen, 'writing');
  assert.equal(writing.thought, '두두는 용감해');
  assert.equal(run([{ type: 'backToInterview' }], writing).screen, 'interview');
  const done = run([{ type: 'generated' }, { type: 'next' }, { type: 'next' }], writing);
  assert.equal(done.screen, 'done');
});

test('저장한 신문을 다시 볼 때는 신문에서 멈춘다', () => {
  const saved = run([{ type: 'openSaved', guest: 'dudu', thought: '' }]);
  assert.equal(saved.screen, 'paper');
  assert.equal(run([{ type: 'next' }], saved).screen, 'paper');
});

test('취재 노트와 기사 메모는 빠진 대화(엉뚱한 말 · 도움 요청)를 넣지 않는다', () => {
  const turns = [
    { child: '왜 숲에 갔어?', buddy: '친구를 찾으러 갔어.', ignored: false },
    { child: '몰라', buddy: '천천히 생각해도 돼.', ignored: true },
    { child: '  ', buddy: '…', ignored: false },
  ];
  assert.deepEqual(interviewNotes(turns), [{ question: '왜 숲에 갔어?', answer: '친구를 찾으러 갔어.' }]);
  assert.deepEqual(reporterNotes(turns), ['질문: 왜 숲에 갔어?\n답: 친구를 찾으러 갔어.']);
});

test('저장 기록은 서버 activity_work 행과 세션을 가리키고 저장 크기 제한 안에 든다', () => {
  const state = { ...run(toInterview), thought: '두두는 용감해' };
  const work = { id: 'w1', title: '두두의 숲속 모험', body: '본문', imageJobId: null, paper };
  const payload = reporterPayload(state, work, 'session-1');
  assert.equal(payload.scripted, false);
  assert.equal(payload.selection, 'dudu');
  assert.equal(payload.interviewee, '두두');
  assert.equal(payload.workId, 'w1');
  assert.equal(payload.sessionId, 'session-1');
  assert.ok(fitsStoryActivityPayload(payload));
});

test('지면이 없는 예전 기록은 신문으로 열지 않는다', () => {
  assert.equal(savedPaper({ title: 't', body: 'b', imageJobId: null }), null);
  assert.equal(savedPaper({ title: 't', body: 'b', imageJobId: null, paper }), paper);
});

test('자격증 칸 이름과 안내는 서버가 정한 몇 번째 기사 · 편집장 한마디를 쓴다', () => {
  const script = licenseScript('아름 기자', { title: '두두의 숲속 모험', ...paper });
  assert.deepEqual(script.fields[1], { label: '두 번째 기사', value: '두두의 숲속 모험' });
  assert.equal(script.guide, '질문이 아주 좋았어!');
  const fallback = licenseScript('아름 기자', { title: '두두', ...paper, editorComment: '' });
  assert.equal(fallback.guide, '아름 기자의 두 번째 기사가 자격증에 기록됐어!');
  assert.equal(withJosa('헨젤', '이', '가'), '헨젤이');
  assert.equal(doneScript.guide('아름 기자', 'saved'), '아름 기자의 신문이 서재에 저장됐어. 엄마 아빠에게도 보여 줄게!');
});
