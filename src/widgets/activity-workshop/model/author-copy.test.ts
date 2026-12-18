// @ts-nocheck -- Node test runner.
import assert from 'node:assert/strict';
import test from 'node:test';
import { AUTHOR_THEME_CARDS, authorCopy, parseThemeCards } from './author-copy';

test('동화 작가 문구는 기본 값 위에 DB 값을 얹고 이름을 채운다', () => {
  const base = authorCopy(null, { name: '민서' });
  assert.equal(base.owner, '민서 작가');
  assert.equal(base.notesTitle, '민서 작가의 이야기 노트');
  assert.equal(base.doneSaved, '민서 작가가 만든 새 장면이 서재에 저장됐어. 엄마 아빠에게도 보여 줄게!');
  assert.equal(base.themeNotes.length, base.themes.length);
  assert.equal(base.intro('나 대신 좀 자 줘!'), '「나 대신 좀 자 줘!」의 다음 이야기,\n네가 작가가 되어 이어 줄래?');
  assert.equal(base.topic('이야기의 마지막', '다른 결말'), '이야기의 마지막 뒤 · 다른 결말');
  assert.equal(base.themeCta, '모험 고르러 가기');
  assert.equal(authorCopy(null, { isGroup: true }).owner, '우리 작가');
  assert.equal(authorCopy(null).owner, '꼬마 작가');

  const server = authorCopy({ COMMON: { vars: { buddy: '두두' } }, AUTHOR: { introText: '{buddy:과/와} 함께 「{title}」 뒷이야기를 만들어 볼까?', title: '' } }, { name: '하준' });
  assert.equal(server.intro('책'), '두두와 함께 「책」 뒷이야기를 만들어 볼까?');
  // 빈 글은 버리고 기본 값을 쓴다.
  assert.equal(server.title, '오늘은 내가 동화작가!');
});

test('모험 카드는 시안처럼 기본 3장이고 옛 themes 배열은 읽지 않는다', () => {
  const base = authorCopy(null);
  assert.deepEqual(base.themes, ['새로운 모험', '다른 결말', '새로운 친구']);
  assert.deepEqual(base.themeCards.map((card) => card.icon), ['island', 'star', 'heart']);
  // 111 마이그레이션의 4칸 themes는 옛 화면용이라 새 화면 카드에 끼어들지 않는다.
  const legacy = authorCopy({ AUTHOR: { themes: ['새로운 모험', '다른 결말', '새로운 친구', '자유롭게 상상하기'] } });
  assert.equal(legacy.themeCards.length, 3);
});

test('책 행의 themeCards는 장 수와 아이콘까지 그대로 쓰고 이야기 변수를 채운다', () => {
  const sleep = authorCopy({
    COMMON: { vars: { buddy: '두두', hero: '단이' } },
    AUTHOR: {
      themeCta: '섬 고르러 가기',
      themeText: '{buddy:과/와} {hero}의 다음 모험, 어떤 섬이 좋을지 골라 봐!',
      themeCards: [
        { title: '과자 섬', note: '달콤한 과자로\n만들어진 섬', icon: 'cookie' },
        { title: '공룡 섬', note: '{hero}가 만난\n아기 공룡들', icon: 'dino' },
        { title: '별빛 섬', note: '밤마다 별이\n내려오는 섬', icon: 'star' },
        { title: '구름 섬', note: '', icon: 'cloud' },
      ],
    },
  });
  assert.deepEqual(sleep.themes, ['과자 섬', '공룡 섬', '별빛 섬', '구름 섬']);
  assert.equal(sleep.themeNotes[1], '단이가 만난\n아기 공룡들');
  assert.equal(sleep.themeText, '두두와 단이의 다음 모험, 어떤 섬이 좋을지 골라 봐!');
  assert.equal(sleep.themeCta, '섬 고르러 가기');
  // 모르는 아이콘은 순서대로 기본 아이콘(4번째 자리는 island)을 쓴다.
  assert.equal(sleep.themeCards[3].icon, 'island');
});

test('themeCards 모양이 틀리면 고칠 수 있는 만큼만 쓰고 아니면 기본 카드로 돌아간다', () => {
  assert.equal(parseThemeCards(undefined), AUTHOR_THEME_CARDS);
  assert.equal(parseThemeCards('과자 섬'), AUTHOR_THEME_CARDS);
  assert.equal(parseThemeCards([{ title: ' ' }, null, 3]), AUTHOR_THEME_CARDS);
  // 제목이 겹치면 앞 카드만, 7장 이상이면 6장까지만 쓴다.
  const many = parseThemeCards(Array.from({ length: 8 }, (_, index) => ({ title: `섬 ${index % 7}`, icon: 'star' })));
  assert.deepEqual(many.map((card) => card.title), ['섬 0', '섬 1', '섬 2', '섬 3', '섬 4', '섬 5']);
  assert.equal(parseThemeCards([{ title: '하나', note: 5 }])[0].note, '');
});

test('장면 1 첫 질문은 책 문구에 있을 때만 쓰고 이야기 변수를 채운다', () => {
  assert.equal(authorCopy(null).sceneOneQuestion, '');
  const sleep = authorCopy({ COMMON: { vars: { hero: '단이' } }, AUTHOR: { sceneOneQuestion: '{hero}의 배에 달 깃발을 네가 새로 만든다면\n무엇으로 만들고 싶어?' } });
  assert.equal(sleep.sceneOneQuestion, '단이의 배에 달 깃발을 네가 새로 만든다면\n무엇으로 만들고 싶어?');
});

test('장면을 정해 둔 책(HG)은 장면 1 회차와 장면 2 질문을 문구로 받고, 없는 책은 비어 있다', () => {
  const plain = authorCopy(null);
  assert.equal(plain.sceneOneId, '');
  assert.equal(plain.sceneTwoQuestion, '');
  const hg = authorCopy({ AUTHOR: {
    sceneOneId: 'HG-F02', sceneOneTopic: '2장 바꾸기 · 빵 대신 다른 것으로 길 표시하기',
    sceneTwoTitle: '마녀의 뒷이야기', sceneTwoQuestion: '과자집에 남았던 마녀는\n그 뒤 어떻게 되었을까?',
  } });
  assert.equal(hg.sceneOneId, 'HG-F02');
  assert.equal(hg.sceneOneTopic, '2장 바꾸기 · 빵 대신 다른 것으로 길 표시하기');
  assert.equal(hg.sceneTwoTitle, '마녀의 뒷이야기');
  assert.equal(hg.sceneTwoQuestion, '과자집에 남았던 마녀는\n그 뒤 어떻게 되었을까?');
});
