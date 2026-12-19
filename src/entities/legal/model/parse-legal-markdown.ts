/**
 * 약관 본문(content/*.ts)을 화면 블록으로 바꾼다. 마크다운 전체가 아니라 약관에 쓰는 만큼만 읽는다.
 * - "## " 조 제목, "### " 항 제목
 * - "1. " 번호 목록, "- " 글머리 목록. 빈 줄 없이 번호 항목 바로 뒤에 오는 글머리는 그 항목 아래로 들어간다
 * - "| a | b |" 표(두 번째 줄 "| --- |"는 구분선이라 건너뛴다)
 * - 그 밖의 줄은 문단. "**굵게**"는 TextSpan으로 나눈다
 */
export type TextSpan = { text: string; bold: boolean };

export type OrderedItem = { number: number; spans: TextSpan[]; children: TextSpan[][] };

export type LegalBlock =
  | { type: 'heading'; level: 2 | 3; text: string }
  | { type: 'paragraph'; spans: TextSpan[] }
  | { type: 'bullets'; items: TextSpan[][] }
  | { type: 'ordered'; items: OrderedItem[] }
  | { type: 'table'; header: TextSpan[][]; rows: TextSpan[][][] };

export function parseInline(text: string): TextSpan[] {
  const spans: TextSpan[] = [];
  const parts = text.split('**');
  parts.forEach((part, index) => {
    if (!part) return;
    // 닫는 ** 가 없으면 마지막 조각은 굵게 하지 않는다.
    const bold = index % 2 === 1 && index < parts.length - 1;
    spans.push({ text: part, bold });
  });
  return spans;
}

function tableCells(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

const DIVIDER_ROW = /^\|(\s*:?-+:?\s*\|)+$/;
const ORDERED_LINE = /^(\d+)\.\s+(.*)$/;

export function parseLegalMarkdown(source: string): LegalBlock[] {
  const blocks: LegalBlock[] = [];
  const last = () => blocks[blocks.length - 1];

  let afterBlank = false;

  for (const raw of source.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line === '---') {
      afterBlank = true;
      continue;
    }
    const joinsPrevious = !afterBlank;
    afterBlank = false;

    if (line.startsWith('### ')) {
      blocks.push({ type: 'heading', level: 3, text: line.slice(4).trim() });
      continue;
    }
    if (line.startsWith('## ')) {
      blocks.push({ type: 'heading', level: 2, text: line.slice(3).trim() });
      continue;
    }

    if (line.startsWith('|')) {
      if (DIVIDER_ROW.test(line)) continue;
      const cells = tableCells(line).map(parseInline);
      const prev = last();
      if (prev?.type === 'table') prev.rows.push(cells);
      else blocks.push({ type: 'table', header: cells, rows: [] });
      continue;
    }

    const ordered = ORDERED_LINE.exec(line);
    if (ordered) {
      const item: OrderedItem = { number: Number(ordered[1]), spans: parseInline(ordered[2]), children: [] };
      const prev = last();
      if (prev?.type === 'ordered') prev.items.push(item);
      else blocks.push({ type: 'ordered', items: [item] });
      continue;
    }

    if (line.startsWith('- ')) {
      const spans = parseInline(line.slice(2).trim());
      const prev = last();
      if (prev?.type === 'ordered' && joinsPrevious) prev.items[prev.items.length - 1].children.push(spans);
      else if (prev?.type === 'bullets') prev.items.push(spans);
      else blocks.push({ type: 'bullets', items: [spans] });
      continue;
    }

    blocks.push({ type: 'paragraph', spans: parseInline(line) });
  }
  return blocks;
}
