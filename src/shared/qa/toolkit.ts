import { qaPath, qaSelection, type QaActivity } from './catalog';

export const QA_STATUSES = { UNREVIEWED: '미확인', ISSUE: '문제 있음', RETEST: '수정 확인 중', PASSED: '통과' } as const;
export type QaCheckStatus = keyof typeof QA_STATUSES;
export const QA_SCENARIOS = { normal: '일반 화면', 'mic-denied': '마이크 권한 거절', 'stt-failed': '음성 인식 실패', 'reply-delay': '답변 지연' } as const;
export type QaScenario = keyof typeof QA_SCENARIOS;
export type QaScreen = { storyId: string; storyTitle: string; activity: QaActivity; step: string; scenario: QaScenario; runtimeStage: string };
export type QaMessage = { id: string; role: 'CHILD' | 'CHARACTER' | 'ERROR'; text: string; at: string; sample: boolean };
export function qaScreenPath(screen: Pick<QaScreen, 'storyId' | 'activity' | 'step' | 'scenario'>) {
  return qaPath(screen.storyId, screen.activity, screen.step) + (screen.scenario === 'normal' ? '' : `&scenario=${screen.scenario}`);
}
export function qaScreenLabel(screen: QaScreen) {
  const selection = qaSelection(screen.activity, screen.step);
  return `${screen.storyTitle} · ${selection?.group.label ?? screen.activity} · ${selection?.checkpoint.label ?? screen.step}${screen.scenario === 'normal' ? '' : ' · ' + QA_SCENARIOS[screen.scenario]}`;
}
export function qaScenario(value: string | null): QaScenario | null {
  return value === null ? 'normal' : Object.hasOwn(QA_SCENARIOS, value) ? value as QaScenario : null;
}
export function qaScenarioStep(activity: QaActivity, step: string): string | null {
  if (activity === 'after' || activity === 'reading' || activity === 'account' || activity === 'pages' || activity === 'trial' || activity === 'adventure') return null;
  if (activity === 'before') return 'heard';
  if (activity === 'author') return step === 'talk2' || ['theme', 'scenes', 'view', 'done', 'credential'].includes(step) ? 'talk2' : 'talk';
  if (activity === 'reporter') return step === 'thought' ? 'thought' : 'interview';
  return ['ask2', 'ask3'].includes(step) ? step : 'ask';
}
/** A running activity reports its real reducer state; transient dialogue states return to its nearest startable checkpoint. */
/**
 * QA 상단 바와 제보에 담을 현재 화면. step이 null이면 QA 단계 목록에 없는 화면(예: 독서 중 가운데 장면)이라
 * 단계는 그대로 두고 runtimeStage만 지금 상태로 바꾼다. 단계까지 멈추면 제보에 옛 장면 상태가 남는다.
 */
export function qaNextCurrent(previous: { step: string; runtimeStage: string }, step: string | null, runtimeStage: string) {
  const nextStep = step ?? previous.step;
  return previous.step === nextStep && previous.runtimeStage === runtimeStage ? previous : { step: nextStep, runtimeStage };
}

export function qaCurrentStep(activity: QaActivity, stage: string, detail = 0): string | null {
  if (activity === 'before') {
    if (stage === 'ask' || ['requesting', 'listening'].includes(stage)) return 'prompt';
    if (['thinking', 'transcribing', 'error'].includes(stage)) return 'heard';
  }
  if (activity === 'author') {
    if (stage === 'talk') return detail === 2 ? 'talk2' : 'talk';
    if (stage === 'drawing') return 'scenes';
  }
  if (activity === 'robot') {
    if (['ask', 'requesting', 'listening', 'transcribing', 'heard', 'thinking', 'reply', 'error'].includes(stage)) return detail === 1 ? 'ask2' : detail >= 2 ? 'ask3' : 'ask';
    if (stage === 'saved') return 'sheet';
    if (stage === 'pick') return null;
  }
  return qaSelection(activity, stage)?.checkpoint.id ?? null;
}
