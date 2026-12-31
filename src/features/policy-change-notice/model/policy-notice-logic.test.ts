// @ts-nocheck -- Node 테스트 러너 타입은 Expo 번들에서 의도적으로 제외한다.
import assert from 'node:assert/strict';
import test from 'node:test';

import { POLICY_NOTICE_UNTIL, isPolicyNoticeQuietPath, shouldShowPolicyNotice } from './policy-notice-logic';

const base = { role: 'PARENT', pathname: '/library', seen: false, now: Date.parse('2026-12-23T10:00:00+09:00') };

test('고객 계정이 일반 화면에 있으면 띄운다', () => {
  assert.equal(shouldShowPolicyNotice(base), true);
  assert.equal(shouldShowPolicyNotice({ ...base, role: 'TUTOR', pathname: '/tutor' }), true);
  assert.equal(shouldShowPolicyNotice({ ...base, role: 'DIRECTOR', pathname: '/organization/classes' }), true);
});

test('로그인 전, 팀 계정에는 띄우지 않는다', () => {
  assert.equal(shouldShowPolicyNotice({ ...base, role: null }), false);
  assert.equal(shouldShowPolicyNotice({ ...base, role: 'STAFF' }), false);
  assert.equal(shouldShowPolicyNotice({ ...base, role: 'QA' }), false);
});

test('확인을 눌렀으면 다시 띄우지 않는다', () => {
  assert.equal(shouldShowPolicyNotice({ ...base, seen: true }), false);
});

test('시행일 당일까지만 띄운다', () => {
  assert.equal(shouldShowPolicyNotice({ ...base, now: Date.parse('2027-01-21T23:59:00+09:00') }), true);
  assert.equal(shouldShowPolicyNotice({ ...base, now: POLICY_NOTICE_UNTIL }), false);
});

test('아이가 보는 화면과 진입·약관 화면에서는 조용히 있는다', () => {
  for (const path of ['/stories/abc/play', '/stories/abc/activities/author', '/tutor/classes/c1/kiosk', '/tutor/classes/c1/kiosk/done/s1', '/demo', '/login', '/privacy', '/payment/checkout', '/qa/issues', '/admin/mail']) {
    assert.equal(isPolicyNoticeQuietPath(path), true, path);
  }
  for (const path of ['/library', '/parent', '/mypage', '/tutor/classes/c1', '/reports']) {
    assert.equal(isPolicyNoticeQuietPath(path), false, path);
  }
});

test('바뀐 방침에 동의하고 가입한 회원에게는 새 브라우저에서도 띄우지 않는다(QA 12-23)', () => {
  assert.equal(shouldShowPolicyNotice({ ...base, joinedAt: '2027-01-02T03:00:00Z' }), false);
  assert.equal(shouldShowPolicyNotice({ ...base, joinedAt: '2026-12-28T03:00:00Z' }), true);
  assert.equal(shouldShowPolicyNotice({ ...base, joinedAt: '2026-11-01T00:00:00Z' }), true);
  assert.equal(shouldShowPolicyNotice({ ...base, joinedAt: null }), true);
});
