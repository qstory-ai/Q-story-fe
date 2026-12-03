import type { WorkshopState } from '@/widgets/activity-workshop';
import assert from 'node:assert/strict';
import test from 'node:test';
import type { QaSession } from '@/shared/qa';
import { reporterQaState } from './qa';
import { initialReporterState, reporterReducer } from './steps';
const initialWorkshopState: WorkshopState = { stage: 'ask', question: '', round: 0, draft: '', inputMode: 'TEXT', paused: false, error: '', topic: '', turns: [], lastReply: -1, replacing: null, wantsToEnd: false };
const session = (step: string): QaSession => ({ activity: 'reporter', step, guest: { id: 'STORY-HERO', name: '주인공' }, imageUrl: null });
test('reporter checkpoint uses a character from the selected book', () => {
  const { state } = reporterQaState(session('interview'), initialWorkshopState);
  assert.equal(state.guest, 'STORY-HERO');
  assert.equal(state.screen, 'interview');
  assert.equal(reporterQaState(session('who'), initialWorkshopState).state.guest, '');
});
test('paper can continue through license and completion', () => {
  const { state, work, workshop } = reporterQaState(session('paper'), initialWorkshopState);
  assert.equal(work?.paper?.guestId, state.guest);
  assert.ok(workshop.turns.length);
  const next = reporterReducer(state, { type: 'next' });
  assert.equal(next.screen, 'license');
  assert.equal(reporterReducer(next, { type: 'next' }).screen, 'done');
  assert.equal(reporterQaState(null, initialWorkshopState).state, initialReporterState);
});
