import type { CompletionSurveySubmission, SurveyExperiencedBy } from '../api/completion-survey-api';
import { interviewAnswers, type InterviewParticipation } from './interview';

/**
 * 1분 후기 문항. 피그마 "1분 후기 실제 설문 내용"(2921:2418, 12-22 지명 요청)을 따른다. 서버 양식 이름은 SHORT_V1이다.
 * 두 갈래 모두 보호자 성함과 아이 연령을 먼저 받는다. 아이 갈래는 1~7번, 보호자 갈래는 1~5번이다.
 * 선택지 글이 곧 저장 값이다. 서버 CompletionSurveyService는 나이·즐거움·도움을 목록으로 검사한다.
 * 이 셋은 서버 목록과 글자 하나까지 같아야 한다. 가장 가치 있던 경험·불편·다음 이용은 "기타" 글이 오므로 서버가 글자 수만 본다.
 * react를 import하지 않는다(테스트가 그대로 읽는다).
 */
export const SURVEY_SCHEMA = 'SHORT_V1';
export const OTHER_CHOICE = '기타';

export const WHO_OPTIONS: { value: SurveyExperiencedBy; label: string }[] = [
  { value: 'CHILD', label: '아이가 직접 이용했어요' },
  { value: 'GUARDIAN_ONLY', label: '보호자만 둘러봤어요' },
];

/**
 * 두 갈래 모두 묻는다(12-22). 시안 후기02(2171:2957) 목록이다.
 * 예전 화면은 "4세 이하"를 보냈다. 서버는 그 값도 계속 받는다.
 */
export const AGE_OPTIONS = ['3세 이하', '4세', '5세', '6세', '7세', '8세', '9세', '10세 이상'];

/** 아이 1번. */
export const ENJOYMENT_OPTIONS = [
  '매우 즐거워했어요',
  '즐거워했어요',
  '보통이에요',
  '별로 즐거워하지 않았어요',
  '전혀 즐거워하지 않았어요',
  '관찰하지 못했어요',
];

/** 아이 2번. */
export const HELP_OPTIONS = [
  '혼자서 이용했어요',
  '시작할 때만 도와줬어요',
  '중간에 한두 번 도와줬어요',
  '여러 번 도와줘야 했어요',
  '대부분 함께 진행했어요',
  '관찰하지 못했어요',
];

/**
 * 아이 3번. 마지막 "기타"는 OTHER_CHOICE로 화면이 붙인다. 2921:2418 문구다(12-22).
 * 시안의 "부모 리포트"는 용어 사전 금지어라 "보호자 리포트"로 둔다.
 */
export const VALUE_OPTIONS = [
  '아이가 동화를 몰입감 있게 즐기는 모습',
  '큰 도움 없이도 스스로 이용하는 모습',
  '아이의 질문과 생각 표현',
  '독후 활동 및 결과물',
  '보호자 리포트',
  '특별히 없었어요',
];

/** 보호자 1번. 마지막 "기타"는 화면이 붙인다. 답은 아이 3번과 같은 bestAspect 칸에 담는다. */
export const INTEREST_OPTIONS = [
  '동화 콘텐츠',
  'AI 캐릭터와의 질문·대화',
  '독후 활동',
  '보호자 리포트',
  '특별히 없었어요',
];

/** 불편이 없었다는 답. 다른 불편과 같이 고를 수 없다. */
export const NO_DISRUPTION = '특별한 불편은 없었어요';

/**
 * 아이 4번, 보호자 2번 복수 선택. 마지막 "기타"는 화면이 붙인다.
 * 2921:2418 순서다(12-22). 음성 인식과 AI 답변을 나누고 "불편 없음"은 기타 바로 위에 둔다.
 */
export const DISRUPTION_OPTIONS = [
  '음성 인식',
  'AI 답변',
  '버튼 조작·이용 방법',
  '로딩·동화 재생',
  '동화 내용·길이',
  '독후 활동',
  '리포트 내용',
  NO_DISRUPTION,
];

/** 아이 5번. 마지막 "기타"는 화면이 붙인다(2921:2418, 12-22). */
export const RETRY_OPTIONS = [
  '아이가 또 하고 싶다고 했어요',
  '제가 다시 이용하게 해주고 싶어요',
  '더 이용해 봐야 알 것 같아요',
  '잘 모르겠어요',
  '다시 이용할 생각은 없어요',
];

/** 보호자 3번. 마지막 "기타"는 화면이 붙인다. 답은 retryInterest 칸에 담는다. */
export const TRY_WITH_CHILD_OPTIONS = ['이용해 보고 싶어요', '아직 잘 모르겠어요', '이용할 생각이 없어요'];

