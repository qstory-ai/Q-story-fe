import assert from 'node:assert/strict';
import { test } from 'node:test';
import { printedReportPath, validPrintedReportToken } from './printed-report-link';

test('printed QR preserves the exact token through nested signup and onboarding next URLs', () => {
  const token = 'A-_'.repeat(14) + 'B';
  const destination = printedReportPath(token);
  const signup = new URL('/?flow=sign-up&role=parent&next=' + encodeURIComponent(destination), 'https://demo.qstory.ai.kr');
  const onboarding = new URL('/onboarding/parent?next=' + encodeURIComponent(signup.searchParams.get('next')!), signup.origin);
  const resumed = new URL(onboarding.searchParams.get('next')!, signup.origin);
  assert.equal(resumed.pathname, '/report-access');
  assert.equal(resumed.searchParams.get('token'), token);
  assert.ok(validPrintedReportToken(token));
  for (const invalid of [null, '', 'A'.repeat(42), 'A'.repeat(44), '/'.repeat(43)]) assert.equal(validPrintedReportToken(invalid), false);
});
