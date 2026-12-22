import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LEGAL_DOCS, LEGAL_EFFECTIVE_DATE, PRIVACY_EFFECTIVE_DATE, legalDocForPath } from './legal-docs';
import { parseInline, parseLegalMarkdown } from './parse-legal-markdown';

test('굵게 표시는 닫힌 ** 사이만 굵게 나눈다', () => {
  assert.deepEqual(parseInline('앞 **굵게** 뒤'), [
    { text: '앞 ', bold: false },
    { text: '굵게', bold: true },
    { text: ' 뒤', bold: false },
  ]);
  assert.deepEqual(parseInline('닫지 않은 **별표'), [
    { text: '닫지 않은 ', bold: false },
    { text: '별표', bold: false },
  ]);
});

test('제목, 문단, 번호 목록 아래 글머리, 표를 블록으로 나눈다', () => {
  const blocks = parseLegalMarkdown(
    [
      '## 제1조 (목적)',
      '',
      '첫 문단',
      '',
      '### 1. 항목',
      '1. 하나',
      '- 하나의 아래',
      '2. 둘',
      '',
      '- 따로 선 글머리',
      '',
      '| 머리 | 값 |',
      '| --- | --- |',
      '| a | **b** |',
      '---',
    ].join('\n'),
  );
  assert.deepEqual(
    blocks.map((block) => block.type),
    ['heading', 'paragraph', 'heading', 'ordered', 'bullets', 'table'],
  );
  const ordered = blocks[3];
  assert.equal(ordered.type, 'ordered');
  if (ordered.type === 'ordered') {
    assert.equal(ordered.items.length, 2);
    assert.deepEqual(ordered.items[0].children, [[{ text: '하나의 아래', bold: false }]]);
    assert.equal(ordered.items[1].number, 2);
  }
  const table = blocks[5];
  assert.equal(table.type, 'table');
  if (table.type === 'table') {
    assert.equal(table.header.length, 2);
    assert.deepEqual(table.rows, [[[{ text: 'a', bold: false }], [{ text: 'b', bold: true }]]]);
  }
});

test('세 문서 모두 채우지 않은 자리와 내부 메모가 남아 있지 않다', () => {
  for (const doc of Object.values(LEGAL_DOCS)) {
    assert.ok(!doc.markdown.includes('{{'), `${doc.title}: 시행일 자리`);
    assert.ok(!/\[[^\]]*(확인|회사명|이름|금액|YYYY)[^\]]*\]/.test(doc.markdown), `${doc.title}: [ ] 자리`);
    assert.ok(!doc.markdown.includes('Railway'), `${doc.title}: 옮긴 서버 업체`);
    assert.ok(doc.markdown.includes(doc.effectiveDate), `${doc.title}: 시행일`);
    for (const block of parseLegalMarkdown(doc.markdown)) {
      if (block.type !== 'table') continue;
      for (const row of block.rows) assert.equal(row.length, block.header.length, `${doc.title}: 표 칸 수`);
    }
  }
});

test('처리방침만 바뀐 시행일을 쓰고 나머지는 원래 시행일을 쓴다', () => {
  assert.equal(LEGAL_DOCS.privacy.effectiveDate, PRIVACY_EFFECTIVE_DATE);
  assert.equal(LEGAL_DOCS.service.effectiveDate, LEGAL_EFFECTIVE_DATE);
  assert.equal(LEGAL_DOCS.marketing.effectiveDate, LEGAL_EFFECTIVE_DATE);
});

test('주소로 문서를 찾는다', () => {
  assert.equal(legalDocForPath('/privacy')?.kind, 'privacy');
  assert.equal(legalDocForPath('/terms')?.kind, 'service');
  assert.equal(legalDocForPath('/marketing')?.kind, 'marketing');
  assert.equal(legalDocForPath('/mypage'), null);
});
