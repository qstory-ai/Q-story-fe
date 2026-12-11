import assert from 'node:assert/strict';
import test from 'node:test';
import { qaBrowser, qaDevice, qaEnvironment, qaOs } from './report-capture';

const IPAD_DESKTOP = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';
const MAC_CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const GALAXY_TAB = 'Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Safari/537.36';
const GALAXY_PHONE = 'Mozilla/5.0 (Linux; Android 14; SM-S921N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';

test('기기를 노션 환경 칸 선택지로 고른다', () => {
  assert.equal(qaDevice(IPAD_DESKTOP, 5), '아이패드');
  assert.equal(qaDevice(IPAD_DESKTOP, 0), null);
  assert.equal(qaDevice(MAC_CHROME, 0), 'Mac/Chrome');
  assert.equal(qaDevice(GALAXY_TAB, 5), '갤럭시탭');
  assert.equal(qaDevice(GALAXY_PHONE, 5), '갤럭시폰');
  assert.equal(qaDevice(IPHONE, 5), '아이폰');
  assert.equal(qaDevice('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36', 0), null);
});

test('브라우저와 운영체제 이름', () => {
  assert.equal(qaBrowser(GALAXY_TAB), '삼성 인터넷 26.0');
  assert.equal(qaBrowser(MAC_CHROME), 'Chrome 131.0.0.0');
  assert.equal(qaBrowser(IPHONE), 'Safari 18.1');
  assert.equal(qaOs(IPHONE, 5), 'iOS 18.1');
  assert.equal(qaOs(GALAXY_TAB, 5), 'Android 14');
  assert.equal(qaOs(IPAD_DESKTOP, 5), 'iPadOS (데스크톱 모드)');
});

test('접속 환경 묶음에 서버와 화면 크기를 넣는다', () => {
  const environment = qaEnvironment({ userAgent: GALAXY_TAB, maxTouchPoints: 5, viewport: { width: 1280, height: 800 }, screen: { width: 1280, height: 800 },
    pixelRatio: 2.0000001, hostname: 'qa.qstory.ai.kr', host: 'qa.qstory.ai.kr', language: 'ko-KR', native: false });
  assert.equal(environment.server, '운영서버');
  assert.equal(environment.device, '갤럭시탭');
  assert.equal(environment.viewport, '1280x800');
  assert.equal(environment.orientation, '가로');
  assert.equal(environment.pixelRatio, '2');
  const dev = qaEnvironment({ userAgent: 'x', maxTouchPoints: 0, viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 },
    pixelRatio: 3, hostname: 'admin.qstory.ai.kr', host: 'admin.qstory.ai.kr', language: 'ko', native: true });
  assert.equal(dev.server, '개발서버');
  assert.equal(dev.device, undefined);
  assert.equal(dev.orientation, '세로');
  assert.equal(dev.app, '앱(Capacitor)');
});
