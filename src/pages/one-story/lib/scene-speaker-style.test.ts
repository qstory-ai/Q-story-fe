import assert from 'node:assert/strict';
import test from 'node:test';

import { sceneSpeakerStyle } from './scene-speaker-style';

test('등장인물이 말하면 자막 바에 쓸 이름과 색을 돌려준다', () => {
  const dani = sceneSpeakerStyle('SLEEP-SPK-DANI');
  assert.equal(dani?.displayName, '단이');
  assert.equal(dani?.color, '#2f7cb0');
  assert.equal(dani?.tint, '#ddf1ff');
  assert.match(dani?.face?.uri ?? '', /avatars\/sleep-dani-caption\.webp$/);
  assert.deepEqual(dani?.face?.image, { left: 9.57, bottom: 6, width: 176.86, height: 205.74, flip: true });
  assert.equal(sceneSpeakerStyle('SLEEP-SPK-DUDU')?.color, '#45996c');
});

test('헨젤과 그레텔 인물 색과 얼굴은 시안 컴포넌트(2427:2721) 값을 쓴다', () => {
  const expected = {
    'HG-SPK-HANSEL': ['hg-hansel-caption', '#45996c', '#dcf7e8', 221],
    'HG-SPK-GRETEL': ['hg-gretel-caption', '#bc3857', '#ffe0e8', 221],
    'HG-SPK-FATHER': ['hg-father-caption', '#b84e0d', '#ffe5d4', 221],
    'HG-SPK-STEPMOTHER': ['hg-stepmother-caption', '#2f7cb0', '#ddf1ff', 221],
    'HG-SPK-WITCH': ['hg-witch-caption', '#5a5062', '#e8e2ee', 233],
    'HG-SPK-OLD_WOMAN': ['hg-witch-caption', '#5a5062', '#e8e2ee', 233],
  } as const;
  for (const [id, [file, color, tint, height]] of Object.entries(expected)) {
    const style = sceneSpeakerStyle(id);
    assert.ok(style?.face?.uri.endsWith(`avatars/${file}.webp`), id);
    assert.equal(style?.color, color, id);
    assert.equal(style?.tint, tint, id);
    assert.deepEqual(style?.face?.frame, { left: 6, bottom: 6, width: 196, height, bottomLeftRadius: 42 }, id);
  }
});

test('이야기 데이터의 이름이 있으면 그 이름을 쓴다', () => {
  assert.equal(sceneSpeakerStyle('HG-SPK-FATHER', '나무꾼 아빠')?.displayName, '나무꾼 아빠');
  assert.equal(sceneSpeakerStyle('HG-SPK-FATHER', '  ')?.displayName, '아버지');
});

test('해설·큐돌이·모르는 화자는 흰 자막 바 그대로다', () => {
  for (const id of ['HG-SPK-NARRATOR', 'HG-SPK-GUIDE', 'SLEEP-SPK-NARRATOR', 'SLEEP-SPK-GUIDE', 'SLEEP-SPK-DAD', 'X', null, undefined]) {
    assert.equal(sceneSpeakerStyle(id), null);
  }
});
