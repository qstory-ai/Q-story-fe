import assert from 'node:assert/strict';
import { test } from 'node:test';

import { adventureReportPath, dayActionLabel, reportOpenLine, weekRangeLabel } from './adventure-week';

test('주 범위는 월요일부터 일요일까지 요일을 붙인다', () => {
  assert.equal(weekRangeLabel('2027-01-04'), '2027. 1. 4 (월) – 1. 10 (일)');
  assert.equal(weekRangeLabel('2026-12-28'), '2026. 12. 28 (월) – 2027. 1. 3 (일)');
});

test('요일 줄 버튼 글', () => {
  assert.equal(dayActionLabel({ step: 'TALK', state: 'today', opensOn: '2027-01-06' }), '편지 열어 보기');
  assert.equal(dayActionLabel({ step: 'READ', state: 'done', opensOn: '2027-01-04' }), '다시 보기');
  assert.equal(dayActionLabel({ step: 'CREATE', state: 'locked', opensOn: '2027-01-08' }), '1월 8일에 열려요');
});

test('리포트는 일요일 오전 9시 전까지 여는 때를 알려 준다', () => {
  assert.equal(reportOpenLine('2027-01-10', new Date('2027-01-09T23:59:00Z')), '1월 10일 일요일 오전 9시에 열려요.');
  assert.equal(reportOpenLine('2027-01-10', new Date('2027-01-10T00:00:00Z')), '이번 주 리포트가 도착했어요.');
});

test('리포트 주소', () => {
  assert.equal(adventureReportPath(1, 'c 1'), '/library/adventure/1/report?child=c%201');
});
