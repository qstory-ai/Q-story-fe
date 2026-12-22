import { useCallback, useRef, useState } from 'react';

import { currentTrafficType } from '@/entities/analytics';
import { useTrialSession } from '@/entities/trial-session';
import { messageForError } from '@/shared/api';
import { submitCompletionSurvey } from '../api/completion-survey-api';
import { buildShortSubmission, canSubmitSurvey, EMPTY_ANSWERS, withExperiencedBy, type ShortSurveyAnswers } from './short-survey';
import type { SurveyExperiencedBy } from '../api/completion-survey-api';
import { markSurveySubmitted } from './survey-submitted';

export { OTHER_CHOICE } from './short-survey';

/**
 * 1분 후기 답과 제출 상태. 문항과 검사 규칙은 short-survey.ts에 있다.
 * 건너뛰면 reset으로 답을 비운다. 한 세션에서 여러 이야기를 완주할 수 있어 이전 답이 섞이지 않게 한다.
 * preview(유저 플로우 QA)가 form·saved면 previewWho(기본 "아이와 함께 했어요")를 고른 채 시작한다. preview면 제출해도 서버에 보내지 않고 보낸 것으로만 둔다.
 */
export function useCompletionSurvey(
  storyId: string,
  knownAgeBand?: string,
  preview: 'intro' | 'form' | 'saved' | null = null,
  previewWho: SurveyExperiencedBy = 'CHILD',
) {
  // 첫 화면 예시(REV-01)는 아무것도 고르지 않은 1번째로 둔다.
  const [answers, setAnswers] = useState<ShortSurveyAnswers>(() => (preview && preview !== 'intro' ? withExperiencedBy(EMPTY_ANSWERS, previewWho) : EMPTY_ANSWERS));
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const submittingRef = useRef(false);
  // 체험 화면에서 낸 후기면 체험 번호와 토큰을 같이 보낸다(be 170). 그 보호자가 가입하며 체험을 가져가면 후기도 그 계정과 이어진다.
  const trial = useTrialSession();

  const set = useCallback(<K extends keyof ShortSurveyAnswers>(key: K, value: ShortSurveyAnswers[K]) => {
    setAnswers((prev) => {
      const next = { ...prev, [key]: value };
      // 인터뷰를 "네"에서 바꾸면 적어 둔 번호와 동의를 지운다.
      if (key === 'interviewParticipation' && value !== 'YES') {
        next.interviewPhone = '';
        next.interviewContactConsent = false;
      }
      return next;
    });
  }, []);

  /** 누가 체험했는지 바꾸면 갈래마다 다른 답을 비운다. */
  const setExperiencedBy = useCallback((who: SurveyExperiencedBy) => {
    setAnswers((prev) => withExperiencedBy(prev, who));
  }, []);

  const reset = useCallback(() => {
    setAnswers(EMPTY_ANSWERS);
    setError(null);
    setSubmitting(false);
    setSubmitted(false);
  }, []);

  const submit = useCallback(async () => {
    if (preview) { setSubmitted(true); return; }
    const body = buildShortSubmission(storyId, answers, { knownAgeBand, trafficType: currentTrafficType() });
    if (submittingRef.current || !body) return;
    submittingRef.current = true;
    setError(null);
    setSubmitting(true);
    try {
      await submitCompletionSurvey(trial ? { ...body, trialId: trial.local.id, trialToken: trial.local.token } : body);
      markSurveySubmitted(storyId);
      setSubmitted(true);
    } catch (failure) {
      setError(messageForError(failure, '후기를 저장하지 못했어요. 네트워크를 확인 후 다시 시도해 주세요.'));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }, [storyId, answers, knownAgeBand, preview, trial]);

  return { answers, set, setExperiencedBy, canSubmit: canSubmitSurvey(answers, { ageKnown: Boolean(knownAgeBand) }), error, submitting, submitted, submit, reset };
}
