// @ts-nocheck -- Node 테스트 러너 타입은 번들에서 의도적으로 제외한다.
import assert from 'node:assert/strict';
import test from 'node:test';

import { StoryCompletionApiError } from '@/entities/story-completion';

import { demoAnalysisOnError } from './use-demo-analysis';

test('질문을 모두 건너뛰어 서버에 체험 회차가 없으면(404) 실패 대신 남긴 말 없음으로 보여 준다', () => {
  assert.equal(demoAnalysisOnError(new StoryCompletionApiError('', 'NOT_FOUND', 404)).status, 'SKIPPED');
  assert.equal(demoAnalysisOnError(new StoryCompletionApiError('', 'VALIDATION_FAILED', 400)).status, 'FAILED');
  assert.equal(demoAnalysisOnError(new StoryCompletionApiError('', 'QSTORY_PROXY_ROUTE_NOT_ALLOWED', 404)).status, 'FAILED');
  assert.equal(demoAnalysisOnError(new Error('network')).status, 'FAILED');
});
