import assert from 'node:assert/strict';
import test from 'node:test';

import { activityGuideVoice } from './activity-work-api';

test('활동 질문은 이야기 밖 안내자(큐돌이) 목소리로 읽는다', () => {
  const context = {
    narratorId: 'SLEEP-SPK-NARRATOR',
    characters: [{ id: 'SLEEP-SPK-DANI', name: '단이' }, { id: 'SLEEP-SPK-GUIDE', name: '큐돌이' }],
  };
  assert.equal(activityGuideVoice(context), 'SLEEP-SPK-GUIDE');
});

test('안내자가 없으면 내레이터, 활동 정보가 없으면 읽지 않는다', () => {
  assert.equal(activityGuideVoice({ narratorId: 'HG-SPK-NARRATOR', characters: [{ id: 'HG-SPK-GRETEL', name: '그레텔' }] }), 'HG-SPK-NARRATOR');
  assert.equal(activityGuideVoice(null), null);
});

test('서버가 알려 준 안내자(guideId)를 먼저 쓴다. 인터뷰 대상 목록에 큐돌이가 없어도 펜리르로 읽는다', () => {
  const context = { narratorId: 'HG-SPK-NARRATOR', guideId: 'HG-SPK-GUIDE', characters: [{ id: 'HG-SPK-GRETEL', name: '그레텔' }] };
  assert.equal(activityGuideVoice(context), 'HG-SPK-GUIDE');
});
