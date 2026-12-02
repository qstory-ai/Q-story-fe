import assert from 'node:assert/strict';
import test from 'node:test';

import { buildWorkPrintHtml } from './download-work';

test('결과 인쇄 화면에 제목, 이름, 그림, 문단이 들어간다', () => {
  const html = buildWorkPrintHtml({ title: '두두의 모험', body: '첫 문단\n둘째 줄\n\n둘째 문단', imageJobId: null,
    imageUrl: 'https://cdn.example.com/a.webp' }, '아름 작가');
  assert.match(html, /<h1>두두의 모험<\/h1>/);
  assert.match(html, /아름 작가/);
  assert.match(html, /<img src="https:\/\/cdn\.example\.com\/a\.webp"/);
  assert.match(html, /<p>첫 문단<br>둘째 줄<\/p><p>둘째 문단<\/p>/);
});

test('글은 이스케이프하고 http가 아닌 그림 주소는 싣지 않는다', () => {
  const html = buildWorkPrintHtml({ title: '<b>제목</b>', body: 'a & b', imageJobId: null, imageUrl: 'javascript:alert(1)' }, '');
  assert.match(html, /&lt;b&gt;제목&lt;\/b&gt;/);
  assert.match(html, /a &amp; b/);
  assert.doesNotMatch(html, /<img/);
  assert.doesNotMatch(html, /class="owner"/);
});
