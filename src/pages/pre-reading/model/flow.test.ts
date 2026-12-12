// @ts-nocheck -- Node 테스트 러너 타입은 번들에서 의도적으로 제외한다.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AFTER_SPEECH_MS, autoAdvanceMs, chatMessages, guideLine, guideLineKey, guideSpeakerFor, initialPreReadingState, MAX_PRE_READING_TURNS,
  preReadingHistory, preReadingPayload, preReadingReducer, shouldAutoSubmit, showsChatWindow,
  canAskPreReadingHelp, preReadingHelpStep, PRE_READING_HELP_LABEL,
} from './flow';
import { fitsStoryActivityPayload } from '@/entities/story-activity';
import { askLine } from './script';

const run = (actions, from = initialPreReadingState) => actions.reduce(
  (state, action) => preReadingReducer(state, typeof action === 'string' ? { type: action } : action), from);
const heard = () => run(['start', 'request-mic', 'listening', 'transcribing', { type: 'transcribed', text: '로봇도 잠을 자?' }]);
const replied = () => run(['submit', { type: 'reply', text: '로봇이 잠을 잘지 궁금하구나. 이 로봇은 어떤 친구일까?' }], heard());

test('시간이 지나도 실제 인식·응답을 대신 만들어 내지 않는다', () => {
  for (const stage of ['requesting', 'listening', 'transcribing', 'heard', 'thinking']) {
    assert.equal(autoAdvanceMs(stage), null);
    const state = run(['tick', 'tick'], { ...initialPreReadingState, stage });
    assert.equal(state.stage, stage);
    assert.equal(state.turns.length, 0);
    assert.ok(!chatMessages(state).some(message => /헤엄|궁금했구나/.test(message.text)));
  }
});

test('실제로 인식한 문장을 보여 주고 전송 확인 후 받은 응답만 대화와 저장 내용에 넣는다', () => {
  const state = heard();
  assert.equal(state.stage, 'heard');
  assert.equal(state.inputMode, 'VOICE');
  assert.equal(chatMessages(state)[0].text, '로봇도 잠을 자?');
  assert.equal(preReadingPayload(state).turns.length, 0);
  const result = replied();
  assert.equal(result.stage, 'reply');
  assert.equal(result.turns.length, 1);
  assert.deepEqual(chatMessages(result).map(message => message.text), [state.draft, result.turns[0].buddy]);
  assert.equal(preReadingPayload(result).scripted, false);
});

test('인식한 말 수정과 직접 입력은 실제 수정 문장으로 전송·저장한다', () => {
  const state = run([{ type: 'edit', text: '두두가 대신 잘 수 있을까?' }, 'submit', { type: 'reply', text: '두두가 어떻게 할지 같이 생각해 보자.' }], heard());
  assert.equal(state.turns[0].child, '두두가 대신 잘 수 있을까?');
  assert.equal(state.turns[0].inputMode, 'TEXT');
  const empty = run(['start', 'type', 'submit']);
  assert.equal(empty.stage, 'heard', '빈 문장은 전송하지 않는다');
});

test('무음과 실패는 예시 발화를 넣지 않고, 응답 실패 재시도는 같은 아이 말을 유지한다', () => {
  const empty = run(['start', 'request-mic', 'listening', 'transcribing', { type: 'transcribed', text: '  ' }]);
  assert.equal(empty.stage, 'error');
  assert.equal(empty.draft, '');
  assert.deepEqual(empty.turns, []);
  const error = run(['submit', { type: 'failure', text: '잠시 뒤 다시 보내 줘.' }], heard());
  assert.equal(error.draft, '로봇도 잠을 자?');
  const result = run(['submit', { type: 'reply', text: '로봇은 사람과 다르게 쉴 수도 있겠네.' }], error);
  assert.equal(result.turns.length, 1);
});

test('중지·일시정지 뒤 늦게 도착한 결과가 활동을 되돌리거나 대화를 추가하지 않는다', () => {
  const thinking = run(['submit'], heard());
  const closed = run(['stop', { type: 'reply', text: '늦은 답' }], thinking);
  assert.equal(closed.stage, 'closing1');
  assert.equal(closed.turns.length, 0);
  const paused = run(['pause', { type: 'reply', text: '늦은 답' }], thinking);
  assert.equal(paused.paused, true);
  assert.equal(paused.stage, 'heard');
  assert.equal(paused.draft, thinking.draft);
  assert.equal(run(['resume'], paused).turns.length, 0);
});

