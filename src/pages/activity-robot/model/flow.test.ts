// @ts-nocheck -- Node test runner.
import assert from 'node:assert/strict';
import test from 'node:test';
import { activityPath, blueprintRows, canSpeak, createRobotState, firstEmptyQuestion, generatingRows, generatingStep, isNoteComplete, moreTalkPrompt, noteItems, robotAnswers, robotHistory, robotPayload, robotReducer } from './flow';
import { QUESTIONS, robotDesigner, certificateFields } from './script';
import { fitsStoryActivityPayload } from '@/entities/story-activity';
const run = (actions, from = createRobotState()) => actions.reduce(robotReducer, from);
const say = text => [{ type: 'type' }, { type: 'edit', text }, { type: 'submit' }, { type: 'reply', text: '네 생각을 들었어.' }];
const complete = () => run([{ type: 'start' }, ...say('네모 머리에 초록 날개'), { type: 'nextQuestion' }, ...say('꽃에 물을 줘'), { type: 'nextQuestion' }, ...say('꽃이 목말라 보여서'), { type: 'nextQuestion' }]);
test('entry selection preserves the lesson context', () => {
  const picked = run([{ type: 'select', id: 'author' }], createRobotState('pick'));
  assert.equal(picked.selected, 'author');
  assert.equal(activityPath('SLEEP', 'author', '?lessonId=l'), '/stories/SLEEP/activities/author?lessonId=l');
});
test('recording and recognition never manufacture an answer or advance before confirmation and reply', () => {
  let state = run([{ type: 'start' }, { type: 'request-mic' }, { type: 'listening' }, { type: 'transcribing' }, { type: 'transcribed', text: ' 네모 머리 ' }]);
  assert.equal(state.stage, 'heard'); assert.equal(state.draft, '네모 머리'); assert.deepEqual(robotAnswers(state), ['', '', '']);
  state = robotReducer(state, { type: 'submit' });
  assert.equal(state.stage, 'thinking'); assert.equal(isNoteComplete(state), false);
  state = robotReducer(state, { type: 'reply', text: '네모 모양 머리구나!' });
  assert.equal(robotAnswers(state)[0], '네모 머리'); assert.equal(state.turns[0].inputMode, 'VOICE');
});
test('failed requests retain the confirmed text and accept only one retry reply', () => {
  let state = run([{ type: 'start' }, ...say('팔이 여섯 개').slice(0, 3), { type: 'failure', text: '잠시 뒤 다시 보내 줘' }]);
  assert.equal(state.draft, '팔이 여섯 개'); assert.equal(state.turns.length, 0);
  state = run([{ type: 'submit' }, { type: 'reply', text: '여섯 팔을 생각했구나!' }, { type: 'reply', text: '중복' }], state);
  assert.equal(state.turns.length, 1);
});
test('pause and note cancellation ignore late recognition and model replies', () => {
  const pending = run([{ type: 'start' }, ...say('달 모양').slice(0, 3)]);
  for (const actions of [[{ type: 'pause' }, { type: 'resume' }], [{ type: 'openNote' }, { type: 'closeNote' }]]) {
    const state = run([...actions, { type: 'reply', text: '취소된 답' }], pending);
    assert.equal(state.turns.length, 0); assert.equal(state.draft, '달 모양');
  }
  const stopped = run([{ type: 'start' }, { type: 'request-mic' }, { type: 'listening' }, { type: 'pause' }, { type: 'resume' }, { type: 'transcribed', text: '늦은 말' }]);
  assert.equal(stopped.stage, 'ask'); assert.equal(stopped.draft, '');
});
test('notes, worksheet and saved payload use actual answers for all three topics', () => {
  const state = complete(); assert.equal(state.stage, 'review'); assert.equal(isNoteComplete(state), true);
  assert.deepEqual(blueprintRows(state).map(row => row.status), ['done', 'done', 'done']);
  const payload = robotPayload(state, '민서 박사');
  assert.equal(payload.scripted, false); assert.equal(payload.robotName, '민서 박사의 로봇');
  assert.deepEqual(payload.answers.map(item => item.answer), ['네모 머리에 초록 날개', '꽃에 물을 줘', '꽃이 목말라 보여서']);
  assert.equal(run([{ type: 'build' }, { type: 'sheetDone' }, { type: 'keep' }, { type: 'receive' }], state).stage, 'done');
  assert.equal('theme' in payload, false);
  // 집 짓기는 리포트가 이름을 바르게 적도록 테마와 활동 이름을 같이 남긴다(QA 12-18).
  const house = robotPayload(state, '아름 건축가', { robotName: '무지개 구름집', questions: QUESTIONS, theme: 'HOUSE' }, '나만의 집 꾸미기');
  assert.equal(house.theme, 'HOUSE'); assert.equal(house.activityTitle, '나만의 집 꾸미기');
});
test('more speech and corrections update only the selected topic', () => {
  let state = complete();
  state = run([{ type: 'editQuestion', question: 0 }, ...say('세모 머리'), { type: 'nextQuestion' }], state);
  assert.equal(state.stage, 'review'); assert.deepEqual(robotAnswers(state), ['세모 머리', '꽃에 물을 줘', '꽃이 목말라 보여서']);
  state = run([{ type: 'editQuestion', question: 0 }, ...say('별 모양'), ...say('파란색')], state);
  assert.equal(robotAnswers(state)[0], '별 모양\n파란색');
  assert.ok(robotHistory(state).some(turn => turn.text === '별 모양'));
});
test('help, safety redirects and closing phrases are not saved as robot designs', () => {
  for (const signal of [{ asksForHelp: true }, { wantsToEnd: true }, { redirected: true }]) {
    const state = run([{ type: 'start' }, ...say('도와줘').slice(0, 3), { type: 'reply', text: '함께 생각해 보자.', ...signal }]);
    assert.deepEqual(robotAnswers(state), ['', '', '']); assert.equal(isNoteComplete(state), false);
    assert.equal(robotReducer({ ...state, stage: 'review' }, { type: 'build' }).stage, 'review');
  }
});
test('topic conversation can continue while individual input and history stay bounded', () => {
  let state = run([{ type: 'start' }]);
  for (let topic = 0; topic < 3; topic++) {
    state = { ...state, stage: 'ask', question: topic };
    for (let turn = 0; turn < 3; turn++) state = run(say('한'.repeat(500)), state);
    assert.equal(canSpeak(state), true);
  }
  assert.equal(state.turns[0].child.length, 240);
  assert.ok(robotHistory(state).length <= 12); assert.equal(fitsStoryActivityPayload(robotPayload(state, '민서 박사')), true);
  assert.equal(noteItems(state).length, 3);
});
test('all designer labels follow the child or group and never invent a name', () => {
  assert.equal(robotDesigner(' 민서 '), '민서 박사'); assert.equal(robotDesigner('민서', true), '우리'); assert.equal(robotDesigner(null), '나');
  assert.equal(certificateFields('하늘 박사')[0].value, '하늘 박사');
});

