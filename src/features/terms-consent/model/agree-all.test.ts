import assert from 'node:assert/strict';
import test from 'node:test';

import { agreeAllTerms, consentUntouched } from './agree-all';

const EMPTY = { service: false, privacy: false, marketing: false, guardian: false, overseas: false };

test('아무것도 체크하지 않았을 때만 전체 동의 버튼으로 본다', () => {
  assert.equal(consentUntouched(EMPTY), true);
  assert.equal(consentUntouched({ ...EMPTY, privacy: true }), false);
  assert.equal(consentUntouched({ ...EMPTY, marketing: true }), false);
  assert.equal(consentUntouched(EMPTY, true), false);
});

test('전체 동의는 소식 받기까지 켜고 법정대리인 확인은 보호자만 켠다', () => {
  assert.deepEqual(agreeAllTerms('PARENT'), { service: true, privacy: true, marketing: true, overseas: true, guardian: true });
  assert.equal(agreeAllTerms('TUTOR').guardian, false);
  assert.equal(agreeAllTerms('DIRECTOR').marketing, true);
});
