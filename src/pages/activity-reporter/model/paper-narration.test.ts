import assert from 'node:assert/strict';
import test from 'node:test';
import type { ReporterPaper } from '@/entities/story-activity';
import { paperNarration } from './paper-narration';

test('reads the published thought and all interviews without changing punctuation', () => {
  const paper: ReporterPaper = { guestId: 'DANI', guestName: '단이', caption: '', sectionLabel: '',
    interviews: [{ question: '왜?', answer: '신나서!' }], thought: '나는 궁금해. 왜 그랬을까?', editorComment: '잘했어!', articleNumber: 1, articleLabel: '첫 기사' };
  const spoken = paperNarration('제목', '본문', paper);
  assert.ok(spoken.includes('왜?\n\n단이. 신나서!'));
  assert.ok(spoken.endsWith('기자의 생각 한마디. 나는 궁금해. 왜 그랬을까?'));
  assert.ok(!spoken.includes('잘했어!'));
});
