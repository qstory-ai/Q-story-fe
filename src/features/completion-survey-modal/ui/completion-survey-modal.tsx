import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useNavigate } from 'react-router-dom';

import { Modal, ModalBody, WebPillButton, WebTopBar, useWebScale, webColors } from '@/shared/ui';
import { useAuth } from '@/entities/auth';

import type { SurveyExperiencedBy } from '../api/completion-survey-api';
import { useCompletionSurvey } from '../model/use-completion-survey';
import { useSurveyForm } from '../model/use-survey-form';
import { interviewPhone } from '../model/interview';
import { MultiChoiceQuestion, OptionRow, QuestionBlock, ScaleQuestion, SingleChoiceQuestion, SurveyInput, TextQuestion } from './question-controls';
import { SurveySaveProposal, type SurveyStoryPreview } from './survey-save-proposal';

function toggle(values: string[], option: string) {
  return values.includes(option) ? values.filter((v) => v !== option) : [...values, option];
}

const WHO_OPTIONS: { value: SurveyExperiencedBy; label: string }[] = [
  { value: 'CHILD', label: '아이가 직접 이용했어요' },
  { value: 'GUARDIAN_ONLY', label: '보호자만 둘러봤어요' },
];

/**
 * 완주 후 부모 리포트 화면의 "1분 체험 후기 남기기"가 여는 체험 후기. 웹사이트 개편 시안 FB-01·FB-02·FB-04를 따른
 * 한 장짜리 화면이다. 첫 질문 "오늘 누가 체험했나요?"에 답하기 전에는 그 질문만 보이고(FB-01), 답하면 공통 후기 12문항과
 * 전화 인터뷰 카드가 아래로 이어진다(FB-02·FB-04). 문항 글과 선택지는 서버 문항(survey-form.ts)이다.
 * 로그인하지 않은 체험에서 보내면 기록 저장을 권하는 화면(FB-05)을, 로그인했으면 감사 모달을 보여 준다.
 */
