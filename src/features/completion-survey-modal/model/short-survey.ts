import type { CompletionSurveySubmission, SurveyExperiencedBy } from '../api/completion-survey-api';
import { interviewAnswers, type InterviewParticipation } from './interview';

/**
 * 1분 후기 문항(웹사이트 개편 시안 05 수정안 FB-01·FB-02). 서버 양식 이름은 SHORT_V1이다.
 * 선택지 글이 곧 저장 값이라 서버 CompletionSurveyService의 목록과 글자 하나까지 같아야 한다.
 * react를 import하지 않는다(테스트가 그대로 읽는다).
 */
export const SURVEY_SCHEMA = 'SHORT_V1';
export const OTHER_CHOICE = '기타';

export const WHO_OPTIONS: { value: SurveyExperiencedBy; label: string }[] = [
  { value: 'CHILD', label: '아이가 직접 이용했어요' },
  { value: 'GUARDIAN_ONLY', label: '보호자만 둘러봤어요' },
];

export const AGE_OPTIONS = ['3세 이하', '4세', '5세', '6세', '7세', '8세', '9세', '10세 이상'];

export const ENJOYMENT_OPTIONS = [
  '매우 즐거워했어요',
  '즐거워했어요',
  '보통이에요',
  '별로 즐거워하지 않았어요',
  '전혀 즐거워하지 않았어요',
  '관찰하지 못했어요',
];

export const HELP_OPTIONS = [
  '혼자서 이용했어요',
  '시작할 때만 도와줬어요',
  '중간에 한두 번 도와줬어요',
  '여러 번 도와줘야 했어요',
  '대부분 함께 진행했어요',
  '관찰하지 못했어요',
];

/** 3번. 마지막 "기타"는 OTHER_CHOICE로 화면이 붙인다. */
export const VALUE_OPTIONS = [
  '아이가 동화를 즐기는 모습',
  '스스로 이용하는 모습',
  '아이의 질문과 생각 표현',
  '독후 활동 및 결과물',
  '보호자 리포트',
  '특별히 없었어요',
];

/** 4번 복수 선택. 마지막 "기타"는 OTHER_CHOICE로 화면이 붙인다. */
export const DISRUPTION_OPTIONS = [
  '특별한 불편은 없었어요',
  '음성 인식·AI 답변',
  '버튼 조작·이용 방법',
  '로딩·동화 재생',
  '동화 내용·길이',
  '독후 활동',
  '리포트 내용',
];

export const RETRY_OPTIONS = [
  '아이가 또 하고 싶다고 했어요',
  '제가 다시 이용하게 해주고 싶어요',
  '더 이용해 봐야 알겠어요',
  '다시 이용할 생각은 없어요',
  '판단하기 어려워요',
];

export type ShortSurveyAnswers = {
  experiencedBy: SurveyExperiencedBy | null;
  childAgeBand: string;
  childEnjoyment: string;
  helpNeeded: string;
  bestAspect: string;
  bestAspectOther: string;
  disruptions: string[];
  disruptionsOther: string;
  retryInterest: string;
  freeComment: string;
  interviewParticipation: InterviewParticipation;
  interviewPhone: string;
  interviewContactConsent: boolean;
};

export const EMPTY_ANSWERS: ShortSurveyAnswers = {
  experiencedBy: null,
  childAgeBand: '',
  childEnjoyment: '',
  helpNeeded: '',
  bestAspect: '',
  bestAspectOther: '',
  disruptions: [],
  disruptionsOther: '',
  retryInterest: '',
  freeComment: '',
  interviewParticipation: '',
  interviewPhone: '',
  interviewContactConsent: false,
};

/** "기타"를 골랐으면 옆 칸에 글이 있어야 답한 것으로 본다. */
export function bestAspectAnswered(a: ShortSurveyAnswers) {
  return a.bestAspect === OTHER_CHOICE ? a.bestAspectOther.trim().length > 0 : a.bestAspect.length > 0;
}

export function disruptionsAnswered(a: ShortSurveyAnswers) {
  if (a.disruptions.length === 0) return false;
  return !a.disruptions.includes(OTHER_CHOICE) || a.disruptionsOther.trim().length > 0;
}

/**
 * 진행률. 누가 체험했는지, 나이(물을 때만), 객관식 5문항을 센다.
 * 시안 FB-01은 아무것도 고르지 않은 첫 화면이 "1 / 7"이다. 그래서 지금 답하고 있는 문항 번호(답한 수 + 1)로 보여 주고
 * 모두 답하면 total에서 멈춘다.
 */
export function surveyProgress(a: ShortSurveyAnswers, askAge: boolean) {
  const steps = [
    a.experiencedBy !== null,
    ...(askAge ? [a.childAgeBand.length > 0] : []),
    a.childEnjoyment.length > 0,
    a.helpNeeded.length > 0,
    bestAspectAnswered(a),
    disruptionsAnswered(a),
    a.retryInterest.length > 0,
  ];
  const answered = steps.filter(Boolean).length;
  return { current: Math.min(answered + 1, steps.length), total: steps.length, answered };
}

/** 나이는 선택 문항이다. 인터뷰는 "네"를 골랐을 때만 번호와 동의가 있어야 한다. */
export function canSubmitSurvey(a: ShortSurveyAnswers) {
  return (
    a.experiencedBy !== null &&
    a.childEnjoyment.length > 0 &&
    a.helpNeeded.length > 0 &&
    bestAspectAnswered(a) &&
    disruptionsAnswered(a) &&
    a.retryInterest.length > 0 &&
    interviewAnswers(a.interviewParticipation, a.interviewPhone, a.interviewContactConsent) !== null
  );
}

/**
 * 서버로 보낼 본문. 답이 모자라면 null이다.
 * knownAgeBand는 화면 밖에서 이미 아는 아이 나이다. 그때는 나이를 묻지 않고 그 값을 보낸다.
 * "기타"는 적은 글로 바꿔 보낸다. 자유 의견은 oneLineReview 칸으로 간다(서버 SHORT_V1 규칙).
 */
export function buildShortSubmission(
  storyId: string,
  a: ShortSurveyAnswers,
  extra: { knownAgeBand?: string; trafficType?: CompletionSurveySubmission['trafficType'] } = {},
): CompletionSurveySubmission | null {
  const interview = interviewAnswers(a.interviewParticipation, a.interviewPhone, a.interviewContactConsent);
  if (!canSubmitSurvey(a) || !interview || a.experiencedBy === null) return null;
  const otherText = a.disruptionsOther.trim();
  const disruptions = a.disruptions
    .filter((value) => value !== OTHER_CHOICE)
    .concat(a.disruptions.includes(OTHER_CHOICE) && otherText ? [otherText] : []);
  const ageBand = extra.knownAgeBand || a.childAgeBand;
  return {
    surveySchema: SURVEY_SCHEMA,
    storyId,
    experiencedBy: a.experiencedBy,
    childAgeBand: ageBand || null,
    childEnjoyment: a.childEnjoyment,
    helpNeeded: a.helpNeeded,
    bestAspect: a.bestAspect === OTHER_CHOICE ? a.bestAspectOther.trim() : a.bestAspect,
    disruptions,
    retryInterest: a.retryInterest,
    oneLineReview: a.freeComment.trim() || undefined,
    ...interview,
    trafficType: extra.trafficType,
  };
}