/** 한 문장 소개를 적었을 때만 그 아래에 번호 없이 묻는다. 서버 SHORT_REVIEW_USAGE_OPTIONS와 같아야 한다. */
export const REVIEW_USAGE_OPTIONS = [
  '아이 나이대와 함께 익명으로 공개해도 괜찮아요',
  'Q-Story 내부 개선에만 사용해 주세요',
];

export type ShortSurveyAnswers = {
  experiencedBy: SurveyExperiencedBy | null;
  /** 두 갈래 공통 필수(12-22). 서버 interview_name 칸에 담는다. */
  guardianName: string;
  childAgeBand: string;
  childEnjoyment: string;
  helpNeeded: string;
  /** 아이 3번 또는 보호자 1번. */
  bestAspect: string;
  bestAspectOther: string;
  disruptions: string[];
  disruptionsOther: string;
  /** 불편을 골랐을 때 무엇이 나아지면 좋을지(선택). */
  improvementNote: string;
  /** 아이 5번 또는 보호자 3번. */
  retryInterest: string;
  retryInterestOther: string;
  /** 한 문장 소개(선택). 아이 6번, 보호자 4번. */
  freeComment: string;
  /** freeComment가 있을 때만 필요하다. 번호를 매기지 않는다. */
  reviewUsage: string;
  interviewParticipation: InterviewParticipation;
  interviewPhone: string;
  interviewContactConsent: boolean;
};

export const EMPTY_ANSWERS: ShortSurveyAnswers = {
  experiencedBy: null,
  guardianName: '',
  childAgeBand: '',
  childEnjoyment: '',
  helpNeeded: '',
  bestAspect: '',
  bestAspectOther: '',
  disruptions: [],
  disruptionsOther: '',
  improvementNote: '',
  retryInterest: '',
  retryInterestOther: '',
  freeComment: '',
  reviewUsage: '',
  interviewParticipation: '',
  interviewPhone: '',
  interviewContactConsent: false,
};

/**
 * 누가 체험했는지 바꾸면 갈래마다 다른 문항의 답을 비운다. 성함·연령·불편·소개·인터뷰는 두 갈래가 같아 남긴다.
 * 처음 고를 때는 비우지 않는다. 리포트 카드에서 고른 즐거움 답이 미리 들어와 있을 수 있다.
 */
export function withExperiencedBy(a: ShortSurveyAnswers, who: SurveyExperiencedBy): ShortSurveyAnswers {
  if (a.experiencedBy === who) return a;
  if (a.experiencedBy === null && who === 'CHILD') return { ...a, experiencedBy: who };
  return {
    ...a,
    experiencedBy: who,
    childEnjoyment: '',
    helpNeeded: '',
    bestAspect: '',
    bestAspectOther: '',
    retryInterest: '',
    retryInterestOther: '',
  };
}

/** "특별한 불편은 없었어요"는 혼자만 고를 수 있다. 다른 불편을 고르면 그 답이 빠진다. */
export function toggleDisruption(current: string[], value: string): string[] {
  if (current.includes(value)) return current.filter((item) => item !== value);
  if (value === NO_DISRUPTION) return [NO_DISRUPTION];
  return current.filter((item) => item !== NO_DISRUPTION).concat(value);
}

/** 불편을 하나라도 골랐으면 개선 의견 칸을 보여 준다. */
export function hasDisruption(a: ShortSurveyAnswers) {
  return a.disruptions.some((item) => item !== NO_DISRUPTION);
}

function otherAnswered(value: string, other: string) {
  return value === OTHER_CHOICE ? other.trim().length > 0 : value.length > 0;
}

/** "기타"를 골랐으면 옆 칸에 글이 있어야 답한 것으로 본다. */
export function bestAspectAnswered(a: ShortSurveyAnswers) {
  return otherAnswered(a.bestAspect, a.bestAspectOther);
}

export function retryAnswered(a: ShortSurveyAnswers) {
  return otherAnswered(a.retryInterest, a.retryInterestOther);
}

export function disruptionsAnswered(a: ShortSurveyAnswers) {
  if (a.disruptions.length === 0) return false;
  return !a.disruptions.includes(OTHER_CHOICE) || a.disruptionsOther.trim().length > 0;
}

export function reviewUsageAnswered(a: ShortSurveyAnswers) {
  return a.freeComment.trim().length === 0 || REVIEW_USAGE_OPTIONS.includes(a.reviewUsage);
}

function interviewAnswered(a: ShortSurveyAnswers) {
  return a.interviewParticipation !== '' &&
    interviewAnswers(a.interviewParticipation, a.interviewPhone, a.interviewContactConsent) !== null;
}

