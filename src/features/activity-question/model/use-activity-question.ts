import { useEffect, useRef, useState } from 'react';
import { activityNoteContext, generateActivityQuestion, type ActivityQuestionInput, type ActivityRecordAttribution } from '@/entities/story-activity';
import { useQaRuntime } from '@/shared/qa';

/** Only short generated prompts, scoped to this participant, survive a reload in the same tab. */
function recentQuestions(key: string): string[] {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(key) ?? '[]');
    return Array.isArray(value) ? value.filter((x): x is string => typeof x === 'string' && x.length <= 240).slice(-8) : [];
  } catch { return []; }
}
export function useActivityQuestion({ storyId, activity, topic, selection, notes, slot, participantKey, enabled, onQuestion, record }: {
  storyId?: string; activity: ActivityQuestionInput['activity']; topic: string; selection?: string; notes: string[];
  slot: string; participantKey: string; enabled: boolean;
  /** speakerId는 서버가 알려 준 큐돌이 목소리다. 질문을 소리 내 읽을 때 쓴다. 비우는 호출은 null이다. */
  onQuestion: (question: string, speakerId: string | null) => void;
  /** 넘기면 서버가 만든 질문을 이 세션의 대화 원장에 남긴다. */
  record?: ActivityRecordAttribution & { sessionId?: string };
}) {
  const qaRuntime = useQaRuntime();
  const append = qaRuntime?.append;
  const scenario = qaRuntime?.scenario;
  const latest = useRef({ topic, selection, notes, onQuestion, record });
  useEffect(() => { latest.current = { topic, selection, notes, onQuestion, record }; }, [topic, selection, notes, onQuestion, record]);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState({ key: '', loading: false, error: '' });
  const completed = useRef('');
  const key = JSON.stringify([storyId, activity, slot, participantKey, revision]);
  useEffect(() => {
    if (!enabled || !storyId || completed.current === key) return;
    const controller = new AbortController();
    let active = true;
    const historyKey = `qstory.questions.v1:${participantKey}:${storyId}:${activity}`;
    const previousQuestions = recentQuestions(historyKey);
    const input = latest.current;
    input.onQuestion('', null);
    setResult({ key, loading: true, error: '' });
    const timer = setTimeout(() => controller.abort(), 40_000);
    const simulated = Boolean(scenario && scenario !== 'normal');
    const questionRequest = simulated ? Promise.resolve({ question: '이야기 속 친구에게 어떤 말을 해 주고 싶니?', speakerId: null })
      : generateActivityQuestion(storyId, { activity, topic: input.topic, selection: input.selection,
        notes: activityNoteContext(input.notes), previousQuestions, ...input.record }, controller.signal);
    void questionRequest
      .then(({ question, speakerId }) => {
        if (!active || controller.signal.aborted) return;
        completed.current = key;
        if (!simulated) { try { sessionStorage.setItem(historyKey, JSON.stringify([...previousQuestions, question].slice(-8))); } catch { /* optional history */ } }
        latest.current.onQuestion(question, speakerId);
        append?.({ role: 'CHARACTER', text: question, sample: simulated });
        setResult({ key, loading: false, error: '' });
      }).catch(() => {
        if (active) {
          completed.current = key;
          setResult({ key, loading: false, error: '질문을 준비하지 못했어. 다시 해 보거나 하고 싶은 말을 먼저 들려줘.' });
        }
      }).finally(() => clearTimeout(timer));
    return () => { active = false; clearTimeout(timer); controller.abort(); };
  }, [key, storyId, activity, participantKey, enabled, scenario, append]);
  return {
    loading: enabled && (result.key !== key || result.loading),
    error: result.key === key ? result.error : '',
    regenerate: () => setRevision(value => value + 1),
  };
}
