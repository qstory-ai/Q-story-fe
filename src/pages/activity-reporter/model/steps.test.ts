// @ts-nocheck -- Node test runner.
import assert from 'node:assert/strict';
import test from 'node:test';
import { fitsStoryActivityPayload, parseReporterSummary } from '@/entities/story-activity';
import { readFileSync } from 'node:fs';
import {
  asInterviewQuestion, asThoughtSentence, initialReporterState, interviewNotes, notesToSummarize, noteKey, paperThoughtQuote, reporterNotes, reporterPayload, reporterReducer, savedPaper, summarizedNotes, thoughtCardMode,
} from './steps';
import { doneScript, guestArt, guestIntro, guestPortrait, interviewScript, licenseScript, topicArt, withJosa } from './script';

const run = (actions, from = initialReporterState) => actions.reduce(reporterReducer, from);
const toInterview = [{ type: 'next' }, { type: 'pickTopic', guest: 'dudu', angle: '신기한 깃발의 비밀' }];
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

test('취재거리 카드를 고르면 인물과 방향을 함께 들고 바로 인터뷰실로 간다', () => {
  const who = run([{ type: 'next' }]);
  const picked = run([{ type: 'pickTopic', guest: 'dudu', angle: ' 신기한 깃발의 비밀 ' }], who);
  assert.equal(picked.screen, 'interview');
  assert.equal(picked.guest, 'dudu');
  assert.equal(picked.angle, '신기한 깃발의 비밀');
  assert.equal(picked.opening, '');
  // 기획 카드의 첫 인사는 그대로 들고 인터뷰실로 간다(QA 12-03).
  assert.equal(run([{ type: 'pickTopic', guest: 'dudu', angle: '깃발', opening: ' 내가 양말로 깃발을 만들었잖아? ' }], who).opening, '내가 양말로 깃발을 만들었잖아?');
  // 인물 없이 고를 수 없고, 인터뷰 화면에서는 다시 고르지 않는다.
  assert.equal(run([{ type: 'pickTopic', guest: '', angle: '방향' }], who).screen, 'who');
  assert.equal(run([{ type: 'pickTopic', guest: 'dani', angle: '다른 방향' }], picked).guest, 'dudu');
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
  assert.equal(interviewScript.topicGreeting('신기한 깃발의 비밀', '아름 기자'),
    '안녕, 아름 기자님! 「신기한 깃발의 비밀」 이야기를 물어보러 왔구나.\n궁금한 건 뭐든 물어봐!');
  assert.equal(guestPortrait('SLEEP-SPK-DUDU')?.card, 'activity-reporter/guests/sleep-dudu-card.png');
  assert.equal(guestPortrait('HG-SPK-HANSEL')?.card, 'activity-reporter/guests/hg-hansel-card.png');
  assert.equal(guestPortrait('HG-SPK-WITCH')?.screen, 'activity-reporter/guests/hg-witch-screen.png');
  assert.equal(guestPortrait('HG-SPK-STEPMOTHER'), null);
  assert.equal(topicArt('hg-siblings'), 'activity-reporter/topics/hg-siblings.png');
  assert.equal(topicArt('unknown'), null);
  assert.equal(topicArt(undefined), null);
  assert.equal(guestArt('SLEEP-SPK-DANI'), 'activity-reporter/guests/sleep-dani.webp');
  assert.equal(guestArt('SLEEP-SPK-DAD'), null);
  assert.equal(doneScript.guide('아름 기자', 'saved'), '아름 기자의 신문이 서재에 저장됐어. 엄마 아빠에게도 보여 줄게!');
});

test('guest card intro prefers the server cast intro, then the local table, then the default line', () => {
  assert.equal(guestIntro({ id: 'SLEEP-SPK-DANI', intro: '서버 소개' }, '기본'), '서버 소개');
  assert.equal(guestIntro({ id: 'SLEEP-SPK-DANI', intro: '  ' }, '기본'), '곰돌이를 구하고 싶은 친구');
  assert.equal(guestIntro({ id: 'HG-SPK-GRETEL' }, '기본'), '두 열쇠로 오빠를 구한 동생');
  assert.equal(guestIntro({ id: 'NEW-SPK-ANY', intro: null }, '「새 책」 속 친구'), '「새 책」 속 친구');
});