test('다음 응답에는 이전 실제 대화만 보내고 새 발화는 중복하지 않는다', () => {
  const first = replied();
  const second = run(['type', { type: 'edit', text: '나는 로봇이 쉬면 좋겠어' }], first);
  const history = preReadingHistory(second, '이 표지로 어떤 이야기를 상상했어?');
  assert.deepEqual(history.map(turn => turn.text), ['이 표지로 어떤 이야기를 상상했어?', first.turns[0].child, first.turns[0].buddy]);
  assert.equal(second.draft, '나는 로봇이 쉬면 좋겠어');
});

test('최대 길이 대화도 저장 한도에 들어가며 한도 이후에는 새 녹음을 열지 않는다', () => {
  const state = { ...initialPreReadingState, stage: 'reply', turns: Array.from({ length: MAX_PRE_READING_TURNS }, () => ({
    child: '가'.repeat(240), buddy: '나'.repeat(160), inputMode: 'VOICE',
  })) };
  assert.equal(fitsStoryActivityPayload(preReadingPayload(state)), true);
  assert.equal(run(['request-mic'], state).stage, 'reply');
  assert.equal(run(['type'], state).stage, 'reply');
  assert.equal(preReadingHistory(state, '질문').length, 12);
});

test('안내와 마무리만 자동 진행하고 이름을 바르게 부른다', () => {
  assert.equal(run(['start', 'tick']).stage, 'prompt');
  assert.equal(run(['stop', 'next', 'next'], replied()).stage, 'done');
  assert.equal(askLine('하윤'), '표지를 보니 하윤아, 앞으로\n어떤 이야기가 전개될 것 같아?');
  assert.equal(askLine('민서'), '표지를 보니 민서야, 앞으로\n어떤 이야기가 전개될 것 같아?');
});

test('책을 읽고 싶다는 실제 응답 신호를 받으면 새 대화 대신 마무리를 안내한다', () => {
  const result = run(['submit', { type: 'reply', text: '좋아, 이제 책을 읽어 보자!', wantsToEnd: true }], heard());
  assert.equal(result.wantsToEnd, true);
  assert.equal(run(['request-mic', 'type'], result).stage, 'reply');
  assert.equal(run(['stop'], result).stage, 'closing1');
});

test('generated cover questions stay with the actual turn and late responses cannot replace a draft', () => {
  let state = run(['start', { type: 'question', text: '이 표지에서 어떤 모험이 떠올라?' }, 'type', { type: 'edit', text: '달 여행' }]);
  state = preReadingReducer(state, { type: 'question', text: '늦게 온 질문' });
  assert.equal(state.question, '이 표지에서 어떤 모험이 떠올라?');
  state = run(['submit', { type: 'reply', text: '달로 가는 모험을 상상했구나.' }], state);
  assert.equal(preReadingPayload(state).turns[0].question, state.question);
  assert.deepEqual(preReadingHistory(state, state.question).map(x => x.text), [state.question, '달 여행', '달로 가는 모험을 상상했구나.']);
});

test('the first generated question is sent exactly once', () => {
  const state = run(['start', { type: 'question', text: '어떤 모험을 상상했어?' }]);
  assert.deepEqual(preReadingHistory(state, state.question), [{ role: 'CHARACTER', text: state.question }]);
});

test('말로 한 대답은 받아 적자마자 보낼 차례가 되고 글로 쓸 때는 아이가 보낸다', () => {
  assert.equal(shouldAutoSubmit(heard()), true);
  assert.equal(shouldAutoSubmit({ ...heard(), paused: true }), false);
  const typing = run(['type', { type: 'edit', text: '로봇은 꿈을 꿀까?' }], run(['start']));
  assert.equal(typing.inputMode, 'TEXT');
  assert.equal(shouldAutoSubmit(typing), false);
  // 보내기에 실패하면 error로 가서 다시 자동으로 보내지 않는다(아이가 고쳐 보내거나 다시 말한다).
  const failed = run(['submit', { type: 'failure', text: '답을 준비하지 못했어.' }], heard());
  assert.equal(failed.stage, 'error');
  assert.equal(shouldAutoSubmit(failed), false);
});

test('대화를 시작한 뒤 다시 말하기는 표지 장면으로 돌아가지 않고 대화창 안에서 듣는다', () => {
  const first = run(['start', 'request-mic', 'listening']);
  assert.equal(showsChatWindow(first), false);
  const again = run(['request-mic', 'listening'], replied());
  assert.equal(again.stage, 'listening');
  assert.equal(showsChatWindow(again), true);
  assert.equal(run(['request-mic'], replied()).stage, 'requesting');
  assert.equal(showsChatWindow(run(['request-mic'], replied())), true);
  // 대화창에서 듣다가 멈추면 앞 답 화면으로 돌아간다.
  const paused = run(['pause'], again);
  assert.equal(paused.stage, 'reply');
  assert.equal(showsChatWindow(paused), true);
});

