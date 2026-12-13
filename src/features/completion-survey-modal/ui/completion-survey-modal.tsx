import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useNavigate } from 'react-router-dom';

import { Modal, ModalBody, WebPillButton, WebTopBar, useWebScale, webColors } from '@/shared/ui';
import { useAuth } from '@/entities/auth';

import { useCompletionSurvey } from '../model/use-completion-survey';
import { interviewPhone } from '../model/interview';
import {
  AGE_OPTIONS, DISRUPTION_OPTIONS, ENJOYMENT_OPTIONS, HELP_OPTIONS, INTEREST_OPTIONS, RETRY_OPTIONS,
  REVIEW_USAGE_OPTIONS, TRY_WITH_CHILD_OPTIONS, VALUE_OPTIONS, WHO_OPTIONS,
  bestAspectAnswered, disruptionsAnswered, hasDisruption, retryAnswered, reviewUsageAnswered, surveyProgress, toggleDisruption,
} from '../model/short-survey';
import { MultiChoiceQuestion, OptionRow, QuestionBlock, SingleChoiceQuestion, SurveyInput } from './question-controls';
import { SurveySaveProposal } from './survey-save-proposal';

/**
 * 완주 후 보호자 리포트의 "1분 체험 후기". 웹사이트 개편 시안 05 수정안을 따른다.
 * - FB-01(2095:707): 보라 바탕 첫 화면. "오늘 누가 체험했나요?" 하나만 묻고 "다음으로 →"로 넘어간다
 * - FB-02(2095:721): 보라 머리띠 아래 문항 카드. 아래에 진행률 바가 붙어 있다
 *   아이가 직접 이용했으면 나이(모를 때만)와 1~5번, 보호자만 둘러봤으면 1~3번을 묻는다(노션 QA 카드, 12-12)
 *   두 갈래 모두 뒤에 한 문장 소개, 후기 사용 동의(소개를 적었을 때만), 전화 인터뷰가 붙는다
 * 로그인하지 않은 체험에서 보내면 기록 저장을 권하는 화면(FB-05)을, 로그인했으면 감사 모달을 보여 준다.
 */
