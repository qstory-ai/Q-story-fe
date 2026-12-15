// @ts-nocheck -- Node 테스트 러너 타입은 Expo 번들에서 의도적으로 제외한다.
import assert from 'node:assert/strict';
import test from 'node:test';

import { ILLUSTRATION_ASPECT, MAX_SIDE_CROP, PORTRAIT_CENTER, PORTRAIT_SIDE_CROP, illustrationFocusX, illustrationFrame } from './illustration-frame';

test('wider screens fit the width and crop only the bottom', () => {
  // 휴대폰 가로 844x390 - 위는 붙이고 아래만 넘친다.
  const phone = illustrationFrame(844, 390);
  assert.equal(phone.left, 0);
  assert.equal(phone.top, 0);
  assert.equal(phone.width, 844);
  assert.ok(phone.height > 390);
  assert.equal(illustrationFrame(1920, 1080).height, 1080);
});

test('narrower screens crop at most MAX_SIDE_CROP per side and keep the top', () => {
  // 아이패드 가로 1024x768 - cover면 한쪽 12.5%가 잘린다.
  const ipad = illustrationFrame(1024, 768);
  const cropPerSide = -ipad.left / ipad.width;
  assert.ok(Math.abs(cropPerSide - MAX_SIDE_CROP) < 1e-9);
  assert.equal(ipad.top, 0);
  assert.ok(ipad.height < 768, 'the rest of the height shows the blurred backdrop');
  assert.ok(Math.abs(ipad.width / ipad.height - ILLUSTRATION_ASPECT) < 1e-9);
});

test('slightly narrow screens still fill the height (cover) when the side crop is small', () => {
  // 16:10 노트북 1440x900 - cover로 한쪽 약 5%만 잘린다.
  const laptop = illustrationFrame(1440, 900);
  assert.equal(laptop.height, 900);
  assert.ok(-laptop.left / laptop.width <= MAX_SIDE_CROP);
});

test('no frame before the screen is measured', () => {
  assert.equal(illustrationFrame(0, 0), null);
});

test('portrait screens enlarge the picture and center it above the caption', () => {
  // 휴대폰 세로 390x844 - 위에 붙이지 않고 화면 가운데쯤에 크게 놓는다.
  const phone = illustrationFrame(390, 844);
  assert.ok(Math.abs(-phone.left / phone.width - PORTRAIT_SIDE_CROP) < 1e-9);
  assert.ok(phone.top > 0);
  assert.ok(Math.abs(phone.top + phone.height / 2 - 844 * PORTRAIT_CENTER) < 1e-9);
  assert.ok(Math.abs(phone.width / phone.height - ILLUSTRATION_ASPECT) < 1e-9);
});

test('그림마다 정한 자리가 있으면 태블릿에서 그쪽을 남기고 반대쪽을 더 자른다(QA 12-15, p35 흰 천)', () => {
  const focus = illustrationFocusX('https://cdn.example/hansel-gretel/illustrations/hg40-p35-marked-return-path-s2.webp');
  assert.equal(focus, 0.85);
  assert.equal(illustrationFocusX('https://cdn.example/hg40-p01-home-table-s1.webp'), 0.5);
  const tablet = illustrationFrame(1180, 820, focus);
  assert.ok(tablet);
  // 흰 천은 그림 너비의 98%까지 있다. 화면 오른쪽 끝이 그보다 바깥이어야 한다.
  const visibleRight = (1180 - tablet.left) / tablet.width;
  assert.ok(visibleRight >= 0.98, String(visibleRight));
  // 넓은 화면은 양옆을 자르지 않아 그대로다.
  assert.deepEqual(illustrationFrame(1920, 1080, focus), illustrationFrame(1920, 1080));
});
