import { useState } from 'react';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { ActionButton, Modal, ModalBody, storybookTheme } from '@/shared/ui';

import { useCompletionSurvey } from '../model/use-completion-survey';
import type { SurveyForm } from '../model/survey-form';
import { useSurveyForm } from '../model/use-survey-form';
import { MultiChoiceQuestion, ScaleQuestion, SingleChoiceQuestion, TextQuestion } from './question-controls';

function toggle(values: string[], option: string) {
  return values.includes(option) ? values.filter((v) => v !== option) : [...values, option];
}

type Form = ReturnType<typeof useCompletionSurvey>;
type FieldError = (valid: boolean, message?: string) => string | undefined;
type Questions = SurveyForm['questions'];

/** 한 단계 - 이 단계 답이 다 찼는지, 문항들. 단계 제목과 문항 글은 서버 문항(survey-form.ts)에서 온다. */
type Step = {
  valid: (form: Form) => boolean;
  render: (form: Form, error: FieldError, q: Questions) => ReactNode;
};

/**
 * 15문항을 4단계로 - 한 화면에 3~5문항만 보이게 한다(10/24 QA: 한 장에 15문항이라 스크롤이 너무 길고 문항 구분이 안 됨).
 * 문항 번호는 단계를 넘어 1~15로 이어진다(대표 QA에서 정한 Q1~Q15와 같은 번호).
 */
const STEPS: Step[] = [
  {
    valid: (f) =>
      f.childAgeBand.length > 0 && f.childEngagement !== null && f.inputUnderstanding.length > 0 && f.helpNeeded.length > 0,
    render: (f, error, q) => (
      <>
        <SingleChoiceQuestion
          number={1}
          label={q.childAgeBand.label}
          options={q.childAgeBand.options ?? []}
          value={f.childAgeBand}
          onChange={f.setChildAgeBand}
          errorText={error(f.childAgeBand.length > 0, q.childAgeBand.error)}
        />
        <ScaleQuestion
          number={2}
          label={q.childEngagement.label}
          minLabel={q.childEngagement.minLabel ?? ''}
          maxLabel={q.childEngagement.maxLabel ?? ''}
          value={f.childEngagement}
          onChange={f.setChildEngagement}
          errorText={error(f.childEngagement !== null, q.childEngagement.error)}
        />
        <SingleChoiceQuestion
          number={3}
          label={q.inputUnderstanding.label}
          options={q.inputUnderstanding.options ?? []}
          value={f.inputUnderstanding}
          onChange={f.setInputUnderstanding}
          errorText={error(f.inputUnderstanding.length > 0, q.inputUnderstanding.error)}
        />
        <SingleChoiceQuestion
          number={4}
          label={q.helpNeeded.label}
          options={q.helpNeeded.options ?? []}
          value={f.helpNeeded}
          onChange={f.setHelpNeeded}
          errorText={error(f.helpNeeded.length > 0, q.helpNeeded.error)}
        />
      </>
    ),
  },
  {
    valid: (f) => f.childReactionsValid && f.disruptions.length > 0 && f.reportHelpfulness !== null,
    render: (f, error, q) => (
      <>
        <MultiChoiceQuestion
          number={5}
          label={q.childReactions.label}
          options={q.childReactions.options ?? []}
          values={f.childReactions}
          onToggle={(option) => f.setChildReactions(toggle(f.childReactions, option))}
          allowOther
          otherValue={f.childReactionsOtherText}
          onOtherChange={f.setChildReactionsOtherText}
          errorText={error(f.childReactionsValid, q.childReactions.error)}
        />
        <MultiChoiceQuestion
          number={6}
          label={q.disruptions.label}
          options={q.disruptions.options ?? []}
          values={f.disruptions}
          onToggle={(option) => f.setDisruptions(toggle(f.disruptions, option))}
          errorText={error(f.disruptions.length > 0, q.disruptions.error)}
        />
        <ScaleQuestion
          number={7}
          label={q.reportHelpfulness.label}
          minLabel={q.reportHelpfulness.minLabel ?? ''}
          maxLabel={q.reportHelpfulness.maxLabel ?? ''}
          value={f.reportHelpfulness}
          onChange={f.setReportHelpfulness}
          errorText={error(f.reportHelpfulness !== null, q.reportHelpfulness.error)}
        />
      </>
    ),
  },
  {
    valid: (f) => f.bestAspectValid && f.retryInterest.length > 0,
    render: (f, error, q) => (
      <>
        <SingleChoiceQuestion
          number={8}
          label={q.bestAspect.label}
          options={q.bestAspect.options ?? []}
          value={f.bestAspect}
          onChange={f.setBestAspect}
          allowOther
          otherValue={f.bestAspectOtherText}
          onOtherChange={f.setBestAspectOtherText}
          errorText={error(f.bestAspectValid, q.bestAspect.error)}
        />
        <TextQuestion
          number={9}
          label={q.topPriority.label}
          value={f.topPriority}
          onChange={f.setTopPriority}
          placeholder={q.topPriority.placeholder ?? ''}
        />
        <SingleChoiceQuestion
          number={10}
          label={q.retryInterest.label}
          options={q.retryInterest.options ?? []}
          value={f.retryInterest}
          onChange={f.setRetryInterest}
          errorText={error(f.retryInterest.length > 0, q.retryInterest.error)}
        />
      </>
    ),
  },
  {
    valid: (f) => f.reviewUsageConsent.length > 0 && f.wantsNextStories.length > 0 && f.contactConsent.length > 0,
    render: (f, error, q) => (
      <>
        <TextQuestion
          number={11}
          label={q.oneLineReview.label}
          value={f.oneLineReview}
          onChange={f.setOneLineReview}
          placeholder={q.oneLineReview.placeholder ?? ''}
        />
        <SingleChoiceQuestion
          number={12}
          label={q.reviewUsageConsent.label}
          options={q.reviewUsageConsent.options ?? []}
          value={f.reviewUsageConsent}
          onChange={f.setReviewUsageConsent}
          errorText={error(f.reviewUsageConsent.length > 0, q.reviewUsageConsent.error)}
        />
        <SingleChoiceQuestion
          number={13}
          label={q.wantsNextStories.label}
          options={q.wantsNextStories.options ?? []}
          value={f.wantsNextStories}
          onChange={f.setWantsNextStories}
          errorText={error(f.wantsNextStories.length > 0, q.wantsNextStories.error)}
        />
        <TextQuestion
          number={14}
          label={q.contact.label}
          value={f.contact}
          onChange={f.setContact}
          placeholder={q.contact.placeholder ?? ''}
        />
        <SingleChoiceQuestion
          number={15}
          label={q.contactConsent.label}
          options={q.contactConsent.options ?? []}
          value={f.contactConsent}
          onChange={f.setContactConsent}
          errorText={error(f.contactConsent.length > 0, q.contactConsent.error)}
        />
      </>
    ),
  },
];

