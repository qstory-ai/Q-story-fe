import assert from 'node:assert/strict';
import test from 'node:test';

import { rosterEntryLabel } from './roster-label';

test('명단 이름 옆에 보호자 번호 뒷자리를 붙인다', () => {
  assert.equal(rosterEntryLabel({ id: '1', name: '김민서', phoneLast4: '1234' }), '김민서 · 보호자 번호 뒷자리 1234');
  assert.equal(rosterEntryLabel({ id: '2', name: '이하준', phoneLast4: null }), '이하준');
});
