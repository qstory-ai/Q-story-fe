// @ts-nocheck -- Node 테스트 러너 타입은 Expo 번들에서 의도적으로 제외한다.
import assert from 'node:assert/strict';
import test from 'node:test';

import { legacyHanselGretelStoryPackage as storyPackage } from '@/test-fixtures/hansel-gretel-legacy/manifest';

import {
  CLASS_RESULT_DEFAULT,
  askedQuestionGroups,
  depthLabelOf,
  previewExchanges,
  childReplyPairs,
  childTalkLine,
  childTalkStats,
  classSceneRows,
  evidenceTurns,
  formatSpokenSeconds,
  groupExchanges,
  hasChildLines,
  reportTalk,
  sceneTitleOf,
  inputTags,
  readAgainChoice,
  readRangeLabel,
  sceneDialogue,
  skippedInviteScenes,
  storyChanges,
} from './session-report';

const turns = [
  { seq: 1, occurredAt: '', sceneId: 'HG-F04', role: 'CHARACTER', text: '저 새를 보니 궁금한 게 있어?', fixed: true, visualId: 'white-bird-leads' },
  { seq: 2, occurredAt: '', sceneId: 'HG-F04', role: 'CHILD', text: '새는 어디 가?', inputMode: 'VOICE', speaker: 'UNVERIFIED', transcriptEdited: false, visualId: 'white-bird-leads' },
  { seq: 3, occurredAt: '', sceneId: 'HG-F04', role: 'CHARACTER', text: '나도 몰라. 같이 지켜볼까?', replyKind: 'ANSWER' },
  { seq: 4, occurredAt: '', sceneId: 'HG-F04', role: 'CHILD', text: '응 보자', inputMode: 'VOICE', transcriptEdited: true },
  { seq: 5, occurredAt: '', sceneId: 'HG-F04', role: 'SYSTEM', event: 'ACTION_CONFIRMED', familyId: 'A_OBSERVE_BIRD', viaSuggestion: false },
  { seq: 6, occurredAt: '', sceneId: 'HG-F05', role: 'CHARACTER', text: '우린 이 집에 처음 왔어.', fixed: true },
  { seq: 7, occurredAt: '', sceneId: 'HG-F05', role: 'SYSTEM', event: 'INVITE_SKIPPED' },
  { seq: 8, occurredAt: '', sceneId: 'HG-F07', role: 'SYSTEM', event: 'ACTION_CONFIRMED', familyId: 'C_WAIT_FOR_WITCH_TURN', viaSuggestion: true, suggestionLabel: '등 돌릴 때 기다리기' },
];

test('exchanges keep the actual words: line before, the child line, and the reply', () => {
  const exchanges = groupExchanges(storyPackage, turns);
  assert.equal(exchanges.length, 1, 'scenes where the child said nothing are left out');
  const [bird] = exchanges;
  assert.equal(bird.sceneId, 'HG-F04');
  assert.deepEqual(bird.lead.map((turn) => turn.seq), [1, 2, 3]);
  assert.deepEqual(bird.rest.map((turn) => turn.seq), [4, 5]);
  assert.equal(bird.visualId, 'white-bird-leads');
  assert.equal(bird.sceneTitle, '자꾸 돌아보는 새');
});

test('story changes come from confirmed actions and keep the example-picked mark', () => {
  const changes = storyChanges(storyPackage, turns, []);
  assert.deepEqual(changes.map((change) => change.familyId), ['A_OBSERVE_BIRD', 'C_WAIT_FOR_WITCH_TURN']);
  assert.equal(changes[1].viaSuggestion, true);
  assert.equal(changes[1].suggestionLabel, '등 돌릴 때 기다리기');
  assert.ok(changes[0].summary);
  assert.ok(changes[0].resultVisualId);
});

test('old records without turns fall back to saved outcomes', () => {
  const changes = storyChanges(storyPackage, [], [
    { anchorId: 'HG-Q-C', childRelevantMeaning: '도움 예시를 골랐어요', route: 'DIRECT_ACTION', responseText: '', actionFamilyId: 'C_DISTRACT_AND_TAKE_KEYS', viaSuggestion: true },
  ]);
  assert.equal(changes.length, 1);
  assert.equal(changes[0].sceneId, 'HG-F07');
  assert.equal(changes[0].viaSuggestion, true);
});

