import type { ReactNode } from 'react';
import { Image, Pressable, View } from 'react-native';

import { kidBuddyJumpStyle } from '@/shared/ui';

import { SAMPLE_ANSWERS, type TalkScreen } from '../model/flow';
import { AboveDim, Dim, familiarName, OrderSlip, type SceneApi } from './scene-kit';
import {
  A,
  Abs,
  adv,
  Background,
  Bubble,
  CenterRow,
  CharacterCard,
  HelpBuddy,
  Img,
  PhotoCard,
  PrimaryCta,
  SecondaryButton,
  SubtitleBar,
  T,
  Tag,
  Title,
  usePx,
} from './stage';

/** 수요일 비밀 우체국(시안 WED-00 ~ 12). */
export function TalkScene({ screen, api }: { screen: TalkScreen; api: SceneApi }) {
  switch (screen) {
    case 'wed-00':
      return <Wed00 api={api} />;
    case 'wed-01':
      return <Wed01 api={api} />;
    case 'wed-02':
      return <Wed02 api={api} />;
    case 'wed-03':
      return <Wed03 api={api} />;
    case 'wed-04':
      return <Wed04 api={api} />;
    case 'wed-07':
      return <Wed07 api={api} />;
    case 'wed-08':
      return <Wed08 api={api} />;
    case 'wed-09':
      return <Wed09 api={api} />;
    case 'wed-10':
      return <Wed10 api={api} />;
    case 'wed-11':
      return <Wed11 api={api} />;
    case 'wed-12':
      return <Wed12 api={api} />;
  }
}

const DONGGLE_CARD = { x: -358.7, y: 0, w: 1023.4, h: 575.68 };

/** WED-00 골목 끝 비밀 우체국 간판. */
function Wed00({ api }: { api: SceneApi }) {
  return (
    <>
      <Background src={adv('wed-bg-alley.png')} blur={4.5} />
      <Img src={adv('wed-sign-chain.webp')} x={440} y={0} w={1040} h={720} fit="contain" label="비밀 우체국" />
      <CenterRow y={940}>
        <PrimaryCta label="시작하기" onPress={() => api.go()} />
      </CenterRow>
    </>
  );
}

/** WED-01 동글이가 보낸 편지 봉투. */
function Wed01({ api }: { api: SceneApi }) {
  const px = usePx();
  const stripes = (top: number) =>
    Array.from({ length: 14 }, (_, index) => (
      <Img key={`${top}-${index}`} src={adv(index === 13 ? 'stripe-c.svg' : index % 2 === 0 ? 'stripe-a.svg' : 'stripe-b.svg')} x={-11.27 + 69.88 * index} y={top} w={65.37} h={29.3} />
    ));
  return (
    <>
      <Background src={adv('wed-bg-letter.png')} blur={7.5} />
      <Abs
        x={492.65}
        y={211.44}
        w={901.7}
        h={563.6}
        style={[{ backgroundColor: A.yellow50, borderRadius: px(40.6), overflow: 'hidden' }, { boxShadow: `0px ${px(11)}px ${px(27)}px rgba(38, 33, 46, 0.16)` } as never]}
      >
        {stripes(0)}
        {stripes(534.26)}
        <Abs x={72} y={94.7}>
          <T size={29.3} weight="b" color={A.neutral700}>
            보낸 친구
          </T>
        </Abs>
        <Abs x={72} y={135}>
          <View dataSet={{ hand: 'true' }}>
            <T size={56.4} weight="b">
              눈사람 동글이
            </T>
          </View>
        </Abs>
        <Abs x={72} y={266}>
          <T size={29.3} weight="b" color={A.neutral700}>
            받는 사람
          </T>
        </Abs>
        <Abs x={72} y={306.6}>
          <View dataSet={{ hand: 'true' }}>
            <T size={78.9} weight="b">{`${api.childName} 대원에게`}</T>
          </View>
        </Abs>
        {/* 우표 */}
        <Abs x={647} y={81} w={180} h={214} style={{ backgroundColor: A.white, borderWidth: Math.max(1.5, px(4.5)), borderStyle: 'dashed', borderColor: '#97d2fd' }}>
          <View style={{ position: 'absolute', left: px(13.5 - 4.5), top: px(13.5 - 4.5), width: px(144), height: px(178), borderRadius: px(9), backgroundColor: A.sky200, overflow: 'hidden' }}>
            <Image source={{ uri: adv('donggle-face.png') }} style={{ position: 'absolute', left: px(-37.7), top: 0, width: px(189), height: px(189) }} />
          </View>
        </Abs>
      </Abs>
      <CenterRow y={902}>
        <PrimaryCta label="편지 열어 보기" onPress={() => api.go()} />
      </CenterRow>
    </>
  );
}

