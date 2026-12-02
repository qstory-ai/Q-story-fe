import assert from 'node:assert/strict';
import test from 'node:test';
import { activityNoteContext } from './activity-note-context';

test('long conversations keep the latest input within the API budget without changing original notes', () => {
  const notes = Array.from({ length: 25 }, (_, i) => `생각 ${i}: ${'가'.repeat(1800)} 마지막 수정 ${i}`);
  const context = activityNoteContext(notes);
  assert.equal(notes.length, 25);
  assert.equal(context.length, 10);
  assert.ok(context.every(note => note.length <= 1000));
  assert.match(context.at(-1)!, /생각 24/);
  assert.match(context.at(-1)!, /마지막 수정 24$/);
});
