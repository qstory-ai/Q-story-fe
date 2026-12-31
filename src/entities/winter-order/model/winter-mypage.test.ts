import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { WinterBook } from '../api/winter-order-api';
import { standingFrom } from './use-winter-pass';
import {
  monthDayWeekday,
  winterBookLocked,
  winterBookProofReady,
  winterBookStage,
  kstDottedDate,
  winterDeadlineLabel,
  winterInquiryMessage,
  winterScheduleGrid,
  winterScheduleSummary,
} from './winter-mypage';

const book = (patch: Partial<WinterBook>): WinterBook => ({
  stage: null,
  proofPages: null,
  proofDueOn: null,
  shipExpectedOn: null,
  proofConfirmedAt: null,
  proofNote: null,
  proofNotedAt: null,
  ...patch,
});

test('모험책 단계가 비어 있으면 이용 중은 모으기, 끝났으면 편집으로 본다', () => {
  assert.equal(winterBookStage({ book: null }, 'active'), 'COLLECTING');
  assert.equal(winterBookStage({ book: book({}) }, 'ended'), 'EDITING');
  assert.equal(winterBookStage({ book: book({ stage: 'PROOF' }) }, 'active'), 'PROOF');
});

test('원고 확인은 원고가 올라온 확인 단계에서만 열리고 인쇄부터는 배송지가 잠긴다', () => {
  assert.equal(winterBookProofReady({ book: book({ stage: 'PROOF', proofPages: [] }) }), false);
  assert.equal(winterBookProofReady({ book: book({ stage: 'PROOF', proofPages: [{ label: '표지', url: 'https://a/b.png' }] }) }), true);
  assert.equal(winterBookLocked({ book: book({ stage: 'PROOF' }) }), false);
  assert.equal(winterBookLocked({ book: book({ stage: 'PRINTING' }) }), true);
  assert.equal(winterBookLocked({ book: null }), false);
});

test('4주 일정은 1·3·5일 차 모험과 6일 차 리포트를 그린다(시안 MY-22)', () => {
  const grid = winterScheduleGrid('2027-01-04', '2027-01-31', '2027-01-07', [
    { week: 1, step: 'READ' },
    { week: 1, step: 'TALK' },
  ]);
  assert.deepEqual(grid.weekdays, ['월', '화', '수', '목', '금', '토', '일']);
  assert.equal(grid.rows.length, 4);
  const [first] = grid.rows;
  assert.equal(first.name, '꼬마 발명가');
  assert.equal(first.current, true);
  assert.deepEqual(
    first.cells.map((cell) => [cell.dateLabel, cell.label, cell.done, cell.today]),
    [
      ['1/4', '그림책 읽기', true, false],
      ['5', null, false, false],
      ['6', '비밀 우체국', true, false],
      ['7', null, false, true],
      ['8', '상상력 연구소', false, false],
      ['9', '주간 리포트', false, false],
      ['10', null, false, false],
    ],
  );
  assert.equal(grid.rows[3].cells[6].date, '2027-01-31');
  assert.equal(grid.rows[1].current, false);
});

test('요약은 오늘, 다음 모험, 다음 리포트를 보여 준다', () => {
  assert.equal(monthDayWeekday('2027-01-07'), '1월 7일 목요일');
  assert.deepEqual(winterScheduleSummary('2027-01-04', '2027-01-31', '2027-01-07'), {
    today: { value: '28일 중 4일째', sub: '1월 7일 목요일' },
    next: { value: '상상력 연구소', sub: '1월 8일 금요일에 열려요' },
    report: { value: '1월 9일 토요일', sub: '오전 9시에 열려요' },
  });
  const friday = winterScheduleSummary('2027-01-04', '2027-01-31', '2027-01-08');
  assert.equal(friday.next.value, '그림책 읽기');
  assert.equal(friday.next.sub, '1월 11일 월요일에 열려요');
  const reportDay = winterScheduleSummary('2027-01-04', '2027-01-31', '2027-01-09');
  assert.equal(reportDay.report.value, '1월 9일 토요일');
  const sunday = winterScheduleSummary('2027-01-04', '2027-01-31', '2027-01-10');
  assert.equal(sunday.report.value, '1월 16일 토요일');
  const before = winterScheduleSummary('2027-01-04', '2027-01-31', '2027-01-02');
  assert.equal(before.today.value, '2일 뒤 시작');
  assert.equal(before.next.sub, '1월 4일 월요일에 열려요');
});

test('홈 카드는 결제 끝난 이용권과 입금 확인 중 주문을 나눠 받는다', () => {
  const order = {
    id: 'o', orderNo: 'W0124', status: 'CHECKING' as const, product: 'BASIC', listPrice: 19900, discount: 0, amount: 19900,
    cohort: 'REGULAR' as const, accessStartsOn: '2027-01-04', accessEndsOn: '2027-01-31', accountEmail: null,
    depositDeadlineAt: '2027-01-11T14:59:00Z', createdAt: '2027-01-02T00:00:00Z', paidAt: null, refundRequestedAt: null,
  };
  const checking = standingFrom({ order, bank: null, passOpen: false, schedule: null });
  assert.equal(checking?.pass, null);
  assert.equal(checking?.checking?.orderNo, 'W0124');
  const paid = standingFrom({ order: { ...order, status: 'PAID' }, bank: null, passOpen: true, schedule: null });
  assert.equal(paid?.checking, null);
  assert.equal(paid?.pass?.order.status, 'PAID');
  assert.equal(standingFrom({ order: { ...order, status: 'CANCELED' }, bank: null, passOpen: false, schedule: null }), null);
});

test('입금 마감은 시안처럼 "1월 11일 23:59"로 쓴다', () => {
  assert.equal(winterDeadlineLabel('2027-01-12T00:00:00+09:00'), '1월 11일 23:59');
  assert.equal(winterDeadlineLabel('2027-01-11T14:59:00Z'), '1월 11일 23:59');
  assert.equal(winterDeadlineLabel(null), '');
});

test('주문 상세 날짜와 문의 글을 만든다', () => {
  assert.equal(kstDottedDate('2027-01-03T16:00:00Z'), '2027. 1. 4');
  assert.equal(kstDottedDate(null), '');
  assert.equal(winterInquiryMessage('W0124', '환불', '  일정이 바뀌었어요 '), '[주문 문의 W0124 · 환불] 일정이 바뀌었어요');
  assert.equal(winterInquiryMessage('W0124', '다른 문의', ''), '[주문 문의 W0124 · 다른 문의]');
  assert.equal(winterInquiryMessage('W0124', '환불', 'a'.repeat(3000)).length, 2000);
});
