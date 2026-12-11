// @ts-nocheck -- Node 테스트 러너 타입은 Expo 번들에서 의도적으로 제외한다.
import assert from 'node:assert/strict';
import test from 'node:test';

import { childNickname, nameInvitePrompt } from './invite-name';

test('받침 있는 이름엔 "이"를 붙이고 없는 이름은 그대로 둔다', () => {
  assert.equal(childNickname('민준'), '민준이');
  assert.equal(childNickname('서아'), '서아');
  assert.equal(childNickname(' Mia '), 'Mia');
  assert.equal(childNickname(''), '');
});

test('"너도"를 아이 이름으로 바꾼다', () => {
  assert.equal(nameInvitePrompt('너도 자야 하는데 더 놀고 싶었던 적 있어?', '민준'), '민준이도 자야 하는데 더 놀고 싶었던 적 있어?');
  assert.equal(nameInvitePrompt('너도 자야 하는데 더 놀고 싶었던 적 있어?', '서아'), '서아도 자야 하는데 더 놀고 싶었던 적 있어?');
});

test('문장 가운데 "너라면"도 바꾼다', () => {
  assert.equal(
    nameInvitePrompt('종이 깃발이 자꾸 떨어지네. 너라면 어떻게 해 보고 싶어?', '하윤'),
    '종이 깃발이 자꾸 떨어지네. 하윤이라면 어떻게 해 보고 싶어?',
  );
});

test('이름이 없으면 그대로 두고 "너무" 같은 낱말은 건드리지 않는다', () => {
  assert.equal(nameInvitePrompt('너도 자야 하는데', ''), '너도 자야 하는데');
  assert.equal(nameInvitePrompt('너무 졸려. 너희도 그래?', '민준'), '너무 졸려. 너희도 그래?');
});

test('따옴표로 시작하는 질문과 "네가"도 이름으로 바꾼다(헨젤과 그레텔 QA 12-11)', () => {
  assert.equal(
    nameInvitePrompt('“너라면 빵 대신 어떤 걸로 길을 표시했을 것 같아?”', '민준'),
    '“민준이라면 빵 대신 어떤 걸로 길을 표시했을 것 같아?”',
  );
  assert.equal(
    nameInvitePrompt('“남매 앞에 다리도 배도 없는 물길이 있네. 네가 동화 속 남매를 도와준다면 어떻게 도와주고 싶어?”', '서아'),
    '“남매 앞에 다리도 배도 없는 물길이 있네. 서아가 동화 속 남매를 도와준다면 어떻게 도와주고 싶어?”',
  );
});
