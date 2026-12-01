// @ts-nocheck -- Node test runner.
import assert from 'node:assert/strict';
import test from 'node:test';
import { fitsStoryActivityPayload } from '@/entities/story-activity';
import { initialReporterState, interviewNotes, reporterNotes, reporterPayload, reporterReducer, savedPaper } from './steps';
import { doneScript, guestArt, guestScene, interviewScript, licenseScript, withJosa } from './script';

const run = (actions, from = initialReporterState) => actions.reduce(reporterReducer, from);
const toInterview = [{ type: 'next' }, { type: 'pick', guest: 'dudu' }, { type: 'next' }];
const finishInterview = [{ type: 'openNote' }, { type: 'writeArticle' }, { type: 'finishInterview' }];
const paper = {
  guestId: 'dudu', guestName: '두두', caption: '두두가 숲길을 걷는 모습', sectionLabel: '특별 인터뷰',
  interviews: [{ question: '왜 숲에 갔어?', answer: '친구를 찾으러 갔어.' }], thought: '두두는 용감해',
  editorComment: '질문이 아주 좋았어!', articleNumber: 2, articleLabel: '두 번째 기사',
};

test('취재 요청 다음은 바로 인물 고르기이고, 인물을 골라야 인터뷰가 시작된다', () => {
  const who = run([{ type: 'next' }]);
  assert.equal(who.screen, 'who');
  assert.equal(run([{ type: 'next' }], who).screen, 'who');
  assert.equal(run(toInterview).screen, 'interview');
});

test('기자증은 인터뷰를 마친 뒤에 나오고, 발급해야 생각 한마디로 넘어간다', () => {
  const pass = run(finishInterview, run(toInterview));
  assert.equal(pass.screen, 'pass');
  assert.equal(run([{ type: 'next' }], pass).screen, 'pass');
  const issued = run([{ type: 'issuePass' }], pass);
  assert.equal(issued.passIssued, true);
  assert.equal(run([{ type: 'next' }], issued).screen, 'thought');
});

test('처음 찍은 사진으로 바로 발급하고, 다시 찍기 전까지 그 사진이 자격증까지 간다', () => {
  const pass = run(finishInterview, run(toInterview));
  // 빈 사진은 무시한다(카메라 영상이 아직 없을 때).
  assert.equal(run([{ type: 'photo', uri: '' }], pass).passIssued, false);
  const first = run([{ type: 'photo', uri: 'data:first' }], pass);
  assert.equal(first.passIssued, true);
  assert.equal(first.photo, 'data:first');

  // 다시 찍는 동안에는 앞 사진을 지우지 않고, 새로 찍기 전에는 다음으로 넘어가지 않는다.
  const retaking = run([{ type: 'retakePhoto' }], first);
  assert.equal(retaking.retaking, true);
  assert.equal(retaking.photo, 'data:first');
  assert.equal(run([{ type: 'next' }], retaking).screen, 'pass');
  const second = run([{ type: 'photo', uri: 'data:second' }], retaking);
  assert.equal(second.retaking, false);
  assert.equal(second.photo, 'data:second');

  const license = run([{ type: 'next' }, { type: 'keepThought', text: '' }, { type: 'generated' }, { type: 'next' }], second);
  assert.equal(license.screen, 'license');
  assert.equal(license.photo, 'data:second');
  // 사진은 서재 저장 기록에 넣지 않는다.
  assert.equal(JSON.stringify(reporterPayload(license, null, 's1')).includes('data:second'), false);
});

test('카메라를 못 쓰면 사진 없이 발급하고, 다시 찍다 실패하면 앞 사진을 그대로 쓴다', () => {
  const pass = run(finishInterview, run(toInterview));
  const noPhoto = run([{ type: 'issuePass' }], pass);
  assert.equal(noPhoto.passIssued, true);
  assert.equal(noPhoto.photo, '');
  const kept = run([{ type: 'photo', uri: 'data:first' }, { type: 'retakePhoto' }, { type: 'issuePass' }], pass);
  assert.equal(kept.retaking, false);
  assert.equal(kept.photo, 'data:first');
  assert.equal(run([{ type: 'next' }], kept).screen, 'thought');
});

test('취재 노트 → 취재 마칠까 → 기자증 순서로만 인터뷰를 끝낸다', () => {
  const interview = run(toInterview);
  assert.equal(run([{ type: 'finishInterview' }], interview).screen, 'interview');
  const finish = run([{ type: 'openNote' }, { type: 'writeArticle' }], interview);
  assert.equal(finish.overlay, 'finish');
  // 덮개가 떠 있는 동안 다른 행동은 무시한다.
  assert.equal(run([{ type: 'openHint' }], finish).overlay, 'finish');
  const pass = run([{ type: 'finishInterview' }], finish);
  assert.equal(pass.screen, 'pass');
  assert.equal(pass.overlay, null);
});

test('생각은 다듬어 넣고, 기사가 오면 신문 → 자격증 → 완료로 간다', () => {
  const thought = run([...finishInterview, { type: 'issuePass' }, { type: 'next' }], run(toInterview));
  assert.equal(thought.screen, 'thought');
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
  assert.equal(interviewScript.greeting('단이', '아름 기자'), '안녕, 아름 기자님!\n궁금한 건 뭐든 물어봐!');
  assert.equal(guestScene('SLEEP-SPK-DUDU')?.description, '밤새 깃발을 만든 로봇 친구');
  assert.equal(guestScene('HG-SPK-HANSEL'), null);
  assert.equal(guestArt('SLEEP-SPK-DANI'), 'activity-reporter/guests/sleep-dani.webp');
  assert.equal(guestArt('SLEEP-SPK-DAD'), null);
  assert.equal(doneScript.guide('아름 기자', 'saved'), '아름 기자의 신문이 서재에 저장됐어. 엄마 아빠에게도 보여 줄게!');
});
