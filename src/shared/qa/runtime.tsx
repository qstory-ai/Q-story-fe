import { createContext, useContext, useEffect } from 'react';
import type { QaActivity } from './catalog';
import { qaCurrentStep, type QaMessage, type QaScenario } from './toolkit';

export type QaRuntime = {
  scenario: QaScenario;
  append: (message: Omit<QaMessage, 'id' | 'at' | 'sample'> & { sample?: boolean }) => void;
  reportStep: (step: string, runtimeStage: string) => void;
};
export const QaRuntimeContext = createContext<QaRuntime | null>(null);
export const useQaRuntime = () => useContext(QaRuntimeContext);
export function useQaCurrentStep(activity: QaActivity, stage: string, detail = 0, runtimeStage = stage) {
  const reportStep = useQaRuntime()?.reportStep;
  const step = qaCurrentStep(activity, stage, detail);
  useEffect(() => { if (step) reportStep?.(step, runtimeStage); }, [step, runtimeStage, reportStep]);
}