export function CompletionSurveyModal({
  visible,
  storyId,
  onClose,
  childAgeBand,
  initialEnjoyment = null,
}: {
  visible: boolean;
  storyId: string;
  onClose: () => void;
  /** 이미 아는 아이 나이(서버 나이 목록 값). 있으면 나이 문항을 묻지 않는다. */
  childAgeBand?: string;
  /** 리포트 "05 · 1분 후기" 카드에서 고른 즐거움 답. 열 때 그 답을 미리 채운다. */
  initialEnjoyment?: string | null;
}) {
  const form = useCompletionSurvey(storyId, childAgeBand);
  const { state: auth } = useAuth();
  const navigate = useNavigate();
  const { s, text, phone, narrow } = useWebScale();
  const [step, setStep] = useState<'intro' | 'form'>('intro');
  const [checked, setChecked] = useState(false);
  const [headerBottom, setHeaderBottom] = useState(0);
  // 열리는 순간에만 카드에서 고른 답을 채운다(렌더 중 이전 값 비교 - effect 안 setState를 피한다).
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible && initialEnjoyment) form.set('childEnjoyment', initialEnjoyment);
  }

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
    setStep('intro');
    setChecked(false);
    onClose();
  };

  if (form.submitted) {
    if (auth.status !== 'authenticated') {
      return createPortal(
        <View style={[styles.overlay, overlayFixed]}>
          <SurveySaveProposal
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
          {form.answers.interviewParticipation === 'YES' ? ' 전화 인터뷰를 신청해 주셔서 감사합니다. 남겨주신 번호로 연락드려 통화 시간을 함께 정할게요.' : ''}
        </ModalBody>
      </Modal>
    );
  }

  const a = form.answers;
  const askAge = !childAgeBand;
  const progress = surveyProgress(a, askAge);
  const k = Math.max(s, 0.8);
  const error = (valid: boolean, message = '답을 골라 주세요.') => (checked && !valid ? message : undefined);
  const pad = phone ? 16 : 32;

  const whoRows = (large: boolean) => (
    <View accessibilityRole="radiogroup" style={styles.rows}>
      {WHO_OPTIONS.map((option) => (
        <OptionRow
          key={option.value}
          label={option.label}
          large={large}
          tinted={large}
          selected={a.experiencedBy === option.value}
          onPress={() => form.setExperiencedBy(option.value)}
        />
      ))}
    </View>
  );

  if (step === 'intro') {
    const next = () => {
      if (a.experiencedBy === null) { setChecked(true); return; }
      setChecked(false);
      setStep('form');
    };
    return createPortal(
      <View style={[styles.overlay, styles.brand, overlayFixed]} accessibilityViewIsModal aria-modal accessibilityLabel="체험 후기 설문">
        <WebTopBar tone="brand" onBrowse={() => navigate('/library')} />
        {narrow ? null : (
          <>
            <Image source={{ uri: '/guardian/deco-purple.webp' }} style={[styles.deco, { width: 264 * s, height: 264 * s, left: 12 * s, top: 789 * s }]} accessibilityElementsHidden importantForAccessibility="no" />
            <Image source={{ uri: '/guardian/deco-pink.webp' }} style={[styles.deco, { width: 421 * s, height: 421 * s, left: 1608 * s, top: 789 * s }]} accessibilityElementsHidden importantForAccessibility="no" />
            <Image source={{ uri: '/guardian/qdori-hello.webp' }} style={[styles.deco, { width: 240 * s, height: 240 * s, left: 1430 * s, top: 300 * s }]} accessibilityElementsHidden importantForAccessibility="no" />
          </>
        )}
        <ScrollView style={styles.scroll} contentContainerStyle={[styles.scrollContent, { paddingHorizontal: pad, paddingTop: Math.round(84 * s), paddingBottom: Math.round(40 * s) }]}>
          <View style={[styles.introColumn, { gap: Math.round(32 * k) }]}>
            <View style={{ gap: Math.round(16 * k) }}>
              <View style={[styles.chip, { paddingHorizontal: Math.round(18 * k), paddingVertical: Math.round(8 * k) }]}>
                <Text style={[text.bodySBold, styles.white]}>⏱ 약 1분</Text>
              </View>
              <Text style={[text.h2, styles.white]} accessibilityRole="header">더 좋은 Q-Story를 함께 만들어 주세요</Text>
              <Text style={[text.bodyL, styles.onBrand]}>부모님의 솔직한 의견과 생생한 이용 경험이 큰 도움이 됩니다.</Text>
            </View>

            <View style={[styles.introCard, { padding: Math.round(32 * k), gap: Math.round(12 * k) }, checked && a.experiencedBy === null && styles.introCardError]}>
              <ProgressRow current={progress.current} total={progress.total} barWidth={phone ? 160 : Math.round(700 * k)} height={8} small />
              <Text style={[text.h4, styles.ink]}>오늘 누가 체험했나요?</Text>
              {whoRows(true)}
              {checked && a.experiencedBy === null ? <Text style={[text.bodyS, styles.errorText]}>누가 체험했는지 골라 주세요.</Text> : null}
            </View>

            <Text style={[text.bodyS, styles.onBrand]}>보내주신 의견은 큐돌이의 다음 이야기를 만드는 데 쓰여요.</Text>

            <View style={[styles.introActions, { gap: Math.round(32 * k) }]}>
              <WebPillButton variant="white" size="cta" label="다음으로 →" onPress={next} />
              <Pressable accessibilityRole="button" onPress={close} hitSlop={8} style={styles.later}>
                <Text style={[text.bodyMBold, styles.white]}>나중에 할게요</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </View>,
      document.body,
    );
  }

  const submit = () => {
    if (!form.canSubmit) { setChecked(true); return; }
    void form.submit();
  };
  const interviewError = a.interviewParticipation === 'YES' && checked && !form.canSubmit
    ? (interviewPhone(a.interviewPhone) === null ? '010으로 시작하는 휴대전화 번호 11자리를 입력해 주세요.' : !a.interviewContactConsent ? '인터뷰를 신청하려면 연락 동의가 필요해요. 신청하지 않으려면 아니요를 골라 주세요.' : undefined)
    : undefined;
  const barHeight = phone ? 96 : Math.round(136 * k);
  const guardian = a.experiencedBy === 'GUARDIAN_ONLY';
  // 아이 4번, 보호자 2번. 불편을 하나라도 고르면 무엇이 나아지면 좋을지 짧게 묻는다(선택).
  const disruptionQuestion = (number: number) => (
    <>
      <MultiChoiceQuestion number={number} label={`${number}. 이용 중 불편한 점이 있었나요? (복수 선택)`} options={DISRUPTION_OPTIONS}
        values={a.disruptions} onToggle={(option) => form.set('disruptions', toggleDisruption(a.disruptions, option))}
        allowOther otherValue={a.disruptionsOther} onOtherChange={(v) => form.set('disruptionsOther', v)}
        errorText={error(disruptionsAnswered(a))} />
      {hasDisruption(a) ? (
        <QuestionBlock label="어떤 점이 나아지면 좋을지 짧게 알려주세요. (선택)" gap={20}>
          <SurveyInput multiline accessibilityLabel="나아지면 좋을 점" value={a.improvementNote} maxLength={500}
            onChangeText={(v) => form.set('improvementNote', v)} placeholder="예) 아이 말을 더 잘 알아들었으면 좋겠어요." />
        </QuestionBlock>
      ) : null}
    </>
  );
  // 띠는 시안 높이 300을 기본으로 둔다. 좁은 화면에서 제목이 두 줄이 되면 머리글 아래 첫 카드가 걸칠 만큼 늘린다.

  return createPortal(
    <View style={[styles.overlay, overlayFixed]} accessibilityViewIsModal aria-modal accessibilityLabel="체험 후기 설문">
      <WebTopBar onBrowse={() => navigate('/library')} />
      <ScrollView style={styles.scroll} contentContainerStyle={[styles.scrollContent, { paddingHorizontal: pad, paddingTop: Math.round(143 * s), paddingBottom: barHeight + Math.round(48 * k) }]}>
        <View style={[styles.band, { height: Math.max(Math.round(300 * s), headerBottom + Math.round(40 * k)) }]} />
        <View style={[styles.column, { gap: Math.round(28 * k) }]}>
          <View style={{ gap: Math.round(16 * k) }} onLayout={(e) => setHeaderBottom(Math.round(143 * s + e.nativeEvent.layout.height + 28 * k))}>
            <Text style={[text.h2, styles.white]} accessibilityRole="header">더 좋은 Q-Story를 함께 만들어 주세요</Text>
            <Text style={[text.bodyL, styles.onBrand]}>부모님의 솔직한 의견과 생생한 이용 경험이 큰 도움이 됩니다.</Text>
          </View>

          <QuestionBlock label="오늘 누가 체험했나요?">{whoRows(false)}</QuestionBlock>
          {guardian ? (
            <>
              <SingleChoiceQuestion number={1} label="1. 어떤 기능이 가장 관심이 갔나요?" options={INTEREST_OPTIONS}
                value={a.bestAspect} onChange={(v) => form.set('bestAspect', v)}
                allowOther otherValue={a.bestAspectOther} onOtherChange={(v) => form.set('bestAspectOther', v)}
                errorText={error(bestAspectAnswered(a))} />
              {disruptionQuestion(2)}
              <SingleChoiceQuestion number={3} label="3. 아이와 실제로 이용해 볼 의향이 있으신가요?" options={TRY_WITH_CHILD_OPTIONS}
                value={a.retryInterest} onChange={(v) => form.set('retryInterest', v)}
                allowOther otherValue={a.retryInterestOther} onOtherChange={(v) => form.set('retryInterestOther', v)}
                errorText={error(retryAnswered(a))} />
            </>
          ) : (
            <>
              {askAge ? (
                <SingleChoiceQuestion label="아이의 연령을 알려주세요." options={AGE_OPTIONS}
                  value={a.childAgeBand} onChange={(v) => form.set('childAgeBand', v)} />
              ) : null}
              <SingleChoiceQuestion number={1} label="1. 아이는 얼마나 즐겁게 이용했나요?" options={ENJOYMENT_OPTIONS}
                value={a.childEnjoyment} onChange={(v) => form.set('childEnjoyment', v)} errorText={error(a.childEnjoyment.length > 0)} />
              <SingleChoiceQuestion number={2} label="2. 부모님의 도움이 얼마나 필요했나요?" options={HELP_OPTIONS}
                value={a.helpNeeded} onChange={(v) => form.set('helpNeeded', v)} errorText={error(a.helpNeeded.length > 0)} />
              <SingleChoiceQuestion number={3} label="3. 가장 가치 있게 느낀 경험은 무엇인가요?" options={VALUE_OPTIONS}
                value={a.bestAspect} onChange={(v) => form.set('bestAspect', v)}
                allowOther otherValue={a.bestAspectOther} onOtherChange={(v) => form.set('bestAspectOther', v)}
                errorText={error(bestAspectAnswered(a))} />
              {disruptionQuestion(4)}
              <SingleChoiceQuestion number={5} label="5. 다음 이용에 대한 생각은 어떠신가요?" options={RETRY_OPTIONS}
                value={a.retryInterest} onChange={(v) => form.set('retryInterest', v)}
                allowOther otherValue={a.retryInterestOther} onOtherChange={(v) => form.set('retryInterestOther', v)}
                errorText={error(retryAnswered(a))} />
            </>
          )}

          <QuestionBlock label={`${guardian ? 4 : 6}. 다른 부모님께 Q-Story를 한 문장으로 소개한다면? (선택)`} gap={20}>
            <SurveyInput multiline accessibilityLabel="다른 부모님께 Q-Story를 한 문장으로 소개" value={a.freeComment} maxLength={500}
              onChangeText={(v) => form.set('freeComment', v)} placeholder="예) 아이가 질문하면서 동화를 끝까지 들었어요." />
          </QuestionBlock>
          {a.freeComment.trim() ? (
            <SingleChoiceQuestion number={guardian ? 5 : 7} label={`${guardian ? 5 : 7}. 한 줄 후기를 어떻게 써도 될까요?`} options={REVIEW_USAGE_OPTIONS}
              value={a.reviewUsage} onChange={(v) => form.set('reviewUsage', v)} errorText={error(reviewUsageAnswered(a))} />
          ) : null}

          {/* FB-04 전화 인터뷰. "네"를 고르면 같은 카드 안에 번호와 연락 동의가 이어진다. */}
          <QuestionBlock
            label={`${guardian ? 6 : 8}. 부모님의 이야기를 더 듣고 싶어요`}
            description="실제 이용 경험을 서비스 개선에 반영하고 싶어요. 짧은 전화 인터뷰에 참여해 주실 수 있을까요?"
            errorText={interviewError ?? error(a.interviewParticipation !== '')}
          >
            <View accessibilityRole="radiogroup" style={styles.rows}>
              <OptionRow label="네, 참여할 의향이 있어요" selected={a.interviewParticipation === 'YES'} onPress={() => form.set('interviewParticipation', 'YES')} />
              <OptionRow label="이번에는 참여하기 어려워요" selected={a.interviewParticipation === 'NO'} onPress={() => form.set('interviewParticipation', 'NO')} />
            </View>
            {a.interviewParticipation === 'YES' ? (
              <View style={[styles.interview, { gap: Math.round(12 * k) }]}>
                <Text style={[text.title, styles.ink]}>연락받으실 휴대전화 번호</Text>
                <SurveyInput accessibilityLabel="연락받으실 휴대전화 번호" value={a.interviewPhone} onChangeText={(v) => form.set('interviewPhone', v)}
                  placeholder="010-0000-0000" keyboardType="phone-pad" autoComplete="tel" maxLength={32}
                  invalid={checked && interviewPhone(a.interviewPhone) === null} />
                <Text style={[text.bodyS, styles.muted]}>참여 의사를 남겨주시면 인터뷰 일정과 진행 방법을 별도로 안내드려요.</Text>
                <OptionRow multiple label="인터뷰 참여 안내 및 일정 조율을 위한 연락처 수집·이용에 동의합니다. (인터뷰 신청 시 필수)" selected={a.interviewContactConsent}
                  onPress={() => form.set('interviewContactConsent', !a.interviewContactConsent)} />
              </View>
            ) : null}
          </QuestionBlock>

          <View style={[styles.actions, phone && styles.actionsStack]}>
            <WebPillButton label="후기 제출하기" onPress={submit} loading={form.submitting} />
            <WebPillButton variant="secondary" label="나중에 할게요" onPress={close} disabled={form.submitting} />
          </View>
          {checked && !form.canSubmit ? (
            <Text style={[text.bodyS, styles.errorText]} accessibilityLiveRegion="polite">빨간 테두리 문항을 채워 주세요.</Text>
          ) : form.error ? (
            <Text style={[text.bodyS, styles.errorText]} accessibilityLiveRegion="polite">{form.error}</Text>
          ) : null}
        </View>
      </ScrollView>

      {/* FB-02 아래 고정 바. 진행률과 제출 버튼이 늘 보인다. */}
      <View style={[styles.bottomBar, { height: barHeight, paddingHorizontal: pad }]}>
        <View style={styles.bottomInner}>
          <ProgressRow current={progress.current} total={progress.total} barWidth={phone ? 120 : Math.round(400 * k)} height={10} stacked />
          <WebPillButton size={phone ? 'md' : 'cta'} label="후기 제출하기" onPress={submit} loading={form.submitting} />
        </View>
      </View>
    </View>,
    document.body,
  );
}

