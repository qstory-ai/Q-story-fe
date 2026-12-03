import assert from 'node:assert/strict';
import test from 'node:test';
import { isQdoriSpeaker } from './qdori-voice';

test('이야기꾼과 대화 친구는 모두 큐돌이 목소리를 지킨다', () => {
  for (const story of ['HG', 'SLEEP']) {
    assert.equal(isQdoriSpeaker(`${story}-SPK-NARRATOR`), true);
    assert.equal(isQdoriSpeaker(`${story}-SPK-GUIDE`), true);
  }
});

test('책 속 인물은 큐돌이 음성 정책의 대상이 아니다', () => {
  for (const speaker of ['HG-SPK-GRETEL', 'HG-SPK-HANSEL', 'SLEEP-SPK-DANI', 'SLEEP-SPK-DUDU']) {
    assert.equal(isQdoriSpeaker(speaker), false);
  }
});
