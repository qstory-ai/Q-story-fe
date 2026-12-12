// @ts-nocheck -- Node test runner.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AGE_OPTIONS, EMPTY_ANSWERS, ENJOYMENT_OPTIONS, OTHER_CHOICE, buildShortSubmission, canSubmitSurvey, surveyProgress,
} from './short-survey';

const done = {
  ...EMPTY_ANSWERS,
  experiencedBy: 'CHILD',
  childEnjoyment: '매우 즐거워했어요',
  helpNeeded: '혼자서 이용했어요',
  bestAspect: '보호자 리포트',
  disruptions: ['특별한 불편은 없었어요'],
  retryInterest: '판단하기 어려워요',
};

test('시안 FB-01처럼 아무것도 안 골랐으면 1 / 7이고, 나이를 묻지 않으면 전체가 6이다', () => {
  assert.deepEqual(surveyProgress(EMPTY_ANSWERS, true), { current: 1, total: 7, answered: 0 });
  assert.equal(surveyProgress(EMPTY_ANSWERS, false).total, 6);
  assert.deepEqual(surveyProgress({ ...done, childAgeBand: '4세' }, true), { current: 7, total: 7, answered: 7 });
});

test('나이는 선택 문항이라 비워도 제출할 수 있고 null로 보낸다', () => {
  assert.equal(canSubmitSurvey(done), true);
  const body = buildShortSubmission('SLEEP', done);
  assert.equal(body.surveySchema, 'SHORT_V1');
  assert.equal(body.childAgeBand, null);
  assert.equal(body.interviewParticipation, 'SKIPPED');
  assert.equal(buildShortSubmission('SLEEP', done, { knownAgeBand: '6세' }).childAgeBand, '6세');
});

test('객관식 5문항 중 하나라도 비면 보내지 않는다', () => {
  for (const key of ['experiencedBy', 'childEnjoyment', 'helpNeeded', 'bestAspect', 'retryInterest']) {
    assert.equal(buildShortSubmission('SLEEP', { ...done, [key]: key === 'experiencedBy' ? null : '' }), null, key);
  }
  assert.equal(buildShortSubmission('SLEEP', { ...done, disruptions: [] }), null);
});

test('기타는 적은 글이 있어야 답한 것이고, 보낼 때 그 글로 바뀐다', () => {
  assert.equal(canSubmitSurvey({ ...done, bestAspect: OTHER_CHOICE }), false);
  assert.equal(canSubmitSurvey({ ...done, disruptions: [OTHER_CHOICE], disruptionsOther: ' ' }), false);
  const body = buildShortSubmission('SLEEP', {
    ...done, bestAspect: OTHER_CHOICE, bestAspectOther: ' 그림 ', disruptions: ['로딩·동화 재생', OTHER_CHOICE], disruptionsOther: '소리 작음',
  });
  assert.equal(body.bestAspect, '그림');
  assert.deepEqual(body.disruptions, ['로딩·동화 재생', '소리 작음']);
});

test('자유 의견은 앞뒤 공백을 지워 oneLineReview로 보내고, 비면 빼고 보낸다', () => {
  assert.equal(buildShortSubmission('SLEEP', { ...done, freeComment: ' 좋아요 ' }).oneLineReview, '좋아요');
  assert.equal(buildShortSubmission('SLEEP', { ...done, freeComment: '  ' }).oneLineReview, undefined);
});

test('인터뷰 "네"는 번호와 동의가 모두 있어야 보낸다', () => {
  assert.equal(canSubmitSurvey({ ...done, interviewParticipation: 'YES', interviewPhone: '010-0000-0000' }), false);
  const body = buildShortSubmission('SLEEP', { ...done, interviewParticipation: 'YES', interviewPhone: '010-0000-0000', interviewContactConsent: true });
  assert.equal(body.interviewPhone, '01000000000');
});

test('선택지 글은 서버 SHORT_V1 목록과 같다', () => {
  assert.deepEqual(AGE_OPTIONS, ['3세 이하', '4세', '5세', '6세', '7세', '8세', '9세', '10세 이상']);
  assert.equal(ENJOYMENT_OPTIONS.at(-1), '관찰하지 못했어요');
});
