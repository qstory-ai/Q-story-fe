import assert from 'node:assert/strict';
import test from 'node:test';

import { EMPTY_SHIPPING, formatPhone, shippingDraftFrom, shippingErrors, shippingInput, shippingReady } from './shipping-form';

const filled = { name: ' 이아름 보호자 ', phone: '010-1234-5678', zip: '04524', address: '서울 중구 세종대로 110', addressDetail: ' ' };

test('빈 배송지는 받는 분·연락처·주소를 모두 요구한다', () => {
  const errors = shippingErrors(EMPTY_SHIPPING);
  assert.deepEqual(Object.keys(errors).sort(), ['address', 'name', 'phone']);
  assert.equal(shippingReady(EMPTY_SHIPPING), false);
});

test('다 채우면 준비되고, 보낼 값은 정리된다', () => {
  assert.equal(shippingReady(filled), true);
  assert.deepEqual(shippingInput(filled), {
    name: '이아름 보호자',
    phone: '01012345678',
    zip: '04524',
    address: '서울 중구 세종대로 110',
    addressDetail: null,
    agreed: true,
  });
});

test('연락처 자리수와 우편번호 모양을 본다', () => {
  assert.equal(shippingErrors({ ...filled, phone: '010-12' }).phone, '연락처를 숫자로 다시 확인해 주세요.');
  assert.equal(shippingErrors({ ...filled, phone: '010abcd5678' }).phone, '연락처를 숫자로 다시 확인해 주세요.');
  assert.equal(shippingErrors({ ...filled, zip: '1234' }).address, '우편번호를 다시 확인해 주세요.');
  assert.equal(shippingErrors({ ...filled, zip: '' }).address, '주소 찾기로 받을 주소를 골라 주세요.');
});

test('서버 배송지를 입력값으로 바꾸고 연락처를 보기 좋게 쓴다', () => {
  assert.deepEqual(shippingDraftFrom(null), EMPTY_SHIPPING);
  assert.equal(shippingDraftFrom({ name: 'a', phone: '0101', zip: '1', address: 'b', addressDetail: null }).addressDetail, '');
  assert.equal(shippingDraftFrom({ name: 'a', phone: '01012345678', zip: '1', address: 'b', addressDetail: null }).phone, '010-1234-5678');
  assert.equal(formatPhone('01012345678'), '010-1234-5678');
  assert.equal(formatPhone('0212345678'), '02-1234-5678');
  assert.equal(formatPhone('12'), '12');
});
