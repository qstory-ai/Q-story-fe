import type { GeneratedStoryScene } from '@/entities/story';

export type PageTableLine = { speaker: string; text: string };

export type PageTableRow = {
  /** 1부터 세는 쪽 번호. 그림(visual) 하나가 한 쪽이다. */
  page: number;
  sceneId: string;
  sceneTitle: string;
  visualId: string;
  assetId: string;
  lines: PageTableLine[];
  /** 그 쪽에서 아이에게 묻는 질문 칸 이름. */
  questionSlots: string[];
};

/**
 * 장면 목록을 쪽별 표로 편다. 그림이 나올 때마다 새 쪽이 되고 뒤따르는 문장은 그 쪽에 붙는다.
 * 문장이 visualId를 들고 있으면 그 그림의 쪽에, 없으면 바로 앞 쪽에 붙인다.
 */
export function buildPageTable(scenes: readonly GeneratedStoryScene[]): PageTableRow[] {
  const rows: PageTableRow[] = [];
  const rowByVisualId = new Map<string, PageTableRow>();
  for (const scene of scenes) {
    let current: PageTableRow | null = null;
    for (const segment of scene.segments) {
      if (segment.kind === 'visual') {
        current = {
          page: rows.length + 1,
          sceneId: scene.id,
          sceneTitle: scene.title,
          visualId: segment.id,
          assetId: segment.assetId,
          lines: [],
          questionSlots: [],
        };
        rows.push(current);
        rowByVisualId.set(segment.id, current);
        continue;
      }
      if (segment.kind !== 'utterance' && segment.kind !== 'interaction') continue;
      const target = (segment.visualId ? rowByVisualId.get(segment.visualId) : undefined) ?? current;
      if (!target) continue;
      if (segment.kind === 'utterance') target.lines.push({ speaker: segment.speaker, text: segment.text });
      else target.questionSlots.push(segment.slot);
    }
  }
  return rows;
}
