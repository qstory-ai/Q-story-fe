// @ts-nocheck -- Node test runner.
import assert from 'node:assert/strict';
import test from 'node:test';

import { DEFAULT_SURVEY_FORM, parseSurveyForm } from './survey-form';

test('서버 문항 글과 선택지를 쓰고 버전을 기억한다', () => {
  const form = parseSurveyForm({
    version: 2,
    content: {
      schema: 'PHONE_INTERVIEW_V1',
      steps: [{ title: '참여' }, { title: '체험 중' }, { title: '좋았던 점' }, { title: '체험단', intro: '안내' }],
      questions: { childAgeBand: { label: '나이', options: ['만 4세', '만 5세', '만 6세 이상'] } },
    },
  });
  assert.equal(form.version, 2);
  assert.deepEqual(form.steps[3], { title: '체험단', intro: '안내' });
  assert.equal(form.questions.childAgeBand.label, '나이');
  assert.deepEqual(form.questions.childAgeBand.options, ['만 4세', '만 5세', '만 6세 이상']);
  assert.equal(form.questions.childAgeBand.error, DEFAULT_SURVEY_FORM.questions.childAgeBand.error);
  assert.deepEqual(form.questions.helpNeeded, DEFAULT_SURVEY_FORM.questions.helpNeeded);
});

test('구버전 체험단 양식이 와도 새 인터뷰 문항과 설명을 유지한다', () => {
  const form = parseSurveyForm({ version: 1, content: {
    steps: [{ title: '참여' }, {}, {}, { title: '체험단', intro: '다음 동화 체험단 안내' }],
    questions: { wantsNextStories: { label: '체험단 신청' }, contact: { label: '이메일' },
      interviewParticipation: { label: '다른 목적', options: ['동의'] } },
  } });
  assert.equal(form.version, 1);
  assert.equal(form.steps[0].title, '참여');
  assert.deepEqual(form.steps[3], DEFAULT_SURVEY_FORM.steps[3]);
  assert.deepEqual(form.questions.interviewParticipation, DEFAULT_SURVEY_FORM.questions.interviewParticipation);
  assert.equal('contact' in form.questions, false);
});

test('모양이 다른 칸은 기본 문항으로 둔다', () => {
  const form = parseSurveyForm({
    version: 3,
    content: {
      steps: [{ title: '하나뿐' }],
      questions: { helpNeeded: { label: '', options: ['좋아요', ''] }, topPriority: { options: ['선택지 없는 문항'] } },
    },
  });
  assert.deepEqual(form.steps, DEFAULT_SURVEY_FORM.steps);
  assert.deepEqual(form.questions.helpNeeded, DEFAULT_SURVEY_FORM.questions.helpNeeded);
  assert.equal(form.questions.topPriority.options, undefined);
});

test('서버 문항이 없으면 버전 없이 기본 문항이다', () => {
  assert.equal(parseSurveyForm(null), DEFAULT_SURVEY_FORM);
  assert.equal(parseSurveyForm({ content: {} }).version, null);
});