test('input tags say how the words came in', () => {
  assert.deepEqual(inputTags(turns[1]), ['음성 인식 문장']);
  assert.deepEqual(inputTags(turns[3]), ['음성 인식 문장', '고쳐 씀']);
  assert.deepEqual(inputTags({ ...turns[1], speaker: 'GUARDIAN_PROXY', inputMode: 'TEXT' }), ['보호자가 대신 입력', '글로 입력']);
  assert.deepEqual(inputTags(turns[0]), []);
});

test('read range reads like the report sentence', () => {
  assert.equal(readRangeLabel(storyPackage, 'HG-F01', 'HG-F10', 'COMPLETED'), '1~10화 끝까지 읽음');
  assert.equal(readRangeLabel(storyPackage, 'HG-F01', 'HG-F06', 'EXITED'), '1~6화까지 읽고 멈춤');
});

test('class rows keep the conversation in turn order and say what happened per scene', () => {
  const rows = classSceneRows(storyPackage, turns);
  assert.equal(rows[0].sceneId, 'HG-F04');
  assert.deepEqual(
    rows[0].lines.map((line) => [line.who, line.text]),
    [
      ['CHILD', '새는 어디 가?'],
      ['CHARACTER', '나도 몰라. 같이 지켜볼까?'],
      ['CHILD', '응 보자'],
    ],
    'prepared lines are left out and each reply sits right after the line it answered',
  );
  assert.match(rows[0].result, /^선택한 행동: .*새/);
  assert.equal(rows[1].result, '질문을 건너뛰고 원래 이야기로 이어졌어요');
  assert.match(rows[2].result, /예시를 보고 골랐어요/);
  assert.deepEqual(skippedInviteScenes(storyPackage, turns), ['5화 과자집 문 앞의 초대']);
});

test('class rows mark try-scene narration and read talk-only scenes in plain words', () => {
  const rows = classSceneRows(storyPackage, [
    { seq: 1, occurredAt: '', sceneId: 'HG-F04', role: 'CHILD', text: '새를 잡아 볼래' },
    { seq: 2, occurredAt: '', sceneId: 'HG-F04', role: 'SYSTEM', event: 'TRY_FAILED', text: '새 잡기' },
    { seq: 3, occurredAt: '', sceneId: 'HG-F04', role: 'CHARACTER', text: '그레텔은 손을 뻗어 보았지만, 새는 날아갔어요.', replyKind: 'ATTEMPT_SCENE', characterSpeakerId: 'HG_NARRATOR' },
    { seq: 4, occurredAt: '', sceneId: 'HG-F04', role: 'CHARACTER', text: '어떡하지?', replyKind: 'TRY_FAIL' },
    { seq: 5, occurredAt: '', sceneId: 'HG-F06', role: 'CHILD', text: '배고파' },
    { seq: 6, occurredAt: '', sceneId: 'HG-F06', role: 'CHARACTER', text: '나도 배고파.', replyKind: 'EMPATHY' },
    { seq: 7, occurredAt: '', sceneId: 'HG-F06', role: 'SYSTEM', event: 'INVITE_CLOSED' },
    { seq: 8, occurredAt: '', sceneId: 'HG-F08', role: 'CHILD', text: '음' },
  ]);
  assert.deepEqual(rows[0].lines.map((line) => line.who), ['CHILD', 'NARRATION', 'CHARACTER']);
  assert.equal(rows[0].result, '해 본 것: 새 잡기 - 잘 안 돼서 다른 방법을 찾아보기로 했어요');
  assert.equal(rows[1].result, '대화만 나누고 원래 이야기로 이어졌어요');
  assert.equal(rows[2].result, CLASS_RESULT_DEFAULT, 'no recorded outcome means the story went on as written');
});

