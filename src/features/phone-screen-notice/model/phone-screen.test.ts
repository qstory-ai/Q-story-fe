// @ts-nocheck -- Node 테스트 러너 타입은 Expo 번들에서 의도적으로 제외한다.
import assert from 'node:assert/strict';
import test from 'node:test';

import { isPhoneSized, shouldShowPhoneNotice } from './phone-screen';

const base = { isNativePlatform: false, dismissed: false };

test('휴대폰은 세로든 가로든 안내한다', () => {
  assert.equal(isPhoneSized(390, 844), true);
  assert.equal(isPhoneSized(844, 390), true);
  assert.equal(isPhoneSized(360, 780), true);
  assert.equal(isPhoneSized(440, 956), true);
});

test('패드와 노트북은 안내하지 않는다', () => {
  assert.equal(isPhoneSized(744, 1133), false); // 아이패드 미니 세로
  assert.equal(isPhoneSized(1180, 820), false); // 아이패드 에어 가로
  assert.equal(isPhoneSized(1280, 800), false); // 갤럭시탭
  assert.equal(isPhoneSized(1440, 900), false);
});

test('크기를 아직 모르면 띄우지 않는다', () => {
  assert.equal(isPhoneSized(0, 0), false);
});

test('태블릿 앱이나 이미 닫은 창에서는 띄우지 않는다', () => {
  assert.equal(shouldShowPhoneNotice({ ...base, width: 390, height: 844 }), true);
  assert.equal(shouldShowPhoneNotice({ ...base, width: 390, height: 844, isNativePlatform: true }), false);
  assert.equal(shouldShowPhoneNotice({ ...base, width: 390, height: 844, dismissed: true }), false);
  assert.equal(shouldShowPhoneNotice({ ...base, width: 1180, height: 820 }), false);
});