// 한 칸만 채우고 만들면 설계도의 하는 일과 이유가 비었다(QA 12-23). 빈 칸이 남으면 그 칸부터 말하게 한다.
test('a child fills every topic before building', () => {
  const state = run([{ type: 'start' }, { type: 'question', text: '어떤 로봇 친구를 상상했어?' }, ...say('파란 팔로 장난감을 꺼내 줘. 내가 작아서 그래.'), { type: 'stop' }, { type: 'build' }]);
  assert.equal(state.stage, 'review');
  assert.equal(firstEmptyQuestion(state), 1);
  const asking = robotReducer(state, { type: 'editQuestion', question: firstEmptyQuestion(state) });
  assert.equal(asking.stage, 'ask'); assert.equal(asking.question, 1);
  assert.equal(firstEmptyQuestion(complete()), -1);
});
test('ending the talk early still leaves empty topics to fill', () => {
  const ended = run([{ type: 'start' }, ...say('네모 머리').slice(0, 3), { type: 'reply', text: '좋아!' }, ...say('빨간 눈').slice(0, 3), { type: 'reply', text: '다음에 또 이야기하자.', wantsToEnd: true }, { type: 'nextQuestion' }]);
  assert.equal(ended.stage, 'review');
  assert.equal(robotReducer(ended, { type: 'build' }).stage, 'review');
  assert.equal(firstEmptyQuestion(ended), 1);
});
test('next topic clears the old live question and records only what was shown', () => {
  const state = run([{ type: 'start' }, { type: 'question', text: '무슨 모양이 떠올라?' }, ...say('별 모양'), { type: 'nextQuestion' }]);
  assert.equal(state.prompt, ''); assert.equal(state.promptRound, 1);
  const next = robotReducer(state, { type: 'question', text: '별 모양 친구와 무엇을 할까?' });
  assert.equal(robotHistory(next).at(-1).text, '별 모양 친구와 무엇을 할까?');
  const typing = robotReducer(next, { type: 'type' });
  assert.equal(robotReducer(typing, { type: 'question', text: '늦은 질문' }).prompt, next.prompt);
});