test('child talk stats count child lines and add up recorded speech only', () => {
  // 글이 있는 아이 줄만 센다 - 빈 줄·시스템 줄·그레텔 줄은 빠진다.
  assert.deepEqual(childTalkStats(turns), { count: 2, spokenSeconds: null });
  const spoken = [
    ...turns,
    { seq: 9, occurredAt: '', sceneId: 'HG-F07', role: 'CHILD', text: '기다리자', inputMode: 'VOICE', speechMs: 2600 },
    { seq: 10, occurredAt: '', sceneId: 'HG-F07', role: 'CHILD', text: '글로 씀', inputMode: 'TEXT' },
    { seq: 11, occurredAt: '', sceneId: 'HG-F07', role: 'CHILD', text: '   ', inputMode: 'VOICE', speechMs: 9000 },
    { seq: 12, occurredAt: '', sceneId: 'HG-F07', role: 'CHILD', text: '응', inputMode: 'VOICE', speechMs: 1800 },
  ];
  assert.deepEqual(childTalkStats(spoken), { count: 5, spokenSeconds: 4 });
  assert.equal(childTalkStats([]).count, 0);
  assert.equal(childTalkLine([], 300), null, '말한 기록이 없으면 줄을 만들지 않는다');
  assert.equal(childTalkLine(turns, 305), '아이가 2번 말했어요 · 이야기 진행 5분');
  assert.equal(childTalkLine(spoken, null), '아이가 5번 말했어요 · 말한 시간 4초');
  assert.equal(childTalkLine(spoken, 720, 'class'), '반에서 전달한 말 5번 · 말한 시간 4초 · 이야기 진행 12분');
  assert.equal(formatSpokenSeconds(0), '잠깐');
  assert.equal(formatSpokenSeconds(59), '59초');
  assert.equal(formatSpokenSeconds(60), '약 1분');
  assert.equal(formatSpokenSeconds(150), '약 3분');
});

test('evidence resolves only to child lines', () => {
  assert.deepEqual(evidenceTurns(turns, [1, 2, 4]).map((turn) => turn.seq), [2, 4]);
});

test('read again picks the only linked child or asks to choose', () => {
  assert.deepEqual(readAgainChoice([]), { kind: 'none' });
  assert.deepEqual(readAgainChoice([{ id: 'c1', name: '서아' }]), { kind: 'one', childId: 'c1' });
  assert.equal(readAgainChoice([{ id: 'c1', name: '서아' }, { id: 'c2', name: '도윤' }]).kind, 'pick');
});

test('scene dialogue puts every line back in order, and each child line gets the reply right after it', () => {
  const [bird] = groupExchanges(storyPackage, turns);
  assert.deepEqual(sceneDialogue(bird).map((turn) => turn.seq), [1, 2, 3, 4, 5]);
  const pairs = childReplyPairs(bird);
  assert.deepEqual(
    pairs.map((pair) => [pair.child.seq, pair.reply?.seq ?? null]),
    [[2, 3], [4, null]],
    'the last child line has no reply yet - only the action follows',
  );
});

test('a child line followed by another child line has no reply of its own', () => {
  const [scene] = groupExchanges(storyPackage, [
    { seq: 1, occurredAt: '', sceneId: 'HG-F04', role: 'CHILD', text: '새다' },
    { seq: 2, occurredAt: '', sceneId: 'HG-F04', role: 'CHILD', text: '어디 가?' },
    { seq: 3, occurredAt: '', sceneId: 'HG-F04', role: 'CHARACTER', text: '같이 보자.' },
  ]);
  assert.deepEqual(childReplyPairs(scene).map((pair) => pair.reply?.seq ?? null), [null, 3]);
});

test('a tried-and-failed scene shows as its own result until an action is taken', () => {
  const tried = [
    { seq: 1, occurredAt: '', sceneId: 'HG-F07', role: 'CHILD', text: '마녀가 잘 때 열쇠 몰래 가져가자' },
    { seq: 2, occurredAt: '', sceneId: 'HG-F07', role: 'CHARACTER', text: '살금살금 가 봤는데 마녀가 뒤척여서 얼른 숨었어.', replyKind: 'TRY_FAIL' },
    { seq: 3, occurredAt: '', sceneId: 'HG-F07', role: 'SYSTEM', event: 'TRY_FAILED', text: '마녀가 잘 때 열쇠를 가져가고 싶음' },
    { seq: 4, occurredAt: '', sceneId: 'HG-F07', role: 'SYSTEM', event: 'INVITE_CLOSED' },
  ];
  assert.equal(classSceneRows(storyPackage, tried)[0].result, '해 본 것: 마녀가 잘 때 열쇠를 가져가고 싶음 - 잘 안 돼서 다른 방법을 찾아보기로 했어요');
  const thenActed = [
    ...tried.slice(0, 3),
    { seq: 4, occurredAt: '', sceneId: 'HG-F07', role: 'SYSTEM', event: 'ACTION_CONFIRMED', familyId: 'C_WAIT_FOR_WITCH_TURN' },
  ];
  assert.match(classSceneRows(storyPackage, thenActed)[0].result, /기다렸다가/);
});