test('마무리 줄은 큐돌이가 읽는 동안 기다리고, 다 읽으면 짧게 쉬고 넘어간다', () => {
  for (const stage of ['closing1', 'closing2']) {
    assert.equal(autoAdvanceMs(stage, { speaking: true }), null);
    assert.equal(autoAdvanceMs(stage, { finished: true }), AFTER_SPEECH_MS);
    assert.ok(autoAdvanceMs(stage) > AFTER_SPEECH_MS);
  }
  // 표지 질문 장면은 목소리와 상관없이 원래 시간대로 넘어간다.
  assert.equal(autoAdvanceMs('ask', { speaking: true }), autoAdvanceMs('ask'));
});

test('큐돌이는 시작 안내, 표지 질문, 마무리 두 줄, 완료 안내를 읽고 대화 중에는 읽지 않는다', () => {
  const copy = { introGuide: '표지를 보고 어떤 이야기가 펼쳐질지 상상해 볼까요?', closing1: '동화 속에서는\n어떤 이야기가 펼쳐질까?', closing2: '한 번 만나러 가보자!', doneGuide: '상상한 이야기가 맞는지 책에서 확인해 볼까요?' };
  const question = '로봇 뒤로 달이 떠 있는데, 둘은 밤에 어디로 가고 있는 걸까?';
  assert.equal(guideLine('intro', copy, question), copy.introGuide);
  assert.equal(guideLine('ask', copy, question), question);
  assert.equal(guideLine('prompt', copy, question), question);
  assert.equal(guideLine('closing1', copy, question), '동화 속에서는 어떤 이야기가 펼쳐질까?');
  assert.equal(guideLine('closing2', copy, question), copy.closing2);
  assert.equal(guideLine('done', copy, question), copy.doneGuide);
  for (const stage of ['listening', 'thinking', 'reply']) assert.equal(guideLine(stage, copy, question), '');
  // 시작과 완료 안내는 글이 같아도 따로 읽고, 표지 질문은 ask와 prompt에서 한 번만 읽는다.
  assert.notEqual(guideLineKey('intro', copy.introGuide), guideLineKey('done', copy.doneGuide));
  assert.equal(guideLineKey('ask', question), guideLineKey('prompt', question));
});

test('서버 목소리가 오기 전에는 이야기의 큐돌이 캐스트로 읽는다', () => {
  assert.equal(guideSpeakerFor('SLEEP'), 'SLEEP-SPK-GUIDE');
  assert.equal(guideSpeakerFor('HG'), 'HG-SPK-GUIDE');
  assert.equal(guideSpeakerFor('OTHER'), null);
  assert.equal(guideSpeakerFor(undefined), null);
});

test('도와줘는 질문을 볼 때와 답을 받은 뒤 누를 수 있고 아이 말풍선으로 남는다(QA 12-11)', () => {
  const asking = run(['start', { type: 'question', text: '표지를 보니 어떤 기분이 들어?' }]);
  assert.equal(canAskPreReadingHelp(asking), true);
  const thinking = run(['help'], asking);
  assert.equal(thinking.stage, 'thinking');
  assert.equal(thinking.draft, PRE_READING_HELP_LABEL);
  assert.equal(thinking.chatOpen, true);
  assert.equal(canAskPreReadingHelp(thinking), false);
  assert.equal(run(['help'], thinking), thinking);
  const replied = run([{ type: 'reply', text: '하늘색 배가 보이지? 너는 기분이 어때?' }], thinking);
  assert.equal(replied.turns.at(-1).child, PRE_READING_HELP_LABEL);
  assert.equal(preReadingHelpStep(replied), 2);
  assert.equal(canAskPreReadingHelp(replied), true);
  // 도와줘 말은 다음 요청의 대화 기록에 아이 말로 들어간다. 서버는 이 말을 답으로 치지 않는다.
  assert.deepEqual(preReadingHistory(replied, replied.question).map(turn => turn.text),
    ['표지를 보니 어떤 기분이 들어?', '도와줘', '하늘색 배가 보이지? 너는 기분이 어때?']);
  assert.equal(canAskPreReadingHelp({ ...replied, wantsToEnd: true }), false);
});

test('말로 한 답을 서버가 다듬어 줬으면 말풍선에 그 글을 쓴다(QA 12-12)', () => {
  const state = run(['submit', { type: 'reply', text: '궁금하구나.', childText: '로봇도 잠을 자?' }],
    run(['start', 'request-mic', 'listening', 'transcribing', { type: 'transcribed', text: '로봇도 잠을자' }]));
  assert.equal(state.turns.at(-1).child, '로봇도 잠을 자?');
});