/**
 * 완주 후 부모 리포트 화면의 "1분 체험 후기 남기기"가 여는 인앱 설문. 문항은 기존 Google Form과
 * 동일하게 유지한다 - 이미 쌓인 응답과 비교할 수 있어야 하기 때문이다. 선택 사항이라 건너뛸 수 있다.
 * 크기는 Modal size="form"(640 너비, 화면에 맞춘 고정 높이)이라 단계가 바뀌어도 카드 크기가 그대로다.
 */
export function CompletionSurveyModal({
  visible,
  storyId,
  onClose,
}: {
  visible: boolean;
  storyId: string;
  onClose: () => void;
}) {
  const survey = useSurveyForm(visible);
  const form = useCompletionSurvey(storyId, survey.version);
  const [step, setStep] = useState(0);
  // 이 단계에서 "다음"을 한 번 눌렀으면 빈 문항을 표시한다.
  const [checkedStep, setCheckedStep] = useState<number | null>(null);
  // 휴대폰 세로 - 버튼을 한 줄에 꽉 채우고 "나중에 할게요"는 그 아래로(한 줄에 셋이면 넘쳤다).
  const narrow = useWindowDimensions().width < NARROW_WIDTH;

  if (!visible) return null;

  if (form.submitted) {
    return (
      <Modal
        visible
        eyebrow="후기 감사해요"
        title="응답해 주셔서 감사합니다"
        positiveAction={{ label: '닫기', onPress: onClose }}
        accessibilityLabel="체험 후기 제출 완료"
      >
        <ModalBody>
          보호자의 의견은 다음 동화와 보호자 리포트를 고치는 데 반영할게요. 체험단 안내를
          신청하셨다면 다음 이야기가 준비되는 대로 연락드릴게요.
        </ModalBody>
      </Modal>
    );
  }

  const current = STEPS[step];
  const stepText = survey.steps[step];
  const isLast = step === STEPS.length - 1;
  const showErrors = checkedStep === step && !current.valid(form);
  const error: FieldError = (valid, message) => (checkedStep === step && !valid ? (message ?? '답을 골라 주세요.') : undefined);

  const handleSkip = () => {
    form.reset();
    setStep(0);
    setCheckedStep(null);
    onClose();
  };
  const goNext = () => {
    if (!current.valid(form)) {
      setCheckedStep(step);
      return;
    }
    if (isLast) {
      void form.submit();
      return;
    }
    setStep(step + 1);
    setCheckedStep(null);
  };
  const goBack = () => {
    setStep(step - 1);
    setCheckedStep(null);
  };

  const skip = (
    <Pressable accessibilityRole="button" onPress={handleSkip} hitSlop={8}>
      <Text style={styles.skip}>나중에 할게요</Text>
    </Pressable>
  );
  const footer = (
    <View style={[styles.footer, narrow && styles.footerNarrow]}>
      {narrow ? null : skip}
      <View style={[styles.footerButtons, narrow && styles.footerButtonsNarrow]}>
        {step > 0 ? (
          <View style={[styles.footerButton, narrow && styles.footerButtonNarrow]}>
            <ActionButton
              variant="secondaryFull"
              size="lg"
              label="이전"
              onPress={goBack}
              disabled={form.submitting}
            />
          </View>
        ) : null}
        <View style={[styles.footerButton, styles.footerPrimary, narrow && styles.footerButtonNarrow]}>
          <ActionButton
            variant="primary"
            label={isLast ? '후기 보내기' : '다음'}
            onPress={goNext}
            disabled={form.submitting}
            loading={form.submitting}
          />
        </View>
      </View>
      {narrow ? skip : null}
    </View>
  );

  return (
    <Modal
      visible
      size="form"
      pinActions
      eyebrow="1분 체험 후기"
      title={stepText.title}
      footer={footer}
      bodyKey={step}
      actionsNote={
        showErrors ? (
          <Text style={styles.stepError}>빨간 테두리 문항을 채워 주세요.</Text>
        ) : form.error ? (
          <Text style={styles.stepError}>{form.error}</Text>
        ) : null
      }
      accessibilityLabel="체험 후기 설문"
    >
      <View style={styles.body}>
        <View style={styles.progressRow} accessibilityLabel={`${STEPS.length}단계 중 ${step + 1}단계`}>
          <View style={styles.progress}>
            {STEPS.map((_, index) => (
              <View key={index} style={[styles.progressSegment, index <= step && styles.progressSegmentDone]} />
            ))}
          </View>
          <Text style={styles.progressText}>
            {step + 1} / {STEPS.length}
          </Text>
        </View>
        {stepText.intro ? <Text style={styles.intro}>{stepText.intro}</Text> : null}
        <View style={styles.questions}>{current.render(form, error, survey.questions)}</View>
      </View>
    </Modal>
  );
}

