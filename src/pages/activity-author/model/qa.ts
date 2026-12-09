import type { ActivityWork } from '@/entities/story-activity';
import type { QaSession } from '@/shared/qa';
import type { WorkshopState } from '@/widgets/activity-workshop';

export type AuthorPhase = 'intro' | 'map' | 'overview' | 'plan' | 'talk' | 'sceneDone' | 'theme' | 'ingredients' | 'drawing' | 'scenes' | 'view' | 'done' | 'credential';
export function authorQaState(qa: QaSession | null, initialWorkshopState: WorkshopState): { phase: AuthorPhase; state: WorkshopState; scene: 1 | 2; boundary: number | null; work: ActivityWork | null } {
  const base = { phase: 'intro' as AuthorPhase, state: initialWorkshopState, scene: 1 as 1 | 2, boundary: null as number | null, work: null as ActivityWork | null };
  if (qa?.activity !== 'author') return base;
  const step = qa.step;
  const result = ['scenes', 'view', 'done', 'credential'].includes(step);
  const recap = step === 'ingredients';
  const hasFirst = result || step === 'ingredients' || ['sceneDone', 'theme', 'talk2'].includes(step);
  const turns: WorkshopState['turns'] = hasFirst ? [{
    topic: '이어지는 이야기', question: '이야기 다음에는 무슨 일이 일어날까?',
    child: '친구들이 서로 도와서 집으로 돌아가는 길을 찾았어요.', buddy: '함께 길을 찾았구나!',
    inputMode: 'TEXT', ignored: false, ...(qa.imageUrl ? { imageUrl: qa.imageUrl } : {}),
  }] : [];
  if (result || recap) turns.push({ topic: '새로운 모험', question: '어떤 모험을 떠났을까?',
    child: '다음 날에는 구름 배를 타고 하늘을 여행했어요.', buddy: '새로운 모험이 시작됐네!', inputMode: 'TEXT', ignored: false,
    ...(qa.imageUrl ? { imageUrl: qa.imageUrl } : {}) });
  const second = step === 'talk2' || result || recap;
  return { phase: (step === 'talk2' ? 'talk' : step) as AuthorPhase,
    state: { ...initialWorkshopState, turns, topic: second ? '새로운 모험' : '이어지는 이야기', lastReply: turns.length - 1 },
    scene: second ? 2 : 1, boundary: second ? 1 : null,
    work: result ? { title: '함께 떠난 모험', body: turns.map(turn => turn.child).join('\n\n'), imageJobId: null,
      ...(qa.imageUrl ? { imageUrl: qa.imageUrl } : {}), panels: turns.map((turn, index) => ({ turn: index, text: turn.child })) } : null };
}
