import { useCallback, useState } from 'react';

import { messageForError } from '@/shared/api';
import { submitCompletionSurvey } from '../api/completion-survey-api';

export * from './survey-options';
import { OTHER_CHOICE } from './survey-options';

/**
 * 완주 후 부모 리포트에서 남기는 "1분 체험 후기" - 외부 Google Form과 같은 문항을 인앱 모달로 받는다.
 * 문항 글과 선택지는 서버 문항(survey-form.ts)이고, 제출 때 그 버전을 같이 보낸다. 아래 선택지 상수는 서버 문항이 없을 때의 기본값이다.
 * 건너뛰면 reset으로 답을 비운다 - 한 세션에서 여러 이야기를 완주할 수 있어 이전 답이 섞이지 않게.
 */
export function useCompletionSurvey(storyId: string, formVersion: number | null = null) {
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
  const [wantsNextStories, setWantsNextStories] = useState('');
  const [contact, setContact] = useState('');
  const [contactConsent, setContactConsent] = useState('');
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

  const canSubmit =
    childAgeBand.length > 0 &&
    childEngagement !== null &&
    inputUnderstanding.length > 0 &&
    helpNeeded.length > 0 &&
    childReactionsValid &&
    disruptions.length > 0 &&
    reportHelpfulness !== null &&
    bestAspectValid &&
    retryInterest.length > 0 &&
    reviewUsageConsent.length > 0 &&
    wantsNextStories.length > 0 &&
    contactConsent.length > 0;

  const reset = useCallback(() => {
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
    setWantsNextStories('');
    setContact('');
    setContactConsent('');
    setError(null);
    setSubmitting(false);
    setSubmitted(false);
  }, []);

  const submit = useCallback(async () => {
    if (!canSubmit || childEngagement === null || reportHelpfulness === null) return;
    setError(null);
    setSubmitting(true);
    try {
      const resolvedChildReactions = childReactions
        .filter((value) => value !== OTHER_CHOICE)
        .concat(childReactionsOtherOn && childReactionsOtherText.trim() ? [childReactionsOtherText.trim()] : []);
      const resolvedBestAspect = bestAspectOtherOn ? bestAspectOtherText.trim() : bestAspect;

      await submitCompletionSurvey({
        storyId,
        childAgeBand,
        childEngagement,
        inputUnderstanding,
        helpNeeded,
        childReactions: resolvedChildReactions,
        disruptions,
        reportHelpfulness,
        bestAspect: resolvedBestAspect,
        topPriority: topPriority.trim() || undefined,
        retryInterest,
        oneLineReview: oneLineReview.trim() || undefined,
        reviewUsageConsent,
        wantsNextStories,
        contact: contact.trim() || undefined,
        contactConsent,
        formVersion: formVersion ?? undefined,
      });
      setSubmitted(true);
    } catch (failure) {
      setError(messageForError(failure, '후기를 저장하지 못했어요. 네트워크를 확인 후 다시 시도해 주세요.'));
    } finally {
      setSubmitting(false);
    }
  }, [
    canSubmit,
    storyId,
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
    wantsNextStories,
    contact,
    contactConsent,
    formVersion,
  ]);

  return {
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
    wantsNextStories,
    setWantsNextStories,
    contact,
    setContact,
    contactConsent,
    setContactConsent,
    error,
    submitting,
    submitted,
    canSubmit,
    submit,
    reset,
  };
}
