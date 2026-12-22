import assert from 'node:assert/strict';
import test from 'node:test';

// 공개 API(index)는 화면 컴포넌트까지 불러와 node 테스트에서 react-native가 깨진다. 문서 데이터만 직접 읽는다.
// eslint-disable-next-line import-x/no-restricted-paths
import { LEGAL_DOCS } from '@/entities/legal/model/legal-docs';

import { OVERSEAS_TRANSFER_RECIPIENTS } from './overseas-transfer';

/** 업체 이름의 첫 낱말(괄호 앞). 처리방침 표는 이름 뒤에 누리집 주소를 붙여서 첫 부분으로 찾는다. */
function companyName(recipient: string): string {
  return recipient.split(' (')[0];
}

test('가입 화면 국외 이전 표의 업체는 모두 처리방침 제5조에 있다', () => {
  const privacy = LEGAL_DOCS.privacy.markdown;
  const section5 = privacy.slice(privacy.indexOf('## 제5조'), privacy.indexOf('## 제6조'));
  for (const row of OVERSEAS_TRANSFER_RECIPIENTS) {
    assert.ok(section5.includes(companyName(row.recipient)), `${row.recipient}: 처리방침 제5조에 없음`);
  }
});

test('처리방침 제5조의 국외 업체는 모두 가입 화면 표에 있다', () => {
  const privacy = LEGAL_DOCS.privacy.markdown;
  const section5 = privacy.slice(privacy.indexOf('## 제5조'), privacy.indexOf('## 제6조'));
  const names = section5
    .split('\n')
    .filter((line) => line.startsWith('| ') && !line.startsWith('| 이전받는 자') && !line.startsWith('| ---'))
    .map((line) => companyName(line.slice(2).split(' |')[0]));
  const signup = OVERSEAS_TRANSFER_RECIPIENTS.map((row) => companyName(row.recipient));
  for (const name of names) assert.ok(signup.includes(name), `${name}: 가입 화면 표에 없음`);
});
