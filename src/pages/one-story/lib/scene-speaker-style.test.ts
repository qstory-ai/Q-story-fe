import assert from 'node:assert/strict';
import test from 'node:test';

import { sceneSpeakerStyle } from './scene-speaker-style';

test('등장인물이 말하면 자막 바에 쓸 이름과 색을 돌려준다', () => {
  const dani = sceneSpeakerStyle('SLEEP-SPK-DANI');
  assert.equal(dani?.displayName, '단이');
  assert.equal(dani?.color, '#2f7cb0');
  assert.equal(dani?.tint, '#ddf1ff');
  assert.match(dani?.faceImageUri ?? '', /avatars\/sleep-dani-face\.webp$/);
  assert.deepEqual(dani?.faceBox, { width: 225, height: 230, bottom: 6 });
  assert.equal(sceneSpeakerStyle('SLEEP-SPK-DUDU')?.color, '#45996c');
  assert.equal(sceneSpeakerStyle('HG-SPK-GRETEL')?.faceBox, undefined);
});

test('얼굴 그림이 없는 인물은 이름 탭과 색만 준다', () => {
  const witch = sceneSpeakerStyle('HG-SPK-WITCH');
  assert.equal(witch?.displayName, '마녀');
  assert.equal(witch?.faceImageUri, undefined);
  assert.equal(sceneSpeakerStyle('HG-SPK-OLD_WOMAN')?.color, witch?.color);
});

test('이야기 데이터의 이름이 있으면 그 이름을 쓴다', () => {
  assert.equal(sceneSpeakerStyle('HG-SPK-FATHER', '나무꾼 아빠')?.displayName, '나무꾼 아빠');
  assert.equal(sceneSpeakerStyle('HG-SPK-FATHER', '  ')?.displayName, '아빠');
});

test('해설·큐돌이·모르는 화자는 흰 자막 바 그대로다', () => {
  for (const id of ['HG-SPK-NARRATOR', 'HG-SPK-GUIDE', 'SLEEP-SPK-NARRATOR', 'SLEEP-SPK-GUIDE', 'SLEEP-SPK-DAD', 'X', null, undefined]) {
    assert.equal(sceneSpeakerStyle(id), null);
  }
});
