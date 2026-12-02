import type { ActivityWork } from '@/entities/story-activity';
import type { QaSession } from '@/shared/qa';
import type { WorkshopState } from '@/widgets/activity-workshop';
import { initialReporterState, type ReporterState, type ReporterScreen } from './steps';

export function reporterQaState(qa: QaSession | null, initialWorkshopState: WorkshopState): { state: ReporterState; workshop: WorkshopState; work: ActivityWork | null } {
  if (qa?.activity !== 'reporter') return { state: initialReporterState, workshop: initialWorkshopState, work: null };
  const result = ['paper', 'license', 'done'].includes(qa.step);
  const interviewed = result || ['pass', 'thought'].includes(qa.step);
  const guest = qa.guest ?? { id: '', name: '이야기 속 친구' };
  const question = '친구들과 함께할 때 어떤 기분이었나요?';
  const answer = '서로 도와주니까 든든하고 기뻤어.';
  const thought = '어려울 때 서로 도와주는 모습이 멋졌어요.';
  return {
    state: { ...initialReporterState, screen: qa.step as ReporterScreen, guest: ['request', 'who'].includes(qa.step) ? '' : guest.id,
      passIssued: result || qa.step === 'thought', thought: result ? thought : '' },
    workshop: interviewed ? { ...initialWorkshopState, stage: 'ask', turns: [{ child: question, buddy: answer,
      topic: '인터뷰', inputMode: 'TEXT', ignored: false }], lastReply: 0 } : initialWorkshopState,
    work: result ? { title: '함께하면 더 든든해요', body: `${question}\n${answer}\n${thought}`, imageJobId: null,
      paper: { guestId: guest.id, guestName: guest.name, caption: '이야기 속 친구를 만났어요.', sectionLabel: '친구 인터뷰',
        interviews: [{ question, answer }], thought, editorComment: '친구의 마음을 잘 들어 주었어요.', articleNumber: 1, articleLabel: 'QA 예시 신문' } } : null,
  };
}