const c = storybookTheme.color;
const NARROW_WIDTH = 480;

const styles = StyleSheet.create({
  body: { gap: 12 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  progress: { flex: 1, flexDirection: 'row', gap: 6 },
  progressSegment: { flex: 1, height: 6, borderRadius: 3, backgroundColor: c.disabledBackground },
  progressSegmentDone: { backgroundColor: c.primary },
  progressText: { fontSize: storybookTheme.type.xs, color: c.onLightMuted, fontVariant: ['tabular-nums'] },
  intro: { fontSize: storybookTheme.type.sm, lineHeight: 21, color: c.onLightBody },
  questions: { gap: 12 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  skip: { fontSize: storybookTheme.type.sm, color: c.onLightMuted, textDecorationLine: 'underline', textAlign: 'center' },
  footerNarrow: { flexDirection: 'column', alignItems: 'stretch', gap: 10 },
  footerButtons: { flexDirection: 'row', gap: 8, flexShrink: 1 },
  footerButtonsNarrow: { alignSelf: 'stretch' },
  footerButtonNarrow: { flex: 1, minWidth: 0 },
  footerButton: { minWidth: 96 },
  footerPrimary: { minWidth: 132 },
  stepError: { fontSize: storybookTheme.type.xs, color: c.error, textAlign: 'right' },
});
