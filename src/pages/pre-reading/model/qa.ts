import type { QaSession } from '@/shared/qa';
import { initialPreReadingState, type PreReadingState, type PreReadingStage } from './flow';

export function preReadingQaState(qa: QaSession | null): PreReadingState {
  if (qa?.activity !== 'before') return initialPreReadingState;
  const replied = ['reply', 'closing1', 'closing2', 'done'].includes(qa.step);
  const question = '표지를 보니 어떤 이야기가 펼쳐질 것 같아?';
  return { ...initialPreReadingState, stage: qa.step as PreReadingStage, inputMode: 'TEXT',
    question: ['intro', 'prompt'].includes(qa.step) ? '' : question,
    draft: qa.step === 'heard' ? '친구들이 함께 모험을 떠날 것 같아요.' : '', chatOpen: qa.step === 'heard' || replied,
    turns: replied ? [{ question, child: '친구들이 함께 모험을 떠날 것 같아요.', buddy: '함께 떠나는 모험을 상상했구나!', inputMode: 'TEXT' }] : [] };
}
