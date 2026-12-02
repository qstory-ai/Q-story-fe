import assert from 'node:assert/strict';
import test from 'node:test';

import { passCard } from './script';

const template = {
  screenTitle: '꼬마 기자증이 나왔어!', cardTitle: '꼬마 기자증', brand: 'Q-STORY PRESS', theme: 'pass' as const,
  icon: 'activity-reporter/icon-newspaper', stamp: null, photo: 'camera' as const,
  fields: [{ label: '이름', value: '{owner}' }],
  guide: '{guest:을/를} 멋지게 인터뷰했어! 이제 {child:이는/는} 진짜 꼬마 기자야.', cta: '기사 쓰러 가기',
};

test('아이 이름을 알면 기자증 안내에서 불러 준다', () => {
  assert.equal(passCard(template, '아름 기자', '나 대신 좀 자 줘!', '두두', '아름').guide, '두두를 멋지게 인터뷰했어! 이제 아름이는 진짜 꼬마 기자야.');
  assert.equal(passCard(template, '지우 기자', '나 대신 좀 자 줘!', '단이', '지우').guide, '단이를 멋지게 인터뷰했어! 이제 지우는 진짜 꼬마 기자야.');
  assert.equal(passCard(null, '아름 기자', '책', '두두', '아름').guide, '두두를 멋지게 인터뷰했어! 이제 아름이는 진짜 꼬마 기자야.');
});

test('이름을 모르면 이름 자리를 빼고 읽는다', () => {
  assert.equal(passCard(template, '꼬마 기자', '책', '두두').guide, '두두를 멋지게 인터뷰했어! 이제 진짜 꼬마 기자야.');
  assert.equal(passCard(null, '꼬마 기자', '책', '두두').guide, '두두를 멋지게 인터뷰했어! 이제 진짜 꼬마 기자야.');
});
