// @ts-nocheck -- Node 테스트 러너 타입은 번들에서 의도적으로 제외한다.
import assert from 'node:assert/strict';
import test from 'node:test';

import { balanceQuestionLines, lineWidth, questionCardFontSize } from './balance-lines';

test('질문 카드 글은 구절이 끝나는 자리에서 두 줄로 나눈다', () => {
  assert.equal(balanceQuestionLines('너도 자야 하는데 더 놀고 싶었던 적 있어?'), '너도 자야 하는데\n더 놀고 싶었던 적 있어?');
});

test('짧거나 이미 줄바꿈이 있으면 그대로 둔다', () => {
  assert.equal(balanceQuestionLines('뭐가 궁금해?'), '뭐가 궁금해?');
  assert.equal(balanceQuestionLines('첫 줄\n둘째 줄이 조금 더 길어요'), '첫 줄\n둘째 줄이 조금 더 길어요');
});

test('구절 끝이 없으면 두 줄 길이가 비슷한 곳에서 나눈다', () => {
  assert.equal(balanceQuestionLines('두두는 어떤 생각을 했는지 궁금하지 않아?').split('\n').length, 2);
});

test('아이 이름이 들어가도 절 끝에서 나눈다', () => {
  assert.equal(balanceQuestionLines('민준이도 자야 하는데 더 놀고 싶었던 적 있어?'), '민준이도 자야 하는데\n더 놀고 싶었던 적 있어?');
});

test('문장이 여럿이면 문장 끝에서 먼저 나누고 긴 문장만 다시 나눈다', () => {
  assert.equal(
    balanceQuestionLines('“남매 앞에 다리도 배도 없는 물길이 있네. 서아가 동화 속 남매를 도와준다면 어떻게 도와주고 싶어?”'),
    '“남매 앞에 다리도 배도 없는 물길이 있네.\n서아가 동화 속 남매를 도와준다면\n어떻게 도와주고 싶어?”',
  );
  assert.equal(balanceQuestionLines('좋아. 다음은 뭘까 궁금하지?'), '좋아.\n다음은 뭘까 궁금하지?');
});

test('넓은 카드 한 줄을 넘는 문장은 구절 끝에서 나눈다(QA 12-15, 「배도 없는 / 물길이」로 끊겼다)', () => {
  const lines = balanceQuestionLines('“남매 앞에 다리도 배도 없는 물길이 있네. 김민서가 동화 속 남매를 도와준다면 어떻게 도와주고 싶어?”').split('\n');
  assert.deepEqual(lines, ['“남매 앞에 다리도 배도 없는 물길이 있네.', '김민서가 동화 속 남매를 도와준다면', '어떻게 도와주고 싶어?”']);
  for (const line of lines) assert.ok(lineWidth(line) <= 19, line);
});

test('44에서 넘치는 줄이 있으면 질문 카드 글자를 40으로 줄인다(QA 12-18, 「남매 앞에 /」로 끊겼다)', () => {
  assert.equal(questionCardFontSize(balanceQuestionLines('“남매 앞에 다리도 배도 없는 물길이 있네. 서아가 동화 속 남매를 도와준다면 어떻게 도와주고 싶어?”')), 40);
  assert.equal(questionCardFontSize(balanceQuestionLines('너도 자야 하는데 더 놀고 싶었던 적 있어?')), 44);
});