/** 진행률 "n / total"과 막대. FB-01은 글과 막대가 한 줄(17 글자, 8 높이), FB-02 아래 바는 위아래(20 글자, 10 높이)다. */
function ProgressRow({ current, total, barWidth, height, small = false, stacked = false }: {
  current: number; total: number; barWidth: number; height: number; small?: boolean; stacked?: boolean;
}) {
  const { text } = useWebScale();
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={`${total}문항 중 ${current}번째`}
      style={[stacked ? styles.progressStack : styles.progressRow]}
    >
      <Text style={[small ? text.bodySBold : text.bodyMBold, styles.purple]}>{current} / {total}</Text>
      <View style={[styles.track, { width: barWidth, height }]}>
        <View style={[styles.fill, { width: Math.round((barWidth * current) / total), height }]} />
      </View>
    </View>
  );
}

/** RN 스타일 타입에 없는 fixed - 리더·홈 레이아웃과 상관없이 화면 전체를 덮는다. */
const overlayFixed = { position: 'fixed' } as unknown as ViewStyle;

const styles = StyleSheet.create({
  overlay: { top: 0, left: 0, right: 0, bottom: 0, zIndex: 1000, backgroundColor: webColors.white },
  brand: { backgroundColor: webColors.purple500, overflow: 'hidden' },
  deco: { position: 'absolute' },
  scroll: { flex: 1 },
  scrollContent: { alignItems: 'center' },
  introColumn: { width: '100%', maxWidth: 864 },
  chip: { alignSelf: 'flex-start', borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.16)' },
  introCard: { backgroundColor: webColors.white, borderRadius: 32, borderWidth: 2, borderColor: 'transparent' },
  introCardError: { borderColor: webColors.error },
  introActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap' },
  later: { minHeight: 44, justifyContent: 'center' },
  band: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: webColors.purple500 },
  column: { width: '100%', maxWidth: 960 },
  white: { color: webColors.white },
  onBrand: { color: webColors.purple100 },
  ink: { color: webColors.neutral900 },
  purple: { color: webColors.purple600 },
  muted: { color: webColors.neutral500 },
  rows: { gap: 8 },
  interview: { marginTop: 12 },
  actions: { flexDirection: 'row', gap: 12, flexWrap: 'wrap' },
  actionsStack: { flexDirection: 'column', alignItems: 'stretch' },
  errorText: { color: webColors.error },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  progressStack: { gap: 10 },
  track: { borderRadius: 999, backgroundColor: webColors.purple100, overflow: 'hidden' },
  fill: { borderRadius: 999, backgroundColor: webColors.purple500 },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: webColors.white,
    borderTopWidth: 1,
    borderTopColor: webColors.neutral200,
    boxShadow: '0 -8px 24px rgba(46,20,115,0.08)',
  } as ViewStyle,
  bottomInner: { width: '100%', maxWidth: 960, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