export function CompletionSurveyModal({
  visible,
  storyId,
  onClose,
  preview,
}: {
  visible: boolean;
  storyId: string;
  onClose: () => void;
  /** FB-05 미리보기 카드에 넣을 실제 이야기(제목·그림·아이 질문). 없으면 카드 없이 문구만 보인다. */
  preview?: SurveyStoryPreview;
}) {
  const survey = useSurveyForm(visible);
  const form = useCompletionSurvey(storyId, survey.version);
  const { state: auth } = useAuth();
  const navigate = useNavigate();
  const { s, text, phone } = useWebScale();
  const [checked, setChecked] = useState(false);

  // 열려 있는 동안 뒤 화면(리포트)이 같이 스크롤되지 않게 막는다.
  useEffect(() => {
    if (!visible || typeof document === 'undefined') return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [visible]);

  if (!visible || typeof document === 'undefined') return null;

  const close = () => {
    if (form.submitting) return;
    form.reset();
    setChecked(false);
    onClose();
  };

  if (form.submitted) {
    if (auth.status !== 'authenticated') {
      return createPortal(
        <View style={[styles.overlay, overlayFixed]}>
          <SurveySaveProposal
            preview={preview}
            onSignup={() => navigate('/signup?role=parent&next=/reports')}
            onLogin={() => navigate('/login?next=/reports')}
            onBrowse={() => navigate('/library')}
            onFinish={close}
          />
        </View>,
        document.body,
      );
    }
    return (
      <Modal
        visible
        eyebrow="후기 감사해요"
        title="응답해 주셔서 감사합니다"
        positiveAction={{ label: '닫기', onPress: close }}
        accessibilityLabel="체험 후기 제출 완료"
      >
        <ModalBody>
          보호자의 의견은 다음 동화와 보호자 리포트를 고치는 데 반영할게요.
          {form.interviewParticipation === 'YES' ? ' 전화 인터뷰를 신청해 주셔서 감사합니다. 남겨주신 번호로 연락드려 통화 시간을 함께 정할게요.' : ''}
        </ModalBody>
      </Modal>
    );
  }

  const q = survey.questions;
  const f = form;
  const error = (valid: boolean, message?: string) => (checked && !valid ? (message ?? '답을 골라 주세요.') : undefined);
  const answeredWho = f.experiencedBy !== null;
  const num = (n: number) => (f.guardianOnly ? n - 5 : n);

  const submit = () => {
    if (!f.canSubmit) {
      setChecked(true);
      return;
    }
    void f.submit();
  };

  const gap = Math.round(28 * Math.max(s, 0.8));

  return createPortal(
    <View style={[styles.overlay, overlayFixed]} accessibilityViewIsModal aria-modal accessibilityLabel="체험 후기 설문">
      <WebTopBar onBrowse={() => navigate('/library')} />
      <ScrollView style={styles.scroll} contentContainerStyle={[styles.scrollContent, { paddingHorizontal: phone ? 16 : 32, paddingTop: Math.round(84 * s), paddingBottom: Math.round(120 * s) }]}>
        <View style={[styles.column, { gap }]}>
          <View style={styles.heading}>
            <Text style={[text.h2, styles.title]} accessibilityRole="header">더 좋은 Q-Story를 함께 만들어 주세요</Text>
            <Text style={[text.bodyL, styles.lead]}>부모님의 솔직한 의견과 생생한 이용 경험이 큰 도움이 됩니다.</Text>
          </View>

          <QuestionBlock label="오늘 누가 체험했나요?" errorText={error(answeredWho)}>
            <View accessibilityRole="radiogroup" style={styles.rows}>
              {WHO_OPTIONS.map((option) => (
                <OptionRow
                  key={option.value}
                  label={option.label}
                  selected={f.experiencedBy === option.value}
                  tinted={!answeredWho}
                  onPress={() => f.setExperiencedBy(option.value)}
                />
              ))}
            </View>
          </QuestionBlock>

          {answeredWho ? (
            <>
              <SingleChoiceQuestion number={1} label={q.childAgeBand.label} options={q.childAgeBand.options ?? []}
                value={f.childAgeBand} onChange={f.setChildAgeBand} errorText={error(f.childAgeBand.length > 0, q.childAgeBand.error)} />
              {/* 보호자만 체험했으면 아이를 지켜본 2~6번은 묻지 않고 번호를 당긴다. */}
              {f.guardianOnly ? null : (
                <>
                  <ScaleQuestion number={2} label={q.childEngagement.label} minLabel={q.childEngagement.minLabel ?? ''} maxLabel={q.childEngagement.maxLabel ?? ''}
                    value={f.childEngagement} onChange={f.setChildEngagement} errorText={error(f.childEngagement !== null, q.childEngagement.error)} />
                  <SingleChoiceQuestion number={3} label={q.inputUnderstanding.label} options={q.inputUnderstanding.options ?? []}
                    value={f.inputUnderstanding} onChange={f.setInputUnderstanding} errorText={error(f.inputUnderstanding.length > 0, q.inputUnderstanding.error)} />
                  <SingleChoiceQuestion number={4} label={q.helpNeeded.label} options={q.helpNeeded.options ?? []}
                    value={f.helpNeeded} onChange={f.setHelpNeeded} errorText={error(f.helpNeeded.length > 0, q.helpNeeded.error)} />
                  <MultiChoiceQuestion number={5} label={q.childReactions.label} options={q.childReactions.options ?? []}
                    values={f.childReactions} onToggle={(option) => f.setChildReactions(toggle(f.childReactions, option))}
                    allowOther otherValue={f.childReactionsOtherText} onOtherChange={f.setChildReactionsOtherText}
                    errorText={error(f.childReactionsValid, q.childReactions.error)} />
                  <MultiChoiceQuestion number={6} label={q.disruptions.label} options={q.disruptions.options ?? []}
                    values={f.disruptions} onToggle={(option) => f.setDisruptions(toggle(f.disruptions, option))}
                    errorText={error(f.disruptions.length > 0, q.disruptions.error)} />
                </>
              )}
              <ScaleQuestion number={num(7)} label={q.reportHelpfulness.label} minLabel={q.reportHelpfulness.minLabel ?? ''} maxLabel={q.reportHelpfulness.maxLabel ?? ''}
                value={f.reportHelpfulness} onChange={f.setReportHelpfulness} errorText={error(f.reportHelpfulness !== null, q.reportHelpfulness.error)} />
              <SingleChoiceQuestion number={num(8)} label={q.bestAspect.label} options={q.bestAspect.options ?? []}
                value={f.bestAspect} onChange={f.setBestAspect} allowOther otherValue={f.bestAspectOtherText} onOtherChange={f.setBestAspectOtherText}
                errorText={error(f.bestAspectValid, q.bestAspect.error)} />
              <TextQuestion number={num(9)} label={q.topPriority.label} value={f.topPriority} onChange={f.setTopPriority} placeholder={q.topPriority.placeholder ?? ''} />
              <SingleChoiceQuestion number={num(10)} label={q.retryInterest.label} options={q.retryInterest.options ?? []}
                value={f.retryInterest} onChange={f.setRetryInterest} errorText={error(f.retryInterest.length > 0, q.retryInterest.error)} />
              <TextQuestion number={num(11)} label={q.oneLineReview.label} value={f.oneLineReview} onChange={f.setOneLineReview} placeholder={q.oneLineReview.placeholder ?? ''} />
              <SingleChoiceQuestion number={num(12)} label={q.reviewUsageConsent.label} options={q.reviewUsageConsent.options ?? []}
                value={f.reviewUsageConsent} onChange={f.setReviewUsageConsent} errorText={error(f.reviewUsageConsent.length > 0, q.reviewUsageConsent.error)} />

              {/* FB-04 - 전화 인터뷰 신청. "네"를 고르면 같은 카드 안에 번호와 연락 동의가 이어진다. */}
              <QuestionBlock
                number={num(13)}
                label="부모님의 이야기를 더 듣고 싶어요"
                description="실제 이용 경험을 서비스 개선에 반영하고 싶어요. 짧은 전화 인터뷰에 참여해 주실 수 있을까요?"
                errorText={f.interviewParticipation === 'YES' ? error(f.interviewValid, interviewPhone(f.interviewPhone) === null ? q.interviewPhone.error : q.interviewContactConsent.error) : undefined}
              >
                <View accessibilityRole="radiogroup" style={styles.rows}>
                  <OptionRow label="네, 참여할 의향이 있어요." selected={f.interviewParticipation === 'YES'} onPress={() => f.setInterviewParticipation('YES')} />
                  <OptionRow label="이번에는 참여하기 어려워요." selected={f.interviewParticipation === 'NO'} onPress={() => f.setInterviewParticipation('NO')} />
                </View>
                {f.interviewParticipation === 'YES' ? (
                  <View style={[styles.interview, { gap: Math.round(12 * Math.max(s, 0.8)) }]}>
                    <Text style={[text.title, styles.title]}>{q.interviewPhone.label}</Text>
                    <SurveyInput accessibilityLabel={q.interviewPhone.label} value={f.interviewPhone} onChangeText={f.setInterviewPhone}
                      placeholder={q.interviewPhone.placeholder} keyboardType="phone-pad" autoComplete="tel" maxLength={32}
                      invalid={checked && interviewPhone(f.interviewPhone) === null} />
                    <Text style={[text.bodyS, styles.muted]}>참여 의사를 남겨주시면 인터뷰 일정과 진행 방법을 별도로 안내드려요.</Text>
                    <OptionRow multiple label={q.interviewContactConsent.label} selected={f.interviewContactConsent}
                      onPress={() => f.setInterviewContactConsent(!f.interviewContactConsent)} />
                  </View>
                ) : null}
              </QuestionBlock>
            </>
          ) : null}

          <View style={[styles.actions, phone && styles.actionsStack]}>
            {answeredWho ? (
              <WebPillButton label="후기 제출하기" onPress={submit} loading={f.submitting} />
            ) : null}
            <WebPillButton variant="secondary" label="나중에 할게요" onPress={close} disabled={f.submitting} />
          </View>
          {checked && !f.canSubmit ? (
            <Text style={[text.bodyS, styles.errorText]} accessibilityLiveRegion="polite">빨간 테두리 문항을 채워 주세요.</Text>
          ) : f.error ? (
            <Text style={[text.bodyS, styles.errorText]} accessibilityLiveRegion="polite">{f.error}</Text>
          ) : null}
        </View>
      </ScrollView>
    </View>,
    document.body,
  );
}

/** RN 스타일 타입에 없는 fixed - 리더·홈 레이아웃과 상관없이 화면 전체를 덮는다. */
const overlayFixed = { position: 'fixed' } as unknown as ViewStyle;

const styles = StyleSheet.create({
  overlay: { top: 0, left: 0, right: 0, bottom: 0, zIndex: 1000, backgroundColor: webColors.white },
  scroll: { flex: 1 },
  scrollContent: { alignItems: 'center' },
  column: { width: '100%', maxWidth: 960 },
  heading: { gap: 12 },
  title: { color: webColors.neutral900 },
  lead: { color: webColors.neutral700 },
  muted: { color: webColors.neutral500 },
  rows: { gap: 8 },
  interview: { marginTop: 12 },
  actions: { flexDirection: 'row', gap: 12, flexWrap: 'wrap' },
  actionsStack: { flexDirection: 'column', alignItems: 'stretch' },
  errorText: { color: webColors.error },
});
