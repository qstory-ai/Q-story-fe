import type { QaSession } from '@/shared/qa';
import { initialAfterReadingState, type AfterReadingState } from './flow';

export function afterReadingQaState(qa: QaSession | null): AfterReadingState {
  if (qa?.activity !== 'after' || qa.step === 'done') return initialAfterReadingState;
  const selected = qa.step === 'author' || qa.step === 'reporter' || qa.step === 'robot' ? qa.step : null;
  return { step: 'pick', selected, paused: false };
}
