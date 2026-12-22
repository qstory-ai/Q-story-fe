// @ts-nocheck -- Node test runner.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AGE_OPTIONS, DISRUPTION_OPTIONS, EMPTY_ANSWERS, ENJOYMENT_OPTIONS, HELP_OPTIONS, NO_DISRUPTION, OTHER_CHOICE, RETRY_OPTIONS, REVIEW_USAGE_OPTIONS, VALUE_OPTIONS,
  buildShortSubmission, canSubmitSurvey, hasDisruption, surveyProgress, toggleDisruption, withExperiencedBy,
} from './short-survey';

const done = {
  ...EMPTY_ANSWERS,
  experiencedBy: 'CHILD',
  guardianName: '김하늘',
  childAgeBand: '6세',
  childEnjoyment: '매우 즐거워했어요',
  helpNeeded: '혼자서 이용했어요',
  bestAspect: '보호자 리포트',
  disruptions: [NO_DISRUPTION],
  retryInterest: '잘 모르겠어요',
  interviewParticipation: 'NO',
};

const guardianDone = {
  ...EMPTY_ANSWERS,
  experiencedBy: 'GUARDIAN_ONLY',
  guardianName: '김하늘',
  childAgeBand: '5세',
  bestAspect: '동화 콘텐츠',
  disruptions: ['로딩·동화 재생'],
  retryInterest: '이용해 보고 싶어요',
  interviewParticipation: 'NO',
};

test('아이 갈래는 누가·성함·연령·1~5번·인터뷰로 9칸을 센다', () => {
  assert.deepEqual(surveyProgress(EMPTY_ANSWERS), { current: 1, total: 9, answered: 0 });
  assert.deepEqual(surveyProgress(done), { current: 9, total: 9, answered: 9 });
});

test('성함과 연령은 두 갈래 공통 필수이고, 이미 아는 나이면 연령을 묻지도 세지도 않는다', () => {
  assert.equal(canSubmitSurvey({ ...done, guardianName: '  ' }), false);
  assert.equal(canSubmitSurvey({ ...done, childAgeBand: '' }), false);
  assert.equal(canSubmitSurvey({ ...done, childAgeBand: '' }, { ageKnown: true }), true);
  assert.equal(surveyProgress(done, { ageKnown: true }).total, 8);
  assert.equal(canSubmitSurvey({ ...guardianDone, childAgeBand: '' }), false);
  assert.equal(canSubmitSurvey({ ...guardianDone, guardianName: '' }), false);
});

test('혼자 둘러봤으면 누가·성함·연령·1~3번·인터뷰로 7칸이다', () => {
  assert.equal(surveyProgress({ ...EMPTY_ANSWERS, experiencedBy: 'GUARDIAN_ONLY' }).total, 7);
  assert.deepEqual(surveyProgress(guardianDone), { current: 7, total: 7, answered: 7 });
});

test('한 문장 소개를 적으면 번호 없는 사용 동의가 필수로 붙는다', () => {
  const withReview = { ...done, freeComment: '좋아요' };
  assert.equal(surveyProgress(withReview).total, 10);
  assert.equal(canSubmitSurvey(withReview), false);
  const body = buildShortSubmission('SLEEP', { ...withReview, reviewUsage: REVIEW_USAGE_OPTIONS[1] });
  assert.equal(body.oneLineReview, '좋아요');
  assert.equal(body.reviewUsageConsent, REVIEW_USAGE_OPTIONS[1]);
  assert.equal(buildShortSubmission('SLEEP', { ...done, freeComment: '  ', reviewUsage: REVIEW_USAGE_OPTIONS[0] }).reviewUsageConsent, undefined);
});

test('성함과 연령을 보내고, 이미 아는 나이가 있으면 그 값을 보낸다', () => {
  assert.equal(canSubmitSurvey(done), true);
  const body = buildShortSubmission('SLEEP', { ...done, guardianName: ' 김하늘 ' });
  assert.equal(body.surveySchema, 'SHORT_V1');
  assert.equal(body.childAgeBand, '6세');
  assert.equal(body.guardianName, '김하늘');
  assert.equal(body.interviewParticipation, 'NO');
  assert.equal(buildShortSubmission('SLEEP', { ...done, childAgeBand: '' }, { knownAgeBand: '7세' }).childAgeBand, '7세');
});

test('혼자 둘러봤으면 즐거움·도움은 보내지 않고, 연령·성함은 보내며 관심 기능·이용 의향을 같은 칸에 담는다', () => {
  const body = buildShortSubmission('SLEEP', { ...guardianDone, childEnjoyment: '보통이에요' });
  assert.equal(body.experiencedBy, 'GUARDIAN_ONLY');
  assert.equal(body.childAgeBand, '5세');
  assert.equal(body.guardianName, '김하늘');
  assert.equal(body.childEnjoyment, null);
  assert.equal(body.helpNeeded, null);
  assert.equal(body.bestAspect, '동화 콘텐츠');
  assert.equal(body.retryInterest, '이용해 보고 싶어요');
});

test('아이 갈래 필수 문항 중 하나라도 비면 보내지 않는다', () => {
  for (const key of ['experiencedBy', 'childEnjoyment', 'helpNeeded', 'bestAspect', 'retryInterest', 'interviewParticipation']) {
    assert.equal(buildShortSubmission('SLEEP', { ...done, [key]: key === 'experiencedBy' ? null : '' }), null, key);
  }
  assert.equal(buildShortSubmission('SLEEP', { ...done, disruptions: [] }), null);
});