type LetterLine = { text: string; color?: string; blank?: boolean };

/** WED-02 · 03 편지지와 사진 카드. */
function Letter({ lines, photo, photoX, caption, children }: { lines: LetterLine[]; photo: string; photoX: number; caption: string; children: ReactNode }) {
  const px = usePx();
  return (
    <>
      <Background src={adv('wed-bg-letter.png')} blur={7.5} />
      <Abs x={560} y={196} w={1160} h={660} style={[{ backgroundColor: A.ivory, borderRadius: px(36) }, { boxShadow: `0px ${px(10)}px ${px(12)}px rgba(38, 33, 46, 0.16)` } as never]}>
        {Array.from({ length: 7 }, (_, index) => (
          <View key={index} style={{ position: 'absolute', left: px(70), top: px(118 + 76 * index), width: px(1020), height: Math.max(1, px(2)), backgroundColor: A.sky200 }} />
        ))}
        {lines.map((line, index) =>
          line.blank ? null : (
            <Abs key={index} x={78} y={56 + 76 * index}>
              <View dataSet={{ hand: 'true' }}>
                <T size={45} weight="b" color={line.color ?? A.neutral900}>
                  {line.text}
                </T>
              </View>
            </Abs>
          ),
        )}
      </Abs>
      <Abs x={620} y={166}>
        <Tag label="동글이" bg={A.sky700} size={26} />
      </Abs>
      <Abs x={120 + 21} y={261.8 + 18} w={438} h={508} style={{ transform: [{ rotate: '-5deg' }] }}>
        <PhotoCard src={adv(photo)} w={390} h={400} inner={{ x: photoX, y: 0, w: 711.1, h: 400 }} caption={caption} />
      </Abs>
      <CenterRow y={902}>{children}</CenterRow>
    </>
  );
}

function Wed02({ api }: { api: SceneApi }) {
  return (
    <Letter
      photo="photo-winter-delivered.png"
      photoX={-103.67}
      caption="어제 배달한 겨울"
      lines={[
        { text: `모험대원 ${familiarName(api.childName)}, 안녕! 나 동글이야.` },
        { text: '나 요즘 엄청 바빠.' },
        { text: '어제는 생일파티에 겨울을 배달했고,', color: A.purple500 },
        { text: '오늘은 유치원에 눈을 한가득 배달했어.' },
        { text: '그런데 오늘 어떤 꼬마가 이렇게 물어봤어.' },
        { text: '“눈사람 아저씨는 여름에' },
        { text: '뭐 하고 노는 게 제일 좋아요?”' },
      ]}
    >
      <PrimaryCta label="다음 장 보기" onPress={() => api.go()} />
    </Letter>
  );
}

function Wed03({ api }: { api: SceneApi }) {
  return (
    <Letter
      photo="photo-delivering.png"
      photoX={-288.56}
      caption="오늘도 배달 중!"
      lines={[
        { text: '음……. 가만 생각해 보니까,' },
        { text: '나는 여름 내내 일만 하고 있었더라고!' },
        { text: '그래서 네가 좀 알려줬으면 좋겠어.' },
        { text: '너는 여름에 뭐 하고 노는 게', color: A.purple500 },
        { text: '제일 재미있어?' },
        { text: '', blank: true },
        { text: '너의 친구, 동글이가.' },
      ]}
    >
      <SecondaryButton label="다시 듣기" icon={adv('icon-replay.svg')} onPress={() => api.go('back')} />
      <PrimaryCta label="동글이랑 이야기하기" onPress={() => api.go()} />
    </Letter>
  );
}