test('로봇 문구는 DB 값과 이야기 변수, 아이 이름으로 채운다', async () => {
  const { robotCopy, ACTIVITIES } = await import('./script');
  const base = robotCopy(null, { childName: '민서' });
  assert.equal(base.designer, '민서 박사');
  assert.equal(base.introText, '주인공의 옆에 있는 로봇 "로봇 친구"처럼 민서도 나만의 로봇을 만들어보고 싶지 않아?');
  assert.equal(robotCopy(null, { childName: '하준' }).introText.includes('하준이도'), true);
  const story = robotCopy({ COMMON: { vars: { buddy: '두두', hero: '단이' } }, ROBOT: { sheetQuote: '나 대신 좀 자 줘!', noteTitle: 123, questions: [{ stepLabel: '모습' }] } }, { isGroup: true });
  assert.equal(story.designer, '우리');
  assert.equal(story.introText.startsWith('단이의 옆에 있는 로봇 "두두"처럼 친구들도'), true);
  assert.equal(story.sheetQuote, '나 대신 좀 자 줘!');
  assert.equal(story.noteTitle, '우리의 로봇 설계 노트');
  assert.equal(story.questions[0].stepLabel, '생김새');
  assert.equal(story.questions[2].topic, 'REASON');
  assert.equal(ACTIVITIES[0].description, '로봇 친구를 인터뷰하고\n나만의 신문을 만들어요');
});

test('more talk from the full design note adds to the current answer without a new question', () => {
  const full = complete();
  assert.equal(full.stage, 'review');
  const before = robotAnswers(full);
  let state = robotReducer(full, { type: 'moreTalk', prompt: '더 보태고 싶은 생각을 들려줘.' });
  assert.equal(state.stage, 'ask'); assert.equal(state.adding, true); assert.equal(state.prompt, '더 보태고 싶은 생각을 들려줘.');
  assert.equal(state.promptRound, full.promptRound);
  // 서버 질문이 늦게 와도 정해진 말을 덮지 않는다.
  state = robotReducer(state, { type: 'question', text: '새 질문' });
  assert.equal(state.prompt, '더 보태고 싶은 생각을 들려줘.');
  state = run([...say('밤에는 별빛도 내'), { type: 'nextQuestion' }], state);
  const after = robotAnswers(state);
  assert.equal(after[full.question], before[full.question] + '\n밤에는 별빛도 내');
  assert.deepEqual(after.filter((_, index) => index !== full.question), before.filter((_, index) => index !== full.question));
  assert.equal(state.stage, 'review'); assert.equal(state.adding, false);
  // 설계 노트를 보는 중이 아니면 더 말할래는 무시한다.
  assert.equal(robotReducer(createRobotState(), { type: 'moreTalk', prompt: 'x' }).stage, 'intro');
});

