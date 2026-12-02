import assert from 'node:assert/strict';
import { test } from 'node:test';
import { redactRecordingUrl } from './recording-url';

test('recording metadata never uploads printed QR tokens or nested signup return URLs', () => {
  for (const href of ['https://demo.qstory.ai.kr/report-access?token=private', 'https://demo.qstory.ai.kr/?flow=sign-up&next=%2Freport-access%3Ftoken%3Dprivate']) {
    const event = { type: 4, timestamp: 1, data: { href, width: 390, height: 844 } };
    const clean = redactRecordingUrl(event);
    assert.equal(clean.data.href, new URL(href).origin + new URL(href).pathname);
    assert.equal(clean.data.width, 390);
    assert.equal(event.data.href, href);
  }
});
