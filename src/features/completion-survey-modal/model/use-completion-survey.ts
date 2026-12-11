import { useCallback, useRef, useState } from 'react';

import { currentTrafficType } from '@/entities/analytics';
import { messageForError } from '@/shared/api';
import { submitCompletionSurvey, type SurveyExperiencedBy } from '../api/completion-survey-api';

export * from './survey-options';
import { OTHER_CHOICE } from './survey-options';
import { interviewAnswers, type InterviewParticipation } from './interview';
import { markSurveySubmitted } from './survey-submitted';

/**
 * 완주 후 부모 리포트에서 남기는 체험 후기 - 공통 후기 12문항과 선택형 전화 인터뷰 신청을 받는다.
 * 문항 글과 선택지는 서버 문항(survey-form.ts)이고, 제출 때 그 버전을 같이 보낸다. 아래 선택지 상수는 서버 문항이 없을 때의 기본값이다.
 * 건너뛰면 reset으로 답을 비운다 - 한 세션에서 여러 이야기를 완주할 수 있어 이전 답이 섞이지 않게.
 */
export function useCompletionSurvey(storyId: string, formVersion: number | null = null) {
  const [experiencedBy, setExperiencedBy] = useState<SurveyExperiencedBy | null>(null);
  const [childAgeBand, setChildAgeBand] = useState('');
  const [childEngagement, setChildEngagement] = useState<number | null>(null);
  const [inputUnderstanding, setInputUnderstanding] = useState('');
  const [helpNeeded, setHelpNeeded] = useState('');
  const [childReactions, setChildReactions] = useState<string[]>([]);
  const [childReactionsOtherText, setChildReactionsOtherText] = useState('');
  const [disruptions, setDisruptions] = useState<string[]>([]);
  const [reportHelpfulness, setReportHelpfulness] = useState<number | null>(null);
  const [bestAspect, setBestAspect] = useState('');
  const [bestAspectOtherText, setBestAspectOtherText] = useState('');
  const [topPriority, setTopPriority] = useState('');
  const [retryInterest, setRetryInterest] = useState('');
  const [oneLineReview, setOneLineReview] = useState('');
  const [reviewUsageConsent, setReviewUsageConsent] = useState('');
  const [interviewParticipation, setParticipation] = useState<InterviewParticipation>('');
  const [interviewPhone, setInterviewPhone] = useState('');
  const [interviewContactConsent, setInterviewContactConsent] = useState(false);
  const submittingRef = useRef(false);
  const setInterviewParticipation = (value: InterviewParticipation) => {
    setParticipation(value);
    if (value !== 'YES') { setInterviewPhone(''); setInterviewContactConsent(false); }
  };
  const interviewValid = interviewAnswers(interviewParticipation, interviewPhone, interviewContactConsent) !== null;
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const childReactionsOtherOn = childReactions.includes(OTHER_CHOICE);
  const childReactionsValid =
    childReactions.length > 0 &&
    (!childReactionsOtherOn || childReactionsOtherText.trim().length > 0);
  const bestAspectOtherOn = bestAspect === OTHER_CHOICE;
  const bestAspectValid = bestAspectOtherOn
    ? bestAspectOtherText.trim().length > 0
    : bestAspect.length > 0;

  // 보호자만 체험했으면 아이를 지켜본 2~6번 문항은 묻지 않는다(12-12 토니 요청).
  const guardianOnly = experiencedBy === 'GUARDIAN_ONLY';
  const childObservationValid =
    guardianOnly ||
    (childEngagement !== null &&
      inputUnderstanding.length > 0 &&
      helpNeeded.length > 0 &&
      childReactionsValid &&
      disruptions.length > 0);

  const canSubmit =
    experiencedBy !== null &&
    childAgeBand.length > 0 &&
    childObservationValid &&
    reportHelpfulness !== null &&
    bestAspectValid &&
    retryInterest.length > 0 &&
    reviewUsageConsent.length > 0 &&
    interviewValid;

  const reset = useCallback(() => {
    setExperiencedBy(null);
    setChildAgeBand('');
    setChildEngagement(null);
    setInputUnderstanding('');
    setHelpNeeded('');
    setChildReactions([]);
    setChildReactionsOtherText('');
    setDisruptions([]);
    setReportHelpfulness(null);
    setBestAspect('');
    setBestAspectOtherText('');
    setTopPriority('');
    setRetryInterest('');
    setOneLineReview('');
    setReviewUsageConsent('');
    setParticipation('');
    setInterviewPhone('');
    setInterviewContactConsent(false);
    setError(null);
    setSubmitting(false);
    setSubmitted(false);
  }, []);

  const submit = useCallback(async () => {
    const interview = interviewAnswers(interviewParticipation, interviewPhone, interviewContactConsent);
    if (submittingRef.current || !canSubmit || !interview || reportHelpfulness === null) return;
    submittingRef.current = true;
    setError(null);
    setSubmitting(true);
    try {
      const resolvedChildReactions = childReactions
        .filter((value) => value !== OTHER_CHOICE)
        .concat(childReactionsOtherOn && childReactionsOtherText.trim() ? [childReactionsOtherText.trim()] : []);
      const resolvedBestAspect = bestAspectOtherOn ? bestAspectOtherText.trim() : bestAspect;

      await submitCompletionSurvey({
        storyId,
        experiencedBy: experiencedBy ?? undefined,
        childAgeBand,
        childEngagement: guardianOnly ? null : childEngagement,
        inputUnderstanding: guardianOnly ? null : inputUnderstanding,
        helpNeeded: guardianOnly ? null : helpNeeded,
        childReactions: guardianOnly ? null : resolvedChildReactions,
        disruptions: guardianOnly ? null : disruptions,
        reportHelpfulness,
        bestAspect: resolvedBestAspect,
        topPriority: topPriority.trim() || undefined,
        retryInterest,
        oneLineReview: oneLineReview.trim() || undefined,
        reviewUsageConsent,
        ...interview,
        formVersion: formVersion ?? undefined,
        trafficType: currentTrafficType(),
      });
      markSurveySubmitted(storyId);
      setSubmitted(true);
    } catch (failure) {
      setError(messageForError(failure, '후기를 저장하지 못했어요. 네트워크를 확인 후 다시 시도해 주세요.'));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }, [
    canSubmit,
    guardianOnly,
    storyId,
    experiencedBy,
    childAgeBand,
    childEngagement,
    inputUnderstanding,
    helpNeeded,
    childReactions,
    childReactionsOtherOn,
    childReactionsOtherText,
    disruptions,
    reportHelpfulness,
    bestAspect,
    bestAspectOtherOn,
    bestAspectOtherText,
    topPriority,
    retryInterest,
    oneLineReview,
    reviewUsageConsent,
    interviewParticipation,
    interviewPhone,
    interviewContactConsent,
    formVersion,
  ]);

  return {
    experiencedBy,
    guardianOnly,
    setExperiencedBy,
    childAgeBand,
    setChildAgeBand,
    childEngagement,
    setChildEngagement,
    inputUnderstanding,
    setInputUnderstanding,
    helpNeeded,
    setHelpNeeded,
    childReactions,
    setChildReactions,
    childReactionsOtherOn,
    childReactionsOtherText,
    setChildReactionsOtherText,
    childReactionsValid,
    disruptions,
    setDisruptions,
    reportHelpfulness,
    setReportHelpfulness,
    bestAspect,
    setBestAspect,
    bestAspectOtherOn,
    bestAspectOtherText,
    setBestAspectOtherText,
    bestAspectValid,
    topPriority,
    setTopPriority,
    retryInterest,
    setRetryInterest,
    oneLineReview,
    setOneLineReview,
    reviewUsageConsent,
    setReviewUsageConsent,
    interviewParticipation,
    setInterviewParticipation,
    interviewPhone,
    setInterviewPhone,
    interviewContactConsent,
    setInterviewContactConsent,
    interviewValid,
    error,
    submitting,
    submitted,
    canSubmit,
    submit,
    reset,
  };
}
