import assert from 'node:assert/strict';
import test from 'node:test';

import { forgetCredentialPhoto, lastCredentialPhoto, rememberCredentialPhoto } from './last-photo';

test('찍은 자격증 사진을 기억했다가 같은 아이의 다음 자격증에서 꺼낸다', () => {
  forgetCredentialPhoto();
  assert.equal(lastCredentialPhoto('u1:c1'), null);
  rememberCredentialPhoto('u1:c1', 'data:image/jpeg;base64,AAA');
  assert.equal(lastCredentialPhoto('u1:c1'), 'data:image/jpeg;base64,AAA');
  assert.equal(lastCredentialPhoto('u1:c2'), null);
});

test('기기 안 사진이 아닌 주소는 기억하지 않는다', () => {
  forgetCredentialPhoto();
  rememberCredentialPhoto('u1:c1', 'https://example.com/a.png');
  rememberCredentialPhoto('u1:c1', '');
  assert.equal(lastCredentialPhoto('u1:c1'), null);
});
