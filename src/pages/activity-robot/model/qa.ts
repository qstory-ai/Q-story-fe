import type { ActivityWork } from '@/entities/story-activity';
import type { QaSession } from '@/shared/qa';
import { createRobotState, type RobotStart, type RobotState, type RobotStep } from './flow';
import { QUESTIONS } from './script';

export function robotQaState(qa: QaSession | null, start: RobotStart = 'intro'): { state: RobotState; work: ActivityWork | null } {
  const base = { state: createRobotState(start), work: null as ActivityWork | null };
  if (qa?.activity !== 'robot') return base;
  const question = qa.step === 'ask2' ? 1 : qa.step === 'ask3' ? 2 : 0;
  const reviewing = ['review', 'sheet', 'confirm', 'certificate', 'done'].includes(qa.step);
  const answers = ['파란색 동그란 로봇이에요.', '친구들이 편히 쉬도록 청소를 해 줘요.', '친구들이 충분히 쉬면 좋겠어요.'];
  const turns: RobotState['turns'] = answers.slice(0, reviewing ? 3 : question).map((child, index) => ({
    question: index, prompt: QUESTIONS[index].ask, child, buddy: '좋은 생각이야!', inputMode: 'TEXT', ignored: false,
  }));
  const result = ['sheet', 'confirm', 'certificate', 'done'].includes(qa.step);
  return { state: { ...base.state, stage: (qa.step === 'ask2' || qa.step === 'ask3' ? 'ask' : qa.step) as RobotStep,
    question: reviewing ? 2 : question, turns },
    work: result ? { title: '친구를 돕는 로봇', body: answers.join('\n\n'), imageJobId: null,
      ...(qa.imageUrl ? { imageUrl: qa.imageUrl } : {}) } : null };
}
