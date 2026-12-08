import assert from 'node:assert/strict';
import test from 'node:test';

import { rosterEntryLabel } from './roster-label';

test('출석 번호와 가린 이름을 보여 준다', () => {
  assert.equal(rosterEntryLabel({ id: '1', name: '김민서', number: 3, hasPhoneLast4: true }), '3번 김*서');
  assert.equal(rosterEntryLabel({ id: '2', name: '이하준' }, 5), '5번 이*준');
});

test('옛 서버가 보낸 보호자 번호 뒷자리는 붙여서 같은 이름을 구분한다', () => {
  assert.equal(rosterEntryLabel({ id: '1', name: '김민서', phoneLast4: '1234' }), '김*서 · 보호자 번호 뒷자리 1234');
  assert.equal(rosterEntryLabel({ id: '2', name: '이하준', phoneLast4: null }), '이*준');
});
