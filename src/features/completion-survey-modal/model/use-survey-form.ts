import { useEffect, useState } from 'react';

import { fetchCompletionSurveyForm } from '../api/completion-survey-api';
import { DEFAULT_SURVEY_FORM, parseSurveyForm, type SurveyForm } from './survey-form';

let cached: Promise<SurveyForm> | null = null;

/** 한 번 받은 문항은 앱을 새로 열 때까지 다시 쓴다. 실패하면 다음에 열 때 다시 받는다. */
function loadSurveyForm(): Promise<SurveyForm> {
  cached ??= fetchCompletionSurveyForm()
    .then(parseSurveyForm)
    .catch(() => {
      cached = null;
      return DEFAULT_SURVEY_FORM;
    });
  return cached;
}

/** 설문을 열 때 서버 문항을 받는다. 받기 전과 실패했을 때는 기본 문항이다. */
export function useSurveyForm(enabled: boolean): SurveyForm {
  const [form, setForm] = useState<SurveyForm>(DEFAULT_SURVEY_FORM);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    void loadSurveyForm().then((loaded) => {
      if (!cancelled) setForm(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [enabled]);
  return form;
}