test('every Figma guest portrait goes through the kid image pipeline', () => {
  // shared/ui 안쪽 파일은 import할 수 없어서 생성된 맵을 글로 읽는다.
  const map = readFileSync(new URL('../../../shared/ui/kid/kid-image-map.ts', import.meta.url), 'utf8');
  for (const id of ['SLEEP-SPK-DUDU', 'SLEEP-SPK-DANI', 'HG-SPK-HANSEL', 'HG-SPK-GRETEL', 'HG-SPK-FATHER', 'HG-SPK-WITCH']) {
    const portrait = guestPortrait(id);
    assert.ok(map.includes(`'${portrait.card}':`), portrait.card);
    assert.ok(map.includes(`'${portrait.screen}':`), portrait.screen);
  }
  for (const key of ['hg-father', 'hg-witch', 'hg-siblings']) {
    const art = topicArt(key);
    assert.ok(art && map.includes(`'${art}':`), key);
  }
});

test('note summaries attach by question and answer and are requested once', () => {
  const notes = [{ question: '그 양말은 누구 거야?', answer: '단이가 제일 아끼는 노란 양말이야!' }, { question: '왜?', answer: '' }];
  assert.deepEqual(notesToSummarize(notes, new Set()), [notes[0]]);
  assert.deepEqual(notesToSummarize(notes, new Set([noteKey(notes[0])])), []);
  const lines = summarizedNotes(notes, { [noteKey(notes[0])]: '단이가 아끼는 노란 양말이다' });
  assert.equal(lines[0].summary, '단이가 아끼는 노란 양말이다');
  assert.equal(lines[1].summary, undefined);
  // 답이 바뀌면(질문 고쳐 다시 묻기) 예전 요약을 쓰지 않는다.
  assert.equal(summarizedNotes([{ ...notes[0], answer: '다른 답' }], { [noteKey(notes[0])]: '예전 요약' })[0].summary, undefined);
});

test('summary response is used only when the server really summarized it', () => {
  assert.equal(parseReporterSummary({ summary: ' 아까 장갑을 기둥에 끼우자고 했지? ', summarized: true, version: 'REPORTER_SUMMARY_V1' }), '아까 장갑을 기둥에 끼우자고 했지?');
  assert.equal(parseReporterSummary({ summary: '노란 양말이야', summarized: false, version: 'REPORTER_SUMMARY_V1' }), null);
  assert.equal(parseReporterSummary({ summary: '요약', summarized: true, version: 'OTHER' }), null);
  assert.equal(parseReporterSummary({ summary: '', summarized: true, version: 'REPORTER_SUMMARY_V1' }), null);
});

test('thought card shows the Q-dol recap, waits for it, or falls back to the editable field', () => {
  assert.equal(thoughtCardMode(false, null), 'none');
  assert.equal(thoughtCardMode(true, null), 'input');
  assert.equal(thoughtCardMode(true, { source: '장갑', status: 'loading', text: '' }), 'loading');
  assert.equal(thoughtCardMode(true, { source: '장갑', status: 'ready', text: '아까 장갑 이야기 했지?' }), 'recap');
  assert.equal(thoughtCardMode(true, { source: '장갑', status: 'manual', text: '아까 장갑 이야기 했지?' }), 'input');
});

test('받아 적은 인터뷰 질문은 마침표를 빼고 물음표로 끝낸다', () => {
  assert.equal(asInterviewQuestion('두두야. 깃발은 왜 만들었어.'), '두두야 깃발은 왜 만들었어?');
  assert.equal(asInterviewQuestion('  밤에 무서웠어  '), '밤에 무서웠어?');
  assert.equal(asInterviewQuestion('정말 멋지다!'), '정말 멋지다!');
  assert.equal(asInterviewQuestion('왜 그랬어?'), '왜 그랬어?');
  assert.equal(asInterviewQuestion(' . '), '');
});

test('기자의 생각 한마디: 서버가 전하는 말로 다듬은 글은 그대로, 예전 원문은 따옴표로 싣는다', () => {
  assert.equal(paperThoughtQuote(' 기자님은 그레텔이 참 용감하다고 했어요. '), '기자님은 그레텔이 참 용감하다고 했어요.');
  assert.equal(paperThoughtQuote('그레텔은 참 용감해.'), '“그레텔은 참 용감해.”');
  assert.equal(paperThoughtQuote('  '), '');
});

test('받아 적은 기자의 생각은 말을 쉰 자리의 마침표만 뺀다(QA 12-14)', () => {
  assert.equal(asThoughtSentence('그레텔은 참. 용감하고 멋있는 아이인 거 같애.'), '그레텔은 참 용감하고 멋있는 아이인 거 같애.');
  assert.equal(asThoughtSentence('헨젤은. 용감하고. 착해'), '헨젤은 용감하고 착해.');
  assert.equal(asThoughtSentence('재밌었어. 또 하고 싶어.'), '재밌었어. 또 하고 싶어.');
  assert.equal(asThoughtSentence('마녀가 무서웠어요!'), '마녀가 무서웠어요!');
  assert.equal(asThoughtSentence('  '), '');
});
