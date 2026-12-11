// @ts-nocheck -- Node 테스트 러너 타입은 번들에서 의도적으로 제외한다.
import assert from 'node:assert/strict';
import test from 'node:test';

import { deskLineY, guideBottomPadding } from './desk-line';

test('시안 크기에서는 책상 줄이 744 + 90에 온다', () => {
  assert.equal(deskLineY(1920, 1080, 90), 834);
});

test('화면 비율이 바뀌면 책상 줄도 바뀐다', () => {
  // 4:3 태블릿은 높이에 맞춰 늘어나 좌우가 잘린다.
  assert.equal(Math.round(deskLineY(1024, 768, 0)), Math.round((744 / 1080) * 768));
  // 더 넓은 화면은 폭에 맞춰 늘어나 위아래가 잘리고 줄이 아래로 내려간다.
  assert.ok(deskLineY(2400, 1000, 0) > (744 / 1080) * 1000);
});

test('문구 아래가 책상 줄 바로 위에 오도록 아래 여백을 정한다', () => {
  const padding = guideBottomPadding({ sceneHeight: 1080, deskY: 834, gap: 16, ctaGap: 40, buttonHeight: 90, minPadding: 40 });
  // 문구 아래 = 1080 - 여백 - 버튼 - 간격 = 818
  assert.equal(1080 - padding - 90 - 40, 818);
  // 줄이 너무 아래면 최소 여백을 지킨다.
  assert.equal(guideBottomPadding({ sceneHeight: 800, deskY: 790, gap: 16, ctaGap: 40, buttonHeight: 90, minPadding: 40 }), 40);
  // 버튼 높이를 아직 모르면 최소 여백.
  assert.equal(guideBottomPadding({ sceneHeight: 800, deskY: 500, gap: 16, ctaGap: 40, buttonHeight: 0, minPadding: 40 }), 40);
});
