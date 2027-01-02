import assert from 'node:assert/strict';
import test from 'node:test';

import { sceneSpeakerStyle, type SpeakerFace } from './scene-speaker-style';

const uriOf = (face?: SpeakerFace) => (face && 'uri' in face ? face.uri : '');

test('등장인물이 말하면 자막 바에 쓸 이름과 색을 돌려준다', () => {
  const dani = sceneSpeakerStyle('SLEEP-SPK-DANI');
  assert.equal(dani?.displayName, '단이');
  assert.equal(dani?.color, '#2f7cb0');
  assert.equal(dani?.tint, '#ddf1ff');
  assert.match(uriOf(dani?.face), /avatars\/sleep-dani-caption\.webp$/);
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
    assert.ok(uriOf(style?.face).endsWith(`avatars/${file}.webp`), id);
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

test('눈사람 인물은 모험대와 같은 얼굴을 쓰고 장에 따라 옷차림이 바뀐다', () => {
  const faceFile = (id: string, scene?: string) => {
    const face = sceneSpeakerStyle(id, null, scene)?.face;
    return face && 'kidImage' in face ? face.kidImage : '';
  };
  assert.match(faceFile('SN-SPK-DONGGLE', 'SN-C01'), /donggle-noscarf/);
  assert.match(faceFile('SN-SPK-DONGGLE', 'SN-C05'), /donggle-apron/);
  assert.match(faceFile('SN-SPK-DONGGLE', 'SN-C12'), /donggle-partyhat/);
  assert.match(faceFile('SN-SPK-DONGGLE', 'SN-C09'), /speakers\/donggle\.png$/);
  assert.match(faceFile('SN-SPK-YEOREUM', 'SN-C03'), /yeoreum-winter/);
  assert.match(faceFile('SN-SPK-YEOREUM', 'SN-C04'), /speakers\/yeoreum\.png$/);
  assert.match(faceFile('SN-SPK-STAFF', 'SN-C07'), /rink-staff/);
  assert.match(faceFile('SN-SPK-CUSTOMER', 'SN-C06'), /bingsu-grandma/);

  const donggle = sceneSpeakerStyle('SN-SPK-DONGGLE', '동글이', 'SN-C09');
  assert.equal(donggle?.color, '#2f7cb0');
  assert.equal(donggle?.tint, '#ddf1ff');
  assert.deepEqual(donggle?.face?.frame, { left: 6, bottom: 6, width: 196, height: 243, bottomLeftRadius: 42 });
  assert.deepEqual(donggle?.face?.image, { left: -26.12, bottom: 0, width: 214, height: 214 });

  // 10장 친구들은 얼굴 없이 이름표와 색만, 해설·큐돌이는 흰 바 그대로.
  const friends = sceneSpeakerStyle('SN-SPK-KID', '아이들', 'SN-C10');
  assert.equal(friends?.color, '#45996c');
  assert.equal(friends?.face, undefined);
  assert.equal(sceneSpeakerStyle('SN-SPK-NARRATOR', '큐돌이', 'SN-C03'), null);
  assert.equal(sceneSpeakerStyle('SN-SPK-GUIDE', '큐돌이', 'SN-C03'), null);
});
