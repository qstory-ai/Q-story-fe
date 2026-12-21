import { useEffect, useState } from 'react';

import {
  getDemoReportAnalysis,
  startDemoReportAnalysis,
  type ReportAnalysis,
} from '@/entities/story-completion';

const START_DELAY_MS = 2_000;
const POLL_MS = 4_000;
const MAX_POLLS = 30;

const FAILED: ReportAnalysis = { status: 'FAILED', observations: [], cards: [], commonScenes: [] };

/**
 * 로그인하지 않은 무료체험 회차의 리포트 분석(아이의 생각·대화 카드). 리포트를 열면 서버에 분석을 넣고 몇 초마다 결과를 본다.
 * 마지막 대화 줄이 서버에 올라갈 틈을 주려고 잠깐 기다렸다가 시작한다. 2분쯤 지나도 안 끝나면 실패로 보여 준다.
 * sessionId나 betaSessionId가 없으면 아무것도 하지 않는다(null).
 */
export function useDemoAnalysis(sessionId: string | null, betaSessionId: string | null) {
  const [analysis, setAnalysis] = useState<ReportAnalysis | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!sessionId || !betaSessionId) return;
    let cancelled = false;
    let polls = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const settle = (loaded: ReportAnalysis) => {
      if (cancelled) return;
      setAnalysis(loaded);
      if (loaded.status !== 'PENDING') return;
      if (polls >= MAX_POLLS) {
        setAnalysis(FAILED);
        return;
      }
      timer = setTimeout(poll, POLL_MS);
    };
    const fail = () => {
      if (!cancelled) setAnalysis(FAILED);
    };
    const poll = () => {
      polls += 1;
      getDemoReportAnalysis(sessionId, betaSessionId).then(settle, fail);
    };
    timer = setTimeout(() => {
      startDemoReportAnalysis(sessionId, betaSessionId).then(settle, fail);
    }, attempt === 0 ? START_DELAY_MS : 0);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [attempt, betaSessionId, sessionId]);

  const retry = () => {
    setAnalysis(null);
    setAttempt(value => value + 1);
  };
  return { analysis, retry };
}
