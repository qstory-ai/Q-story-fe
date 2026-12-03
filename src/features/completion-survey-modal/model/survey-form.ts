import {
  BEST_ASPECT_OPTIONS,
  CHILD_AGE_BAND_OPTIONS,
  CHILD_REACTION_OPTIONS,
  DISRUPTION_OPTIONS,
  HELP_NEEDED_OPTIONS,
  INPUT_UNDERSTANDING_OPTIONS,
  RETRY_INTEREST_OPTIONS,
  REVIEW_USAGE_CONSENT_OPTIONS,
} from './survey-options';

/**
 * 체험 후기 설문의 문항 글과 선택지. 서버(GET /v1/completion-surveys/form, BE db/schema/111)가 버전별로 준다.
 * 문항 개수와 순서, 답이 들어갈 칸은 코드가 정하고 서버는 글과 선택지만 바꾼다.
 * 서버 값이 없거나 모양이 다르면 그 칸만 아래 기본값을 쓴다. 기본값은 전화 인터뷰 양식이다. 구버전 문항의 13–15번과 마지막 단계 설명은 사용하지 않는다.
 */
export type SurveyQuestion = {
  label: string;
  options?: string[];
  minLabel?: string;
  maxLabel?: string;
  placeholder?: string;
  error?: string;
};

export type SurveyStepText = { title: string; intro?: string };

export const SURVEY_FIELDS = [
  'childAgeBand',
  'childEngagement',
  'inputUnderstanding',
  'helpNeeded',
  'childReactions',
  'disruptions',
  'reportHelpfulness',
  'bestAspect',
  'topPriority',
  'retryInterest',
  'oneLineReview',
  'reviewUsageConsent',
  'interviewParticipation',
  'interviewPhone',
  'interviewContactConsent',
] as const;
export type SurveyField = (typeof SURVEY_FIELDS)[number];

export type SurveyForm = {
  /** 서버 문항 버전. 기본 문항이면 null이고 제출 때 보내지 않는다. */
  version: number | null;
  steps: SurveyStepText[];
  questions: Record<SurveyField, SurveyQuestion>;
};

export const DEFAULT_SURVEY_FORM: SurveyForm = {
  version: null,
  steps: [
    { title: '아이는 어떻게 참여했나요?', intro: '정답은 없어요. 옆에서 보신 아이의 실제 반응만 알려 주세요.' },
    { title: '체험하는 동안은 어땠나요?' },
    { title: '좋았던 점과 아쉬운 점' },
    {
      title: '한 줄 후기와 전화 인터뷰',
      intro:
        '한 줄 후기와 전화 인터뷰 신청은 선택이에요. 인터뷰를 신청하지 않아도 체험 후기를 남길 수 있어요.',
    },
  ],
  questions: {
    childAgeBand: { label: '함께 체험한 아이는 몇 살인가요?', options: CHILD_AGE_BAND_OPTIONS, error: '아이 나이를 골라 주세요.' },
    childEngagement: {
      label: '아이의 몰입도는 어땠나요?',
      minLabel: '금방 다른 곳으로 관심이 갔어요',
      maxLabel: '끝까지 집중했어요',
      error: '몰입도를 골라 주세요.',
    },
    inputUnderstanding: {
      label: '아이는 자기 말이 이야기에 반영된 것을 어떻게 받아들였나요?',
      options: INPUT_UNDERSTANDING_OPTIONS,
      error: '아이의 반응을 골라 주세요.',
    },
    helpNeeded: { label: '아이가 답할 때 어느 정도 도움이 필요했나요?', options: HELP_NEEDED_OPTIONS, error: '도움 정도를 골라 주세요.' },
    childReactions: { label: '체험 중 아이가 보인 반응', options: CHILD_REACTION_OPTIONS, error: '아이가 보인 반응을 골라 주세요.' },
    disruptions: { label: '불편하거나 흐름이 끊긴 순간이 있었나요?', options: DISRUPTION_OPTIONS, error: '불편했던 점을 골라 주세요.' },
    reportHelpfulness: {
      label: '보호자 리포트가 아이와 대화를 이어가는 데 얼마나 도움이 되었나요?',
      minLabel: '전혀 도움이 되지 않았어요',
      maxLabel: '매우 도움이 되었어요',
      error: '도움 정도를 골라 주세요.',
    },
    bestAspect: { label: '같이 체험하면서 가장 좋았던 점은 무엇인가요?', options: BEST_ASPECT_OPTIONS, error: '가장 좋았던 점을 골라 주세요.' },
    topPriority: { label: '가장 먼저 고쳤으면 하는 점 한 가지', placeholder: '예: 질문에 답을 기다리는 시간이 길었어요' },
    retryInterest: {
      label: '다음 동화가 나오면 아이와 다시 체험하고 싶으신가요?',
      options: RETRY_INTEREST_OPTIONS,
      error: '다시 체험할 생각이 있는지 골라 주세요.',
    },
    oneLineReview: { label: '다른 부모님께 Q-Story를 한 문장으로 소개한다면?', placeholder: '예: 아이가 직접 질문하며 참여하는 동화예요' },
    reviewUsageConsent: { label: '한 줄 후기를 어떻게 써도 될까요?', options: REVIEW_USAGE_CONSENT_OPTIONS, error: '후기를 써도 되는지 골라 주세요.' },
    interviewParticipation: { label: '초기 서비스 개선을 위한 간단한 전화 인터뷰를 부탁드리고 싶어요. 참여 가능하실까요? (선택)', options: ['예', '아니요'] },
    interviewPhone: { label: '연락받으실 휴대전화 번호', placeholder: '010-0000-0000', error: '010으로 시작하는 휴대전화 번호 11자리를 입력해 주세요.' },
    interviewContactConsent: {
      label: '인터뷰 일정 안내를 위한 휴대전화 번호 수집·이용 및 연락에 동의합니다. (인터뷰 신청 시 필수)',
      error: '인터뷰를 신청하려면 연락 동의가 필요해요. 신청하지 않으려면 아니요를 골라 주세요.',
    },
  },
};

