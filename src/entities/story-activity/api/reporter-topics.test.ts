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
