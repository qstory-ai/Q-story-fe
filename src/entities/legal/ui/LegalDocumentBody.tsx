import { Fragment, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { authColors, webColors } from '@/shared/ui';

import type { LegalDoc } from '../model/legal-docs';
import { parseLegalMarkdown, type LegalBlock, type TextSpan } from '../model/parse-legal-markdown';

/**
 * 약관 본문. 가입 화면의 창과 /terms·/privacy·/marketing 페이지가 같이 쓴다.
 * compact는 창 안처럼 좁은 곳에서 글자를 한 단계 줄인다.
 */
export function LegalDocumentBody({ doc, compact = false }: { doc: LegalDoc; compact?: boolean }) {
  const blocks = useMemo(() => parseLegalMarkdown(doc.markdown), [doc.markdown]);
  const size = compact ? SMALL : LARGE;
  return (
    <View style={styles.root}>
      {blocks.map((block, index) => (
        <Block key={index} block={block} size={size} />
      ))}
    </View>
  );
}

type Size = { body: number; line: number; h2: number; h3: number; cell: number };
const LARGE: Size = { body: 16, line: 26, h2: 19, h3: 17, cell: 14 };
const SMALL: Size = { body: 14, line: 22, h2: 17, h3: 15, cell: 13 };

function Spans({ spans }: { spans: TextSpan[] }) {
  return (
    <>
      {spans.map((span, index) =>
        span.bold ? (
          <Text key={index} style={styles.bold}>
            {span.text}
          </Text>
        ) : (
          <Fragment key={index}>{span.text}</Fragment>
        ),
      )}
    </>
  );
}

function Block({ block, size }: { block: LegalBlock; size: Size }) {
  const body = { fontSize: size.body, lineHeight: size.line };
  switch (block.type) {
    case 'heading':
      return (
        <Text
          accessibilityRole="header"
          aria-level={block.level}
          style={[
            styles.heading,
            block.level === 2
              ? { fontSize: size.h2, lineHeight: size.h2 * 1.4, marginTop: 28 }
              : { fontSize: size.h3, lineHeight: size.h3 * 1.4, marginTop: 16 },
          ]}
        >
          {block.text}
        </Text>
      );
    case 'paragraph':
      return (
        <Text style={[styles.text, body]}>
          <Spans spans={block.spans} />
        </Text>
      );
    case 'bullets':
      return (
        <View style={styles.list}>
          {block.items.map((item, index) => (
            <Row key={index} marker="•" spans={item} body={body} />
          ))}
        </View>
      );
    case 'ordered':
      return (
        <View style={styles.list}>
          {block.items.map((item) => (
            <View key={item.number}>
              <Row marker={`${item.number}.`} spans={item.spans} body={body} />
              {item.children.length > 0 ? (
                <View style={styles.nested}>
                  {item.children.map((child, index) => (
                    <Row key={index} marker="•" spans={child} body={body} />
                  ))}
                </View>
              ) : null}
            </View>
          ))}
        </View>
      );
    case 'table':
      return <Table header={block.header} rows={block.rows} fontSize={size.cell} />;
  }
}

function Row({ marker, spans, body }: { marker: string; spans: TextSpan[]; body: { fontSize: number; lineHeight: number } }) {
  return (
    <View style={styles.row}>
      <Text style={[styles.text, body, styles.marker]} aria-hidden>
        {marker}
      </Text>
      <Text style={[styles.text, body, styles.rowText]}>
        <Spans spans={spans} />
      </Text>
    </View>
  );
}

/**
 * 좁은 화면에서 6칸 표를 가로로 늘어놓으면 글자가 한 줄에 두세 자씩 깨진다. 그래서 표는 행마다 카드로 쌓고,
 * 각 칸 앞에 머리 이름을 붙인다. 화면 읽기도 "머리: 값" 순서로 읽힌다.
 */
function Table({ header, rows, fontSize }: { header: TextSpan[][]; rows: TextSpan[][][]; fontSize: number }) {
  const line = Math.round(fontSize * 1.55);
  return (
    <View style={styles.table}>
      {rows.map((row, rowIndex) => (
        <View key={rowIndex} style={[styles.tableRow, rowIndex > 0 && styles.tableRowDivider]}>
          {row.map((cell, cellIndex) => (
            <View key={cellIndex} style={styles.cell}>
              <Text style={[styles.cellLabel, { fontSize, lineHeight: line }]}>
                <Spans spans={header[cellIndex] ?? []} />
              </Text>
              <Text style={[styles.text, styles.cellValue, { fontSize, lineHeight: line }]}>
                <Spans spans={cell} />
              </Text>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 10 },
  text: { color: authColors.text },
  bold: { fontWeight: '700' },
  heading: { color: authColors.text, fontWeight: '800' },
  list: { gap: 6 },
  row: { flexDirection: 'row', gap: 6 },
  marker: { minWidth: 18, color: authColors.textSecondary },
  rowText: { flex: 1 },
  nested: { paddingLeft: 22, marginTop: 4, gap: 4 },
  table: {
    borderWidth: 1,
    borderColor: webColors.neutral200,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: webColors.white,
  },
  tableRow: { paddingVertical: 12, paddingHorizontal: 14, gap: 6 },
  tableRowDivider: { borderTopWidth: 1, borderTopColor: webColors.neutral200 },
  cell: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cellLabel: { color: authColors.textSecondary, fontWeight: '700', minWidth: 72 },
  cellValue: { flex: 1, minWidth: 160 },
});
