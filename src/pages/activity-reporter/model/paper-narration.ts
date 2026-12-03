import type { ReporterPaper } from '@/entities/story-activity';

/** Read the published words, including punctuation, rather than the editor's thought recap. */
export function paperNarration(title: string, body: string, paper: ReporterPaper): string {
  return [title, body,
    ...paper.interviews.flatMap(turn => [turn.question, `${paper.guestName}. ${turn.answer}`]),
    paper.thought.trim() ? `기자의 생각 한마디. ${paper.thought.trim()}`
      : paper.editorComment.trim() ? `편집장 한마디. ${paper.editorComment.trim()}` : '',
  ].filter(Boolean).join('\n\n');
}