test('askedQuestionGroups groups child questions by category and hides level numbers', () => {
  const lines = [
    { seq: 1, occurredAt: '', sceneId: 'S1', role: 'CHARACTER', text: '저 집 좀 봐!' },
    { seq: 2, occurredAt: '', sceneId: 'S1', role: 'CHILD', text: ' 왜 과자로 만들었어? ' },
    { seq: 3, occurredAt: '', sceneId: 'S1', role: 'CHILD', text: '문 열어 볼까?' },
    { seq: 4, occurredAt: '', sceneId: 'S2', role: 'CHILD', text: '그레텔은 무서웠어?' },
    { seq: 5, occurredAt: '', sceneId: 'S2', role: 'CHILD', text: '' },
  ];
  const questions = [
    { seq: 2, kind: 'QUESTION', level: 3, category: 'FACT_CAUSE', followUp: false, topic: '과자집' },
    { seq: 3, kind: 'PROPOSAL', level: 0, category: null, followUp: false, topic: '' },
    { seq: 4, kind: 'QUESTION', level: 1, category: 'MIND_RELATION', followUp: true, topic: '그레텔' },
    { seq: 5, kind: 'QUESTION', level: 4, category: 'NARRATIVE', followUp: false, topic: '' },
  ];
  const groups = askedQuestionGroups(lines, questions);
  assert.deepEqual(groups.map((group) => group.category), ['MIND_RELATION', 'FACT_CAUSE']);
  assert.equal(groups[1].items[0].text, '왜 과자로 만들었어?');
  assert.equal(groups[1].items[0].depthLabel, '왜·어떻게');
  assert.equal(groups[0].items[0].depthLabel, null);
  assert.equal(groups[0].items[0].followUp, true);
  // 옛 분석(필드 없음)이면 빈 목록.
  assert.deepEqual(askedQuestionGroups(lines, undefined), []);
});

test('depthLabelOf only names reason and prediction questions', () => {
  assert.deepEqual([0, 1, 2, 3, 4].map(depthLabelOf), [null, null, null, '왜·어떻게', '만약·앞으로']);
});

test('가입 전 체험 리포트는 장면 대화를 앞 한 장면만 보여 주고 남은 수를 센다', () => {
  assert.deepEqual(previewExchanges(['a', 'b', 'c'], true), { visible: ['a'], hiddenCount: 2 });
  assert.deepEqual(previewExchanges(['a'], true), { visible: ['a'], hiddenCount: 0 });
  assert.deepEqual(previewExchanges([], true), { visible: [], hiddenCount: 0 });
  assert.deepEqual(previewExchanges(['a', 'b'], false), { visible: ['a', 'b'], hiddenCount: 0 });
});

test('활동에서 한 말도 아이 말로 센다(QA 12-23)', () => {
  const activity = { seq: 100001, role: 'CHILD', sceneId: 'ACTIVITY_ROBOT', text: '날개 달린 로봇' };
  assert.equal(hasChildLines(reportTalk({ turns: [] })), false);
  assert.equal(hasChildLines(reportTalk({ turns: [], activityTurns: [activity] })), true);
  assert.equal(hasChildLines(reportTalk({ turns: [], analysis: { activityTurns: [activity] } })), true);
  assert.deepEqual(evidenceTurns(reportTalk({ turns: [], activityTurns: [activity] }), [100001]).map((turn) => turn.text), ['날개 달린 로봇']);
  assert.equal(sceneTitleOf(storyPackage, 'ACTIVITY_ROBOT'), '나만의 로봇 만들기');
});