export function guardianNameAnswered(a: ShortSurveyAnswers) {
  return a.guardianName.trim().length > 0;
}

/** ageKnown이면 화면 밖에서 이미 아는 나이를 쓰니 묻지 않는다. */
export function ageAnswered(a: ShortSurveyAnswers, ageKnown = false) {
  return ageKnown || a.childAgeBand.length > 0;
}

/**
 * 진행률에 세는 필수 문항. 누가 체험했는지 고르기 전에는 아이 갈래 기준으로 센다.
 * 성함과 연령은 한 카드라 한 단계로 센다. 그래서 아이 갈래는 누가·기본 정보·1~7번 중 필수 6개로 8단계다.
 * 한 문장 소개 아래 후기 사용 동의는 소개를 적었을 때만 넣는다.
 */
function requiredSteps(a: ShortSurveyAnswers, ageKnown = false) {
  const guardian = a.experiencedBy === 'GUARDIAN_ONLY';
  const branch = guardian
    ? [bestAspectAnswered(a), disruptionsAnswered(a), retryAnswered(a)]
    : [
        a.childEnjoyment.length > 0,
        a.helpNeeded.length > 0,
        bestAspectAnswered(a),
        disruptionsAnswered(a),
        retryAnswered(a),
      ];
  return [
    a.experiencedBy !== null,
    guardianNameAnswered(a) && ageAnswered(a, ageKnown),
    ...branch,
    ...(a.freeComment.trim() ? [reviewUsageAnswered(a)] : []),
    interviewAnswered(a),
  ];
}

/**
 * 진행률. 시안 FB-01은 아무것도 고르지 않은 첫 화면이 "1 / N"이다.
 * 그래서 지금 답하고 있는 문항 번호(답한 수 + 1)로 보여 주고 모두 답하면 total에서 멈춘다.
 */
export function surveyProgress(a: ShortSurveyAnswers, ageKnown = false) {
  const steps = requiredSteps(a, ageKnown);
  const answered = steps.filter(Boolean).length;
  return { current: Math.min(answered + 1, steps.length), total: steps.length, answered };
}

/** 개선 의견·소개는 선택이다. 성함·연령과 인터뷰 네/아니요는 꼭 받아야 한다. */
export function canSubmitSurvey(a: ShortSurveyAnswers, ageKnown = false) {
  return requiredSteps(a, ageKnown).every(Boolean);
}

function withOther(value: string, other: string) {
  return value === OTHER_CHOICE ? other.trim() : value;
}

/**
 * 서버로 보낼 본문. 답이 모자라면 null이다.
 * knownAgeBand는 화면 밖에서 이미 아는 아이 나이다. 그때는 나이를 묻지 않고 그 값을 보낸다.
 * 보호자만 둘러봤으면 즐거움·도움은 보내지 않는다. 성함과 나이는 두 갈래 모두 보낸다.
 * "기타"는 적은 글로 바꿔 보낸다. 개선 의견은 topPriority, 한 문장 소개는 oneLineReview 칸으로 간다(서버 SHORT_V1 규칙).
 */
export function buildShortSubmission(
  storyId: string,
  a: ShortSurveyAnswers,
  extra: { knownAgeBand?: string; trafficType?: CompletionSurveySubmission['trafficType'] } = {},
): CompletionSurveySubmission | null {
  const interview = interviewAnswers(a.interviewParticipation, a.interviewPhone, a.interviewContactConsent);
  if (!canSubmitSurvey(a, Boolean(extra.knownAgeBand)) || !interview || a.experiencedBy === null) return null;
  const child = a.experiencedBy === 'CHILD';
  const otherText = a.disruptionsOther.trim();
  const disruptions = a.disruptions
    .filter((value) => value !== OTHER_CHOICE)
    .concat(a.disruptions.includes(OTHER_CHOICE) && otherText ? [otherText] : []);
  const ageBand = extra.knownAgeBand || a.childAgeBand;
  const review = a.freeComment.trim();
  const improvement = hasDisruption(a) ? a.improvementNote.trim() : '';
  return {
    surveySchema: SURVEY_SCHEMA,
    storyId,
    experiencedBy: a.experiencedBy,
    childAgeBand: ageBand,
    childEnjoyment: child ? a.childEnjoyment : null,
    helpNeeded: child ? a.helpNeeded : null,
    bestAspect: withOther(a.bestAspect, a.bestAspectOther),
    disruptions,
    topPriority: improvement || undefined,
    retryInterest: withOther(a.retryInterest, a.retryInterestOther),
    oneLineReview: review || undefined,
    reviewUsageConsent: review ? a.reviewUsage : undefined,
    ...interview,
    interviewName: a.guardianName.trim(),
    trafficType: extra.trafficType,
  };
}