test('more talk prompt picks up the last thing said for the current question', () => {
  const copy = { moreTalkPrompt: '기본 문구' };
  const full = complete();
  assert.equal(moreTalkPrompt(full, copy), `"${robotAnswers(full)[full.question]}"라고 했지? 여기에 더 보태고 싶은 생각이 있으면 들려줘!`);
  const added = run([{ type: 'moreTalk', prompt: 'x' }, ...say('밤에는 별빛도 내!'), { type: 'nextQuestion' }], full);
  assert.equal(moreTalkPrompt(added, copy).startsWith('"밤에는 별빛도 내"라고'), true);
  const long = run([{ type: 'moreTalk', prompt: 'x' }, ...say('가'.repeat(40)), { type: 'nextQuestion' }], full);
  assert.equal(moreTalkPrompt(long, copy).startsWith(`"${'가'.repeat(30)}…"`), true);
  assert.equal(moreTalkPrompt(createRobotState(), copy), '기본 문구');
});
test('generating rows follow the real request and image stage', () => {
  const labels = ['설계 노트 정리', '로봇 그리기', '활동지 꾸미기'];
  const statuses = (requesting, stage) => generatingRows(labels, generatingStep(requesting, stage)).map(row => row.status);
  assert.deepEqual(statuses(true, null), ['doing', 'todo', 'todo']);
  assert.deepEqual(statuses(false, 'QUEUED'), ['doing', 'todo', 'todo']);
  assert.deepEqual(statuses(false, 'PROMPT'), ['doing', 'todo', 'todo']);
  assert.deepEqual(statuses(false, 'DRAWING'), ['done', 'doing', 'todo']);
  assert.deepEqual(statuses(false, 'SAVING'), ['done', 'done', 'doing']);
  assert.deepEqual(statuses(false, 'DONE'), ['done', 'done', 'done']);
  // 예전 서버는 stage가 없어 첫 칸에 머문다.
  assert.deepEqual(statuses(false, undefined), ['doing', 'todo', 'todo']);
});
test('robot copy carries story generating steps, hint and more talk text', async () => {
  const { robotCopy } = await import('./script');
  const base = robotCopy(null);
  assert.deepEqual(base.generatingSteps, ['설계 노트 정리', '로봇 그리기', '활동지 꾸미기']);
  assert.equal(base.questions[2].noteQuestion, '왜 그런 걸 했으면 해?');
  const story = robotCopy({ ROBOT: { generatingSteps: ['노트 모으기', '{buddy} 그리기', '꾸미기'], helpTitle: '{buddy}의 힌트', moreTalkPrompt: '더 들려줘!' }, COMMON: { vars: { buddy: '두두' } } });
  assert.deepEqual(story.generatingSteps, ['노트 모으기', '두두 그리기', '꾸미기']);
  assert.equal(story.helpTitle, '두두의 힌트'); assert.equal(story.moreTalkPrompt, '더 들려줘!');
  // 칸 수가 다르면 기본 세 칸을 쓴다.
  assert.equal(robotCopy({ ROBOT: { generatingSteps: ['하나'] } }).generatingSteps.length, 3);
});
test('헨젤과 그레텔 집 짓기는 ROBOT 문구와 theme HOUSE로 그림과 글을 바꾼다', async () => {
  const { robotCopy, robotCredential, pickActivities } = await import('./script');
  const { pickCopy } = await import('@/entities/story-activity');
  const content = {
    COMMON: { vars: { hero: '헨젤', buddy: '그레텔' } },
    ROBOT: { theme: 'HOUSE', designerNamed: '{name} 건축가', build: '집 짓기', certCardTitle: '꿈의 집 건축가 자격증', certWorkLabel: '지은 집' },
  };
  const copy = robotCopy(content, { childName: '아름' });
  assert.equal(copy.theme, 'HOUSE');
  assert.equal(copy.designer, '아름 건축가');
  assert.equal(copy.build, '집 짓기');
  const credential = robotCredential(undefined, copy.designer, '무지개 구름집', copy);
  assert.equal(credential.cardTitle, '꿈의 집 건축가 자격증');
  assert.deepEqual(credential.fields[1], { label: '지은 집', value: '무지개 구름집' });
  assert.equal(pickActivities(pickCopy(content)).find(card => card.id === 'robot').image, 'card-house.png');
  // theme이 없거나 모르는 값이면 로봇 그대로다.
  assert.equal(robotCopy({ ROBOT: { theme: 'CASTLE' } }).theme, 'ROBOT');
  assert.equal(pickActivities(pickCopy(null)).find(card => card.id === 'robot').image, 'card-robot.png');
});
test('말로 한 답을 서버가 다듬어 줬으면 그 글을 답으로 남긴다(QA 12-12)', () => {
  let state = run([{ type: 'start' }, { type: 'request-mic' }, { type: 'listening' }, { type: 'transcribing' }, { type: 'transcribed', text: '꽃에 물을 줘요' }, { type: 'submit' }]);
  state = robotReducer(state, { type: 'reply', text: '좋아!', childText: '꽃에 물을 줘요.' });
  assert.equal(robotAnswers(state)[0], '꽃에 물을 줘요.');
});
