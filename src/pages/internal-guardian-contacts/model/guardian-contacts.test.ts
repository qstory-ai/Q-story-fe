/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { formatPhone, guardianContactsCsv, guardianLink, guardianMessage, type GuardianContact } from './guardian-contacts';

const invite = (code: string) => `https://qstory.ai.kr/join?code=${code}`;

function contact(overrides: Partial<GuardianContact> = {}): GuardianContact {
  return {
    id: 'c1',
    studentId: 's1',
    childName: '김하늘',
    className: '12월 체험',
    organizationName: '송파도서관',
    phone: '01012345678',
    joinCode: 'JOIN01',
    claimCode: 'ABC123',
    linked: false,
    createdAt: '2026-12-01T03:00:00Z',
    sentAt: null,
    ...overrides,
  };
}

test('guardianLink is the same link as the tablet QR, and falls back to the class link once linked', () => {
  assert.equal(guardianLink(contact(), invite), 'https://qstory.ai.kr/join?code=JOIN01&claim=ABC123');
  assert.equal(guardianLink(contact({ claimCode: null, linked: true }), invite), 'https://qstory.ai.kr/join?code=JOIN01');
  assert.equal(guardianLink(contact({ joinCode: null }), invite), null);
});

test('guardianMessage names the place and child and ends with the link', () => {
  const message = guardianMessage(contact(), 'https://x/join?code=A&claim=B');
  assert.match(message, /송파도서관에서 김하늘 친구가/);
  assert.match(message, /집에서 한 번 더 해 보세요/);
  assert.ok(message.endsWith('https://x/join?code=A&claim=B'));
  assert.doesNotMatch(guardianMessage(contact({ organizationName: null }), null), /에서 김하늘|http/);
});

test('formatPhone adds dashes', () => {
  assert.equal(formatPhone('01012345678'), '010-1234-5678');
  assert.equal(formatPhone('0111234567'), '011-123-4567');
});

test('guardianContactsCsv quotes the multi-line message and starts with a BOM', () => {
  const row = contact();
  const csv = guardianContactsCsv([{ contact: row, link: 'L', message: '첫 줄\n둘째 "줄"' }]);
  assert.equal(csv.charCodeAt(0), 0xfeff);
  assert.ok(csv.slice(1).startsWith('아이 이름,'));
  assert.ok(csv.includes('김하늘,송파도서관,12월 체험,010-1234-5678,L,"첫 줄\n둘째 ""줄""",'));
});