/** WED-04 동글이가 묻는다. 말하기 · 글로 쓰기 · 도와줘. */
function Wed04({ api }: { api: SceneApi }) {
  return (
    <>
      <Background src={adv('wed-bg-room.png')} blur={4} />
      <CharacterCard src={adv('donggle-wave.png')} inner={DONGGLE_CARD} tag="동글이" />
      <Abs x={630} y={210} w={1160}>
        <Bubble speaker="donggle" face={false} text={api.answers.summer ? `“${api.answers.summer}”\n우와, 정말 재미있겠다!` : '너는 여름에 뭐 하고 노는 게\n제일 재미있어? 나 정말 궁금해!'} />
      </Abs>
      <WedMic x={888} y={740} listening={api.listening} onPress={() => api.mic('next')} />
      <CenterRow y={918}>
        <SecondaryButton label="글로 쓰기" tone="plain" icon={adv('icon-pencil.svg')} onPress={() => api.write('summer', '너는 여름에 뭐 하고 노는 게 제일 재미있어?')} />
      </CenterRow>
      <HelpBuddy onPress={() => api.go('help')} />
    </>
  );
}

/** WED-04 마이크(144). 시안에는 "눌러서 말해줘!" 글자가 없다. 듣는 중일 때만 안내를 띄운다. */
function WedMic({ x, y, listening, onPress }: { x: number; y: number; listening: boolean; onPress: () => void }) {
  const px = usePx();
  return (
    <Abs x={x} y={y} w={144} style={{ alignItems: 'center', gap: px(18) }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={listening ? '듣는 중이에요. 다시 누르면 멈춰요' : '눌러서 말하기'}
        onPress={onPress}
        style={({ pressed }) => [{ width: px(144), height: px(144) }, listening && kidBuddyJumpStyle, pressed && { opacity: 0.85 }]}
      >
        <Image source={{ uri: adv('mic.svg') }} style={{ width: px(144), height: px(144) }} />
      </Pressable>
      {listening ? (
        <View style={{ width: px(400), alignItems: 'center' }}>
          <T size={26} weight="b" color={A.neutral800} align="center">
            응응, 듣고 있어…
          </T>
        </View>
      ) : null}
    </Abs>
  );
}

type Inner = { x: number; y: number; w: number; h: number };

/** 사진첩 사진 카드. 시안 WED-07 · 10의 작은 사진은 테이프가 없어 공용 PhotoCard 대신 쓴다. */
function AlbumPhoto({ src, big, inner, caption, tape = false }: { src: string; big: boolean; inner: Inner; caption: string; tape?: boolean }) {
  const px = usePx();
  const card = big ? { w: 788, h: 500, pw: 740, ph: 392, cap: 434 } : { w: 368, h: 244, pw: 320, ph: 136, cap: 178 };
  return (
    <View style={[{ width: px(card.w), height: px(card.h), backgroundColor: A.white, borderRadius: px(24) }, { boxShadow: `0px ${px(10)}px ${px(12)}px rgba(38, 33, 46, 0.16)` } as never]}>
      <View style={{ position: 'absolute', left: px(24), top: px(24), width: px(card.pw), height: px(card.ph), borderRadius: px(12), overflow: 'hidden', backgroundColor: A.neutral100 }}>
        <Image source={{ uri: src }} resizeMode="stretch" style={{ position: 'absolute', left: px(inner.x), top: px(inner.y), width: px(inner.w), height: px(inner.h) }} />
      </View>
      <View style={{ position: 'absolute', left: px(24), top: px(card.cap), width: px(card.pw), alignItems: 'center' }}>
        <T size={30} align="center">
          {caption}
        </T>
      </View>
      {tape ? <View style={{ position: 'absolute', left: px((card.w - 180) / 2), top: px(-22), width: px(180), height: px(44), backgroundColor: A.yellow300 }} /> : null}
    </View>
  );
}

const SMALL_PHOTOS = [
  { x: 1010, y: 208, src: 'photo-icecream.png', inner: { x: 0, y: -5.29, w: 320, h: 174.5 }, caption: '아이스크림 가게' },
  { x: 1406, y: 208, src: 'photo-bingsu.png', inner: { x: -32, y: -40.9, w: 352, h: 198 }, caption: '빙수 가게' },
  { x: 1010, y: 464, src: 'photo-skate.png', inner: { x: -80, y: -56.2, w: 400, h: 225.8 }, caption: '스케이트장' },
  { x: 1406, y: 464, src: 'photo-vacation.png', inner: { x: 0, y: -1.8, w: 320, h: 174.5 }, caption: '여름휴가' },
];

/** 동글이 사진첩. 사진을 누르면 동글이에게 물어본다. WED-10에서는 큰 사진이 아래쪽을 보이고 테이프가 붙는다. */
function PhotoAlbum({ onPick, zoomed = false }: { onPick: () => void; zoomed?: boolean }) {
  return (
    <>
      <Background src={adv('wed-bg-room.png')} blur={4} />
      <Abs x={150} y={208}>
        <Pressable accessibilityRole="button" accessibilityLabel="여름이 생일날 사진" onPress={onPick}>
          <AlbumPhoto src={adv('photo-birthday.png')} big inner={{ x: 0, y: zoomed ? -451.71 : -348.98, w: 740, h: 925.3 }} caption="여름이 생일날" tape={zoomed} />
        </Pressable>
      </Abs>
      {SMALL_PHOTOS.map((photo) => (
        <Abs key={photo.src} x={photo.x} y={photo.y}>
          <Pressable accessibilityRole="button" accessibilityLabel={`${photo.caption} 사진`} onPress={onPick}>
            <AlbumPhoto src={adv(photo.src)} big={false} inner={photo.inner} caption={photo.caption} />
          </Pressable>
        </Abs>
      ))}
    </>
  );
}

/** 아이가 물어본 말(WED-08). 보라 테두리 3, 둥글기 36, Bold 28, 오른쪽 꼬리. */
function AskBubble({ text }: { text: string }) {
  const px = usePx();
  return (
    <View>
      <View style={{ backgroundColor: A.purple100, borderWidth: Math.max(1.5, px(3)), borderColor: A.purple500, borderRadius: px(36), paddingHorizontal: px(33), paddingVertical: px(30) }}>
        <T size={28} weight="b">
          {text}
        </T>
      </View>
      <Image source={{ uri: adv('tail-right-purple.svg') }} style={{ position: 'absolute', left: px(774.5), top: px(20.5), width: px(43), height: px(71) }} />
    </View>
  );
}

/** WED-07 동글이 사진첩. */
function Wed07({ api }: { api: SceneApi }) {
  return (
    <>
      <PhotoAlbum onPick={() => api.go('talk')} />
      <SubtitleBar text="“이건 여름이 생일날 찍은 사진이야!”" y={798} />
      <HelpBuddy onPress={() => api.go('help')} />
    </>
  );
}

/** WED-08 아이가 물어보고 동글이가 대답한다. */
function Wed08({ api }: { api: SceneApi }) {
  return (
    <>
      <Background src={adv('wed-bg-room.png')} blur={4} />
      <CharacterCard src={adv('photo-birthday.png')} inner={{ x: 0, y: -86.2, w: 480, h: 600.2 }} tag="여름이 생일날" />
      <Abs x={1010} y={210} w={780}>
        <AskBubble text={api.answers.question || SAMPLE_ANSWERS.question} />
      </Abs>
      <Abs x={630} y={342} w={1160}>
        <Bubble speaker="donggle" face={false} text={'밖은 너무 더워서 내가 녹을 수 있거든.\n그래도 나도 한번은 나가 보려고 했어!'} />
      </Abs>
      <CenterRow y={918}>
        <SecondaryButton label="더 물어볼래" tone="purple" icon={adv('icon-mic-purple.svg')} onPress={() => api.go('more')} />
        <SecondaryButton label="그때 사진 보기" tone="orange" icon={adv('icon-photo-orange.svg')} onPress={() => api.go('photos')} />
      </CenterRow>
      <HelpBuddy onPress={() => api.go('help')} />
    </>
  );
}

/** WED-09 동글이가 밖에 나가 본 날 사진 두 장. */
function Wed09({ api }: { api: SceneApi }) {
  return (
    <>
      <Background src={adv('wed-bg-room.png')} blur={4} />
      <Abs x={198.3} y={214.8} w={748}>
        <PhotoCard src={adv('photo-vacation.png')} w={700} h={380} inner={{ x: 0, y: 0, w: 700, h: 381.73 }} caption="① 여름휴가 준비 완료!" rotate={-2} />
      </Abs>
      <Abs x={981.3} y={216.9} w={748}>
        <PhotoCard src={adv('wed-photo-melt.webp')} w={700} h={380} inner={{ x: 0, y: -0.87, w: 700, h: 381.73 }} caption="② 주르르륵!" rotate={2} />
      </Abs>
      <SubtitleBar text="“문을 열자마자 내 코가 먼저 휴가를 떠날 뻔했다니까!”" y={765} />
      <CenterRow y={950}>
        <SecondaryButton label="더 물어볼래" tone="purple" icon={adv('icon-mic-purple.svg')} onPress={() => api.go('more')} />
        <SecondaryButton label="다음으로" tone="orange" icon={adv('icon-play-orange.svg')} onPress={() => api.go()} />
      </CenterRow>
      <HelpBuddy onPress={() => api.go('help')} />
    </>
  );
}

/** WED-10 큐돌이가 도와준다(사진첩 위 덮개). */
function Wed10({ api }: { api: SceneApi }) {
  const px = usePx();
  return (
    <>
      <PhotoAlbum onPick={() => undefined} zoomed />
      <SubtitleBar text="“이건 여름이 생일날 찍은 사진이야!”" y={767} />
      <HelpBuddy onPress={() => undefined} />
      <Dim overTopBar />
      <AboveDim>
        <Abs
          x={370}
          y={270}
          w={1180}
          style={[
            { flexDirection: 'row', alignItems: 'center', gap: px(32), paddingHorizontal: px(56), paddingVertical: px(50) },
            { backgroundColor: A.white, borderRadius: px(48), borderWidth: Math.max(2, px(6)), borderColor: A.purple500 },
            { boxShadow: `0px ${px(10)}px 0px rgba(0,0,0,0.25)` } as never,
          ]}
        >
          <Image source={{ uri: adv('qdori-face.png') }} accessibilityLabel="큐돌이" style={{ width: px(240), height: px(240) }} resizeMode="cover" />
          <View style={{ flex: 1, alignItems: 'center', gap: px(10) }}>
            <T size={26} weight="b" color={A.purple600}>
              큐돌이가 도와줄게!
            </T>
            <T size={44} align="center">
              {'이 사진을 보니까 동글이도\n친구들이랑 뛰어놀고\n싶었을지 궁금해졌어.'}
            </T>
          </View>
        </Abs>
        <CenterRow y={680}>
          <SecondaryButton label="나도 말할래" tone="purple" icon={adv('icon-mic-purple.svg')} onPress={() => api.go('talk')} />
          <SecondaryButton label="사진 더 보기" tone="orange" icon={adv('icon-photo-orange.svg')} onPress={() => api.go('photos')} />
        </CenterRow>
      </AboveDim>
    </>
  );
}

/** WED-11 동글이의 부탁. */
function Wed11({ api }: { api: SceneApi }) {
  return (
    <>
      <Background src={adv('wed-bg-room.png')} blur={4} />
      <CharacterCard src={adv('donggle-wave.png')} inner={DONGGLE_CARD} tag="동글이" />
      <Abs x={630} y={210} w={1160}>
        <Bubble speaker="donggle" face={false} text={'나는 여름이한테 겨울을 배달해 줬잖아.\n혹시 이번에는 네가 나한테\n여름을 배달해 줄 수 있어?'} />
      </Abs>
      <CenterRow y={902}>
        <SecondaryButton label="다시 듣기" icon={adv('icon-replay.svg')} onPress={() => undefined} />
        <PrimaryCta label="좋아, 해 볼게!" onPress={() => api.go()} />
      </CenterRow>
    </>
  );
}

/** WED-12 주문서 도착. */
function Wed12({ api }: { api: SceneApi }) {
  return (
    <>
      <PinkSunburst />
      <Title title="특별한 주문서가 도착했어!" />
      <OrderSlip x={250} y={216} childName={api.childName} />
      <Abs x={1010} y={270} w={780}>
        <Bubble speaker="qdori" text={'눈사람도 즐길 수 있는\n여름이라니! 금요일에 상상력\n연구소에서 만들어 보자.'} />
      </Abs>
      <Img src={adv('qdori-curious.png')} x={1210} y={590} w={340} h={340} fit="contain" label="큐돌이" />
      <CenterRow y={936}>
        <PrimaryCta label="주문서 받기" onPress={() => api.go()} />
      </CenterRow>
    </>
  );
}

/** WED-12 분홍 햇살 배경. 공용 SunburstBackground는 노란 햇살만 그려서 수요일 전용으로 둔다. */
function PinkSunburst() {
  const px = usePx();
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, backgroundColor: '#fff2f5', overflow: 'hidden' }}>
      <Image
        source={{ uri: adv('sunburst-pink.svg') }}
        style={{ position: 'absolute', left: px(960 - 2484), top: px(540 - 2484), width: px(4968.56), height: px(4968.56) }}
      />
    </View>
  );
}