test('누가 체험했는지 바꾸면 갈래별 답을 비우고, 처음 아이를 고를 때는 미리 채운 즐거움 답을 남긴다', () => {
  const switched = withExperiencedBy({ ...done, childAgeBand: '5세', freeComment: '좋아요' }, 'GUARDIAN_ONLY');
  assert.equal(switched.childEnjoyment, '');
  assert.equal(switched.bestAspect, '');
  // 성함과 연령은 두 갈래 공통이라 남긴다.
  assert.equal(switched.childAgeBand, '5세');
  assert.equal(switched.guardianName, '김하늘');
  assert.deepEqual(switched.disruptions, [NO_DISRUPTION]);
  assert.equal(switched.freeComment, '좋아요');
  const first = withExperiencedBy({ ...EMPTY_ANSWERS, childEnjoyment: '즐거워했어요' }, 'CHILD');
  assert.equal(first.childEnjoyment, '즐거워했어요');
});

test('"특별한 불편은 없었어요"는 다른 불편과 같이 고를 수 없다', () => {
  assert.deepEqual(toggleDisruption(['음성 인식', '독후 활동'], NO_DISRUPTION), [NO_DISRUPTION]);
  assert.deepEqual(toggleDisruption([NO_DISRUPTION], '음성 인식'), ['음성 인식']);
  assert.deepEqual(toggleDisruption(['음성 인식'], '음성 인식'), []);
});

test('불편을 골랐을 때만 개선 의견을 topPriority로 보낸다', () => {
  assert.equal(hasDisruption(done), false);
  assert.equal(buildShortSubmission('SLEEP', { ...done, improvementNote: '남은 글' }).topPriority, undefined);
  const body = buildShortSubmission('SLEEP', { ...done, disruptions: ['음성 인식'], improvementNote: ' 더 짧게 ' });
  assert.equal(body.topPriority, '더 짧게');
});

test('기타는 적은 글이 있어야 답한 것이고, 보낼 때 그 글로 바뀐다', () => {
  assert.equal(canSubmitSurvey({ ...done, bestAspect: OTHER_CHOICE }), false);
  assert.equal(canSubmitSurvey({ ...done, retryInterest: OTHER_CHOICE }), false);
  assert.equal(canSubmitSurvey({ ...done, disruptions: [OTHER_CHOICE], disruptionsOther: ' ' }), false);
  const body = buildShortSubmission('SLEEP', {
    ...done, bestAspect: OTHER_CHOICE, bestAspectOther: ' 그림 ', disruptions: ['로딩·동화 재생', OTHER_CHOICE], disruptionsOther: '소리 작음',
    retryInterest: OTHER_CHOICE, retryInterestOther: ' 동생과 해볼래요 ',
  });
  assert.equal(body.bestAspect, '그림');
  assert.deepEqual(body.disruptions, ['로딩·동화 재생', '소리 작음']);
  assert.equal(body.retryInterest, '동생과 해볼래요');
});

test('인터뷰는 꼭 골라야 하고, "네"는 번호와 동의가 모두 있어야 보낸다', () => {
  assert.equal(canSubmitSurvey({ ...done, interviewParticipation: '' }), false);
  assert.equal(canSubmitSurvey({ ...done, interviewParticipation: 'YES', interviewPhone: '010-0000-0000' }), false);
  // 인터뷰를 신청하면 위에서 받은 보호자 성함을 interviewName(be 178 칸)에도 담는다.
  const yes = { ...done, interviewParticipation: 'YES', interviewPhone: '010-0000-0000', interviewContactConsent: true } as const;
  const body = buildShortSubmission('SLEEP', yes);
  assert.equal(body.interviewPhone, '01000000000');
  assert.equal(body.interviewName, '김하늘');
  assert.equal(buildShortSubmission('SLEEP', done).interviewName, undefined);
});

test('선택지 글은 시안 2921:2418(12-22)과 서버 SHORT_V1 목록과 같다', () => {
  assert.deepEqual(AGE_OPTIONS, ['3세 이하', '4세', '5세', '6세', '7세', '8세', '9세', '10세 이상']);
  assert.equal(ENJOYMENT_OPTIONS.at(-1), '관찰하지 못했어요');
  assert.equal(HELP_OPTIONS.length, 6);
  assert.deepEqual(VALUE_OPTIONS, [
    '아이가 동화를 몰입감 있게 즐기는 모습', '큰 도움 없이도 스스로 이용하는 모습', '아이의 질문과 생각 표현', '독후 활동 및 결과물', '보호자 리포트', '특별히 없었어요',
  ]);
  assert.deepEqual(DISRUPTION_OPTIONS, [
    '음성 인식', 'AI 답변', '버튼 조작·이용 방법', '로딩·동화 재생', '동화 내용·길이', '독후 활동', '리포트 내용', NO_DISRUPTION,
  ]);
  assert.deepEqual(RETRY_OPTIONS, [
    '아이가 또 하고 싶다고 했어요', '제가 다시 이용하게 해주고 싶어요', '더 이용해 봐야 알 것 같아요', '잘 모르겠어요', '다시 이용할 생각은 없어요',
  ]);
});
