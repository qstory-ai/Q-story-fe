import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { AdminPreregItem } from '../api/admin-winter-prereg-api';
import { isMailTarget, kstText, preregCsv } from './prereg-csv';

const base: AdminPreregItem = {
  id: 'p1', email: 'a@example.com', member: true, product: 'UNDECIDED', purchaseMailOptIn: true, entryFrom: 'home_banner',
  utmSource: null, createdAt: '2026-12-28T10:05:30+09:00', canceledAt: null, confirmationSent: true, orderNo: null, orderStatus: null,
};

test('1월 4일 메일 대상은 받기로 했고 취소도 살아 있는 주문도 없는 신청이다', () => {
  assert.equal(isMailTarget(base), true);
  assert.equal(isMailTarget({ ...base, purchaseMailOptIn: false }), false);
  assert.equal(isMailTarget({ ...base, canceledAt: '2026-12-29T00:00:00+09:00' }), false);
  assert.equal(isMailTarget({ ...base, orderNo: 'W0101', orderStatus: 'PENDING' }), false);
  assert.equal(isMailTarget({ ...base, orderNo: 'W0101', orderStatus: 'EXPIRED' }), true);
});

test('KST 시각은 분까지만 보인다', () => {
  assert.equal(kstText('2026-12-28T10:05:30+09:00'), '2026-12-28 10:05');
  assert.equal(kstText(null), '');
});

test('CSV는 BOM과 머리줄로 시작하고 수식처럼 보이는 칸과 쉼표를 감싼다', () => {
  const csv = preregCsv([base, { ...base, id: 'p2', email: '=cmd@example.com', entryFrom: 'a,b', member: false, orderNo: 'W0102', orderStatus: 'PAID' }]);
  assert.ok(csv.startsWith('﻿신청 시각,이메일,회원'));
  const lines = csv.slice(1).trimEnd().split('\r\n');
  assert.equal(lines.length, 3);
  assert.equal(lines[1], '2026-12-28 10:05,a@example.com,회원,미정,받기,O,home_banner,,신청 중,,보냄,,');
  assert.equal(lines[2], "2026-12-28 10:05,'=cmd@example.com,비회원,미정,받기,,\"a,b\",,신청 중,,보냄,W0102,결제 완료");
});