const TEXT_KEYS = ['minLabel', 'maxLabel', 'placeholder', 'error'] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown, fallback: string | undefined): string | undefined {
  return typeof value === 'string' && value.trim() ? value : fallback;
}

/** 선택지는 개수가 달라도 되지만 하나라도 빈 글이 있으면 기본 선택지를 쓴다. */
function options(value: unknown, fallback: string[] | undefined): string[] | undefined {
  if (!fallback) return undefined;
  if (!Array.isArray(value) || value.length === 0) return fallback;
  return value.every((item) => typeof item === 'string' && item.trim()) ? (value as string[]) : fallback;
}

function question(raw: unknown, base: SurveyQuestion): SurveyQuestion {
  if (!isRecord(raw)) return base;
  const result: SurveyQuestion = { ...base };
  for (const key of TEXT_KEYS) {
    if (base[key] !== undefined) result[key] = text(raw[key], base[key]);
  }
  result.label = text(raw.label, base.label) ?? base.label;
  if (base.options) result.options = options(raw.options, base.options);
  return result;
}

/** 서버 응답 {version, content}를 화면이 쓸 문항으로. 모르는 모양이면 기본 문항이다. */
export function parseSurveyForm(raw: unknown): SurveyForm {
  if (!isRecord(raw) || typeof raw.version !== 'number' || !isRecord(raw.content)) return DEFAULT_SURVEY_FORM;
  const { steps, questions } = raw.content;
  const interviewSchema = raw.content.schema === 'PHONE_INTERVIEW_V1';
  const serverSteps = Array.isArray(steps) && steps.length === DEFAULT_SURVEY_FORM.steps.length ? steps : [];
  return {
    version: raw.version,
    steps: DEFAULT_SURVEY_FORM.steps.map((base, index) => {
      if (index === 3 && !interviewSchema) return base;
      const step = serverSteps[index];
      if (!isRecord(step)) return base;
      return { title: text(step.title, base.title) ?? base.title, intro: text(step.intro, base.intro) };
    }),
    questions: Object.fromEntries(
      SURVEY_FIELDS.map((field) => [field, question(isRecord(questions) && (!field.startsWith('interview') || interviewSchema) ? questions[field] : undefined, DEFAULT_SURVEY_FORM.questions[field])]),
    ) as SurveyForm['questions'],
  };
}
