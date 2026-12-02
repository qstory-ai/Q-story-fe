import assert from 'node:assert/strict';
import test from 'node:test';
import { QA_ACTIVITIES, type QaSession } from '@/shared/qa';
import type { WorkshopState } from '@/widgets/activity-workshop';
import { authorQaState } from './qa';
import { sceneGroups, scenePages, sceneTurnCount } from './scenes';

const initialWorkshopState: WorkshopState = { stage: 'ask', question: '', round: 0, draft: '', inputMode: 'TEXT', paused: false, error: '', topic: '', turns: [], lastReply: -1, replacing: null, wantsToEnd: false };
const session = (step: string): QaSession => ({ activity: 'author', step, guest: null, imageUrl: null });
test('first scene completion contains an actual first scene and can enter the second', () => {
  const first = authorQaState(session('sceneDone'), initialWorkshopState);
  assert.equal(first.phase, 'sceneDone');
  assert.equal(sceneTurnCount(first.state.turns, first.boundary, 1), 1);
  const second = authorQaState(session('talk2'), initialWorkshopState);
  assert.equal(second.phase, 'talk');
  assert.equal(second.scene, 2);
  assert.equal(sceneTurnCount(second.state.turns, second.boundary, 2), 0);
});
test('finished author checkpoints contain two readable scene groups', () => {
  for (const step of ['scenes', 'view', 'done', 'credential']) {
    const value = authorQaState(session(step), initialWorkshopState);
    assert.ok(value.work);
    const pages = value.work.panels!.map(panel => ({ text: panel.text }));
    const groups = sceneGroups(scenePages(pages, value.work.panels, value.state.turns, value.boundary));
    assert.equal(groups.length, 2);
    assert.ok(groups.every(group => group.pages.length));
  }
});
test('normal author entry is unchanged and all offered checkpoints initialize', () => {
  assert.equal(authorQaState(null, initialWorkshopState).state, initialWorkshopState);
  assert.equal(authorQaState(null, initialWorkshopState).work, null);
  for (const item of QA_ACTIVITIES.find(group => group.id === 'author')!.checkpoints) assert.ok(authorQaState(session(item.id), initialWorkshopState).phase);
});
