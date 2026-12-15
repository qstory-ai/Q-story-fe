import assert from 'node:assert/strict';
import test from 'node:test';

import { parseReporterTopics } from './activity-work-api';

test('기획 카드의 아이콘·삽화·첫 인사를 받고, http가 아닌 그림 주소는 버린다', () => {
  const topics = parseReporterTopics([
    { guestId: 'SLEEP-SPK-DUDU', guestName: '두두', title: '신기한 깃발의 비밀', description: '양말 깃발', icon: '⚑',
      imageUrl: 'https://cdn.example/p29.webp', opening: ' 내가 양말로 깃발을 만들었잖아? ' },
    { guestId: 'SLEEP-SPK-DANI', guestName: '단이', title: '특별한 아침', description: '', imageUrl: 'javascript:alert(1)' },
    { guestId: '', title: '인물 없음' },
  ]);
  assert.deepEqual(topics, [
    { guestId: 'SLEEP-SPK-DUDU', guestName: '두두', title: '신기한 깃발의 비밀', description: '양말 깃발', icon: '⚑',
      imageUrl: 'https://cdn.example/p29.webp', opening: '내가 양말로 깃발을 만들었잖아?' },
    { guestId: 'SLEEP-SPK-DANI', guestName: '단이', title: '특별한 아침', description: '' },
  ]);
});

test('인물이 둘인 카드는 key와 두 인물을 받고, 하나뿐이면 guests를 두지 않는다', () => {
  const topics = parseReporterTopics([
    { key: 'hg-siblings', guestId: 'HG-SPK-HANSEL', guestName: '헨젤과 그레텔', title: '헨젤과 그레텔의 진짜 마음', description: '두 친구 생각',
      guests: [{ id: 'HG-SPK-HANSEL', name: '헨젤', intro: '돌과 빵으로 길을 표시한 오빠' }, { id: 'HG-SPK-GRETEL', name: '그레텔' }, { id: '', name: '빈 인물' }] },
    { key: 'hg-witch', guestId: 'HG-SPK-WITCH', guestName: '마녀', title: '마녀와 과자집의 비밀', description: '', guests: [{ id: 'HG-SPK-WITCH', name: '마녀' }] },
  ]);
  assert.deepEqual(topics, [
    { guestId: 'HG-SPK-HANSEL', guestName: '헨젤과 그레텔', title: '헨젤과 그레텔의 진짜 마음', description: '두 친구 생각', key: 'hg-siblings',
      guests: [{ id: 'HG-SPK-HANSEL', name: '헨젤', intro: '돌과 빵으로 길을 표시한 오빠' }, { id: 'HG-SPK-GRETEL', name: '그레텔' }] },
    { guestId: 'HG-SPK-WITCH', guestName: '마녀', title: '마녀와 과자집의 비밀', description: '', key: 'hg-witch' },
  ]);
});

test('요청 상한(429)이면 서버가 말한 시간이나 점점 길게 기다렸다 다시 보내고, 다른 실패는 한 번만 다시 보낸다', async () => {
  const { ActivityRequestError, activityRetryDelay, retryAfterMs } = await import('./activity-work-api');
  const limited = new ActivityRequestError('쉬는 중', 429);
  assert.deepEqual([0, 1, 2, 3, 4].map(attempt => activityRetryDelay(limited, attempt)), [1500, 3000, 6000, 8000, null]);
  assert.equal(activityRetryDelay(new ActivityRequestError('쉬는 중', 429, 2000), 0), 2000);
  assert.equal(activityRetryDelay(new Error('끊김'), 0), 400);
  assert.equal(activityRetryDelay(new Error('끊김'), 1), null);
  assert.equal(retryAfterMs('3'), 3000);
  assert.equal(retryAfterMs(null), null);
});
