import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Image, Pressable, View } from 'react-native';

import { kidBuddyJumpStyle } from '@/shared/ui';
import type { AdventurePhoto } from '@/entities/winter-order';

import {
  canHearRequest,
  photoCaption,
  photoLine,
  PREVIEW_PHOTO,
  REQUEST_WISH,
  requestLead,
  withTapped,
  withTold,
  type TalkScreen,
} from '../model/flow';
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
  MicPrompt,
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
          <View dataSet={{ hand: 'pdh' }}>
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
          <View dataSet={{ hand: 'pdh' }}>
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
              <View dataSet={{ hand: 'pdh' }}>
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

/** WED-04 동글이가 묻는다. 말하기 · 글로 쓰기 · 도와줘. 아이 여름을 들으면 동글이가 진짜로 맞장구치고 사진첩으로 간다. */
function Wed04({ api }: { api: SceneApi }) {
  const take = async (text: string) => {
    const answer = await api.ask({ scene: 'SUMMER', text });
    if (!answer) return;
    if (answer.needsHelp) {
      api.go('help');
      return;
    }
    if (answer.understood && answer.note) api.setAnswer('summer', answer.note);
    // 아이가 "바다"라고 해도 사진은 그대로 둔다(기획서 4-3). 동글이가 말로만 여름휴가 사진을 가리킨다.
    if (answer.idea) api.patch({ idea: answer.idea });
  };
  const said = api.heard;
  const text = api.notice ?? api.reply?.text ?? '너는 여름에 뭐 하고 노는 게\n제일 재미있어? 나 정말 궁금해!';
  return (
    <>
      <Background src={adv('wed-bg-room.png')} blur={4} />
      <CharacterCard src={adv('donggle-wave.png')} inner={DONGGLE_CARD} tag="동글이" />
      {said ? (
        <Abs x={1010} y={190} w={780}>
          <AskBubble text={said} />
        </Abs>
      ) : null}
      <Abs x={630} y={said ? 342 : 210} w={1160}>
        <Bubble speaker="donggle" face={false} text={text} />
      </Abs>
      <WedMic x={888} y={740} listening={api.listening} busy={api.busy} onPress={() => api.mic(take)} />
      <CenterRow y={918}>
        <SecondaryButton label="글로 쓰기" tone="plain" icon={adv('icon-pencil.svg')} onPress={() => api.write('너는 여름에 뭐 하고 노는 게 제일 재미있어?', take)} />
        {api.answers.summer && !api.busy ? <PrimaryCta label="동글이 사진첩 보기" onPress={() => api.go()} /> : null}
      </CenterRow>
      <HelpBuddy onPress={() => api.go('help')} />
    </>
  );
}

/** WED-04 마이크(144). 시안에는 "눌러서 말해줘!" 글자가 없다. 듣는 중이나 생각하는 중일 때만 안내를 띄운다. */
function WedMic({ x, y, listening, busy, onPress }: { x: number; y: number; listening: boolean; busy: boolean; onPress: () => void }) {
  const px = usePx();
  return (
    <Abs x={x} y={y} w={144} style={{ alignItems: 'center', gap: px(18) }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={listening ? '듣는 중이에요. 다시 누르면 멈춰요' : busy ? '생각하는 중이에요' : '눌러서 말하기'}
        accessibilityState={{ disabled: busy }}
        disabled={busy}
        onPress={onPress}
        style={({ pressed }) => [{ width: px(144), height: px(144) }, listening && kidBuddyJumpStyle, busy && { opacity: 0.5 }, pressed && { opacity: 0.85 }]}
      >
        <Image source={{ uri: adv('mic.svg') }} style={{ width: px(144), height: px(144) }} />
      </Pressable>
      {listening || busy ? (
        <View style={{ width: px(400), alignItems: 'center' }}>
          <T size={26} weight="b" color={A.neutral800} align="center">
            {listening ? '응응, 듣고 있어…' : '음, 생각하고 있어…'}
          </T>
        </View>
      ) : null}
    </Abs>
  );
}

type Inner = { x: number; y: number; w: number; h: number };

/** 사진첩 사진 카드. 시안 WED-07 · 10의 작은 사진은 테이프가 없어 공용 PhotoCard 대신 쓴다. */
function AlbumPhoto({ src, big, inner, caption, tape = false, marked = false }: { src: string; big: boolean; inner: Inner; caption: string; tape?: boolean; marked?: boolean }) {
  const px = usePx();
  const card = big ? { w: 788, h: 500, pw: 740, ph: 392, cap: 434 } : { w: 368, h: 244, pw: 320, ph: 136, cap: 178 };
  return (
    <View
      style={[
        { width: px(card.w), height: px(card.h), backgroundColor: A.white, borderRadius: px(24) },
        marked && { borderWidth: Math.max(2, px(5)), borderColor: A.purple500 },
        { boxShadow: `0px ${px(10)}px ${px(12)}px rgba(38, 33, 46, 0.16)` } as never,
      ]}
    >
      <View style={{ position: 'absolute', left: px(24), top: px(24), width: px(card.pw), height: px(card.ph), borderRadius: px(12), overflow: 'hidden', backgroundColor: A.neutral100 }}>
        <Image source={{ uri: src }} resizeMode="stretch" style={{ position: 'absolute', left: px(inner.x), top: px(inner.y), width: px(inner.w), height: px(inner.h) }} />
      </View>
      <View style={{ position: 'absolute', left: px(24), top: px(card.cap), width: px(card.pw), alignItems: 'center' }}>
        <T size={30} align="center">
          {caption}
        </T>
      </View>
      {tape ? <View style={{ position: 'absolute', left: px((card.w - 180) / 2), top: px(-22), width: px(180), height: px(44), backgroundColor: A.yellow300 }} /> : null}
      {marked ? (
        // 아이가 직접 누른 사진에만 붙는 표시. 미리 보기 사진에는 없다.
        <View
          accessibilityLabel="본 사진"
          style={{ position: 'absolute', right: px(-14), top: px(-14), width: px(56), height: px(56), borderRadius: px(28), backgroundColor: A.white, borderWidth: Math.max(2, px(4)), borderColor: A.purple500, alignItems: 'center', justifyContent: 'center' }}
        >
          <Image source={{ uri: adv('check-purple.svg') }} style={{ width: px(32), height: px(32) }} />
        </View>
      ) : null}
    </View>
  );
}

const SMALL_PHOTOS: { key: AdventurePhoto; x: number; y: number; src: string; inner: Inner; caption: string }[] = [
  { key: 'icecream', x: 1010, y: 208, src: 'photo-icecream.png', inner: { x: 0, y: -5.29, w: 320, h: 174.5 }, caption: '아이스크림 가게' },
  { key: 'bingsu', x: 1406, y: 208, src: 'photo-bingsu.png', inner: { x: -32, y: -40.9, w: 352, h: 198 }, caption: '빙수 가게' },
  { key: 'skate', x: 1010, y: 464, src: 'photo-skate.png', inner: { x: -80, y: -56.2, w: 400, h: 225.8 }, caption: '스케이트장' },
  { key: 'vacation', x: 1406, y: 464, src: 'photo-vacation.png', inner: { x: 0, y: -1.8, w: 320, h: 174.5 }, caption: '여름휴가' },
];

/** 사진첩 왼쪽 큰 사진 자리(740×392)에 채우는 크기. 사진 비율을 지켜 가로를 맞추고 위아래를 조금 자른다. */
const BIG_PHOTO: Record<Exclude<AdventurePhoto, 'birthday'>, Inner> = {
  icecream: { x: 0, y: -5.7, w: 740, h: 403.5 },
  bingsu: { x: 0, y: -12, w: 740, h: 416.2 },
  skate: { x: 0, y: -12.4, w: 740, h: 416.8 },
  vacation: { x: 0, y: -5.7, w: 740, h: 403.5 },
};

/** 예전 기록의 birthday는 사진첩에서 빠졌다. 그런 값이 오면 미리 보기 사진으로 본다. */
const albumKey = (photo: AdventurePhoto | undefined): Exclude<AdventurePhoto, 'birthday'> =>
  !photo || photo === 'birthday' ? (PREVIEW_PHOTO as Exclude<AdventurePhoto, 'birthday'>) : photo;

/** 사진 한 장을 이야기 상대 카드(480×514)에 채우는 자리. 사진 비율에 맞춰 가운데를 자른다. */
const PHOTO_CARD: Record<Exclude<AdventurePhoto, 'birthday'>, { src: string; inner: Inner }> = {
  icecream: { src: 'photo-icecream.png', inner: { x: -231.3, y: 0, w: 942.6, h: 514 } },
  bingsu: { src: 'photo-bingsu.png', inner: { x: -216.9, y: 0, w: 913.8, h: 514 } },
  skate: { src: 'photo-skate.png', inner: { x: -215.2, y: 0, w: 910.5, h: 514 } },
  vacation: { src: 'photo-vacation.png', inner: { x: -231.3, y: 0, w: 942.6, h: 514 } },
};

/**
 * 동글이 사진첩(기획서 4-3). 오른쪽에 사진 네 장, 왼쪽 큰 자리에는 지금 보는 사진이 크게 보인다.
 * 처음에는 아이스크림 가게 사진이 미리 보기로 놓인다. 미리 보기는 선택이 아니라서 표시가 없고, 아이가 직접 누른 사진에만 표시가 붙는다.
 * WED-10에서는 큰 사진에 테이프가 붙는다.
 */
function PhotoAlbum({ big, tapped, onPick, zoomed = false }: { big: AdventurePhoto | undefined; tapped: readonly AdventurePhoto[]; onPick: (photo: AdventurePhoto) => void; zoomed?: boolean }) {
  const key = albumKey(big);
  return (
    <>
      <Background src={adv('wed-bg-room.png')} blur={4} />
      <Abs x={150} y={208}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${photoCaption(key)} 사진`} onPress={() => onPick(key)}>
          <AlbumPhoto src={adv(PHOTO_CARD[key].src)} big inner={BIG_PHOTO[key]} caption={photoCaption(key)} tape={zoomed} />
        </Pressable>
      </Abs>
      {SMALL_PHOTOS.map((photo) => (
        <Abs key={photo.src} x={photo.x} y={photo.y}>
          <Pressable accessibilityRole="button" accessibilityLabel={`${photo.caption} 사진`} onPress={() => onPick(photo.key)}>
            <AlbumPhoto src={adv(photo.src)} big={false} inner={photo.inner} caption={photo.caption} marked={tapped.includes(photo.key)} />
          </Pressable>
        </Abs>
      ))}
    </>
  );
}

/** 사진을 누르면 누른 기록을 남긴다. 여름휴가는 두 컷(WED-09)으로, 다른 사진은 동글이 이야기(WED-08)로 간다. */
function pickPhoto(api: SceneApi, photo: AdventurePhoto) {
  api.patch(withTapped(api.answers, photo));
  api.go(photo === 'vacation' ? 'photos' : 'talk');
}

const ALBUM_OPEN = '내 여름은 이랬어. 어떤 사진이 제일 궁금해?\n하나 눌러 볼래?';
const ALBUM_AGAIN = '또 궁금한 사진 있어? 하나 더 눌러 봐!';
const ALBUM_OFFER = '그런데 나, 부탁이 하나 있는데 들어 줄래?';
/** 아이가 아무것도 누르지 않으면 이만큼 기다렸다가 동글이가 아이스크림 가게 이야기를 짧게 들려준다. */
const SILENT_WAIT_MS = 15000;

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

/**
 * WED-07 동글이 사진첩.
 * 이야기를 하나라도 함께 보면 '동글이의 부탁 듣기'가 열린다. 다시 사진첩에 오면 동글이가 한 번만 부탁을 꺼낸다.
 * 아이가 말없이 기다리면 동글이가 아이스크림 가게 이야기를 짧게 들려준다. 이건 누른 사진이 아니라 같이 본 이야기로만 남는다.
 */
function Wed07({ api }: { api: SceneApi }) {
  const answers = api.answers;
  const tapped = answers.tapped ?? [];
  const ready = canHearRequest(answers);
  const [silentTold, setSilentTold] = useState(false);
  const offering = ready && !answers.offered && !silentTold;
  useEffect(() => {
    if (tapped.length || (answers.told?.length ?? 0) > 0) return;
    const timer = setTimeout(() => {
      api.patch({ ...withTold(answers, PREVIEW_PHOTO), photo: answers.photo ?? PREVIEW_PHOTO });
      setSilentTold(true);
    }, SILENT_WAIT_MS);
    return () => clearTimeout(timer);
    // 처음 열었을 때만 기다린다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const subtitle = silentTold
    ? `“${photoLine(PREVIEW_PHOTO).replace(/\n/g, ' ')}”`
    : offering
      ? `“${ALBUM_OFFER}”`
      : `“${(ready ? ALBUM_AGAIN : ALBUM_OPEN).replace(/\n/g, ' ')}”`;
  return (
    <>
      <PhotoAlbum big={answers.photo} tapped={tapped} onPick={(photo) => pickPhoto(api, photo)} />
      <SubtitleBar text={subtitle} y={770} />
      <CenterRow y={950}>
        {offering ? (
          <>
            <SecondaryButton label="응! 부탁이 뭔데?" tone="purple" icon={adv('check-purple.svg')} onPress={() => api.go()} />
            <SecondaryButton label="사진 더 볼래!" tone="orange" icon={adv('icon-photo-orange.svg')} onPress={() => api.patch({ offered: true })} />
          </>
        ) : ready ? (
          <SecondaryButton label="동글이의 부탁 듣기" tone="purple" icon={adv('icon-mic-purple.svg')} onPress={() => api.go()} />
        ) : null}
      </CenterRow>
      <HelpBuddy onPress={() => api.go('help')} />
    </>
  );
}

/** WED-08 아이가 고른 사진을 보며 묻고, 동글이가 이야기와 사진에 있는 대로 대답한다. */
function Wed08({ api }: { api: SceneApi }) {
  const photo = albumKey(api.answers.photo);
  const card = PHOTO_CARD[photo];
  // 처음 보는 사진이면 그 사진 이야기를, 이미 들은 사진이면 이어서 말한다. 들어온 순간의 기록으로 한 번만 정한다.
  const [opening] = useState(() => photoLine(photo, api.answers.told ?? []));
  useEffect(() => {
    api.patch(withTold(api.answers, photo));
    // 들어올 때 한 번만 남긴다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const take = async (text: string) => {
    const answer = await api.ask({ scene: 'ALBUM', text, photo });
    if (!answer?.understood) return;
    // 리포트에 남길 질문은 처음 물어본 말이다. 아이디어와 동글이가 꺼낸 다른 사진은 바로 반영한다.
    if (answer.note && !api.answers.question) api.setAnswer('question', answer.note);
    api.patch({ ...(answer.idea ? { idea: answer.idea } : {}), ...(answer.photo ? { photo: answer.photo } : {}) });
  };
  const said = api.heard;
  const text = api.notice ?? api.reply?.text ?? opening;
  const asked = !!api.reply;
  return (
    <>
      <Background src={adv('wed-bg-room.png')} blur={4} />
      <CharacterCard src={adv(card.src)} inner={card.inner} tag={photoCaption(photo)} />
      {said ? (
        <Abs x={1010} y={210} w={780}>
          <AskBubble text={said} />
        </Abs>
      ) : null}
      <Abs x={630} y={said ? 342 : 210} w={1160}>
        <Bubble speaker="donggle" face={false} text={text} />
      </Abs>
      {asked ? null : <MicPrompt x={888} y={620} listening={api.listening} busy={api.busy} onPress={() => api.mic(take)} />}
      <CenterRow y={918}>
        {asked ? (
          <SecondaryButton
            label={api.listening ? '다 말했어' : api.busy ? '생각하는 중…' : '더 물어볼래'}
            tone="purple"
            icon={adv('icon-mic-purple.svg')}
            onPress={() => api.mic(take)}
          />
        ) : (
          <SecondaryButton label="글로 쓰기" tone="plain" icon={adv('icon-pencil.svg')} onPress={() => api.write('동글이에게 무엇을 물어볼까?', take)} />
        )}
        <SecondaryButton label="사진 더 볼래!" tone="orange" icon={adv('icon-photo-orange.svg')} onPress={() => api.go('more')} />
        <SecondaryButton label="동글이의 부탁 듣기" tone="purple" icon={adv('check-purple.svg')} onPress={() => api.go()} />
      </CenterRow>
      <HelpBuddy onPress={() => api.go('help')} />
    </>
  );
}

/** 여름휴가 두 컷(기획서 4-4). 같은 자리에서 ① 다음에 ②가 이어진다. 두 컷은 선택 하나로 센다. */
const VACATION_CUTS = [
  { src: 'photo-vacation.png', inner: { x: 0, y: 0, w: 700, h: 381.73 }, caption: '① 여름휴가 준비 완료!', line: '“어때? 준비는 완벽하지? 그런데 이 오리발은 어디에 끼우는 건지 아직도 모르겠어.”' },
  { src: 'wed-photo-melt.webp', inner: { x: 0, y: -0.87, w: 700, h: 381.73 }, caption: '② 주르르륵!', line: '“문을 열자마자 또 이러는 거야! 내 코가 나보다 먼저 휴가를 떠날 뻔했다니까!”' },
] as const;
const VACATION_END = '“그래서 아직도 바다에서 첨벙첨벙 놀아본 적은 없어.”';
/** ② 컷 말이 끝나고 마무리 말로 넘어가기까지. */
const VACATION_END_MS = 4500;

/** WED-09 동글이 여름휴가. 사진첩에서 여름휴가를 누르면 바로 온다. */
function Wed09({ api }: { api: SceneApi }) {
  const seen = api.answers.vacationCuts ?? 0;
  const [cut, setCut] = useState<0 | 1>(0);
  const [ended, setEnded] = useState(false);
  useEffect(() => {
    api.patch({ ...withTold(api.answers, 'vacation'), photo: 'vacation', vacationCuts: Math.max(seen, 1) });
    // 들어올 때 한 번만 남긴다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (cut !== 1) return;
    const timer = setTimeout(() => setEnded(true), VACATION_END_MS);
    return () => clearTimeout(timer);
  }, [cut]);
  const shown = VACATION_CUTS[cut];
  return (
    <>
      <Background src={adv('wed-bg-room.png')} blur={4} />
      <Abs x={586} y={190} w={748}>
        <PhotoCard key={shown.src} src={adv(shown.src)} w={700} h={380} inner={shown.inner} caption={shown.caption} rotate={cut === 0 ? -2 : 2} />
      </Abs>
      <SubtitleBar text={ended ? VACATION_END : shown.line} y={765} />
      <CenterRow y={950}>
        {cut === 0 ? (
          <PrimaryCta
            label="다음 장면 보기"
            onPress={() => {
              setCut(1);
              api.patch({ vacationCuts: 2 });
            }}
          />
        ) : (
          <>
            <SecondaryButton label="더 물어볼래" tone="purple" icon={adv('icon-mic-purple.svg')} onPress={() => api.go('talk')} />
            <SecondaryButton label="사진 더 볼래!" tone="orange" icon={adv('icon-photo-orange.svg')} onPress={() => api.go('more')} />
            <SecondaryButton label="동글이의 부탁 듣기" tone="purple" icon={adv('check-purple.svg')} onPress={() => api.go()} />
          </>
        )}
      </CenterRow>
      <HelpBuddy onPress={() => api.go('help')} />
    </>
  );
}

/** WED-10 큐돌이가 도와준다(사진첩 위 덮개). */
function Wed10({ api }: { api: SceneApi }) {
  const px = usePx();
  const photo = api.answers.photo;
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    // 큐돌이가 건넨 놀이 생각(idea)은 아이 생각이 아직 없을 때만 남긴다. 금요일 제안과 리포트가 이 값을 쓴다.
    const hadIdea = !!api.answers.idea?.trim();
    void api.ask({ scene: 'HELP', photo: photo ?? null }).then((answer) => {
      if (answer?.idea && !hadIdea) api.patch({ idea: answer.idea });
    });
    // 들어올 때 한 번만 묻는다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const help = api.reply?.text ?? (api.busy ? '음… 같이 볼까?' : '이 사진을 보니까 동글이도\n친구들이랑 뛰어놀고\n싶었을지 궁금해졌어.');
  return (
    <>
      <PhotoAlbum big={photo} tapped={api.answers.tapped ?? []} onPick={(picked) => pickPhoto(api, picked)} zoomed />
      <SubtitleBar text={`“${ALBUM_OPEN.replace(/\n/g, ' ')}”`} y={767} />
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
            <T size={44} align="center" lines={4}>
              {help}
            </T>
          </View>
        </Abs>
        <CenterRow y={680}>
          <SecondaryButton label="나도 말할래" tone="purple" icon={adv('icon-mic-purple.svg')} onPress={() => api.go('talk')} />
          <SecondaryButton label="사진 더 보기" tone="orange" icon={adv('icon-photo-orange.svg')} onPress={() => api.go('more')} />
        </CenterRow>
      </AboveDim>
    </>
  );
}

const WED11_ASK = '나는 여름이한테 겨울을 배달해 줬잖아.\n혹시 이번에는 네가 나한테\n여름을 배달해 줄 수 있어?';

/**
 * WED-11 동글이의 부탁(기획서 4-5). 먼저 본 사진에 맞춘 말과 바람을 말하고, 이어서 부탁한다.
 * 다시 듣기는 동글이 목소리로 읽는다.
 */
function Wed11({ api }: { api: SceneApi }) {
  const [asking, setAsking] = useState(false);
  const lead = `${requestLead(api.answers)}\n${REQUEST_WISH}`;
  const text = asking ? WED11_ASK : lead;
  return (
    <>
      <Background src={adv('wed-bg-room.png')} blur={4} />
      <CharacterCard src={adv('donggle-wave.png')} inner={DONGGLE_CARD} tag="동글이" />
      <Abs x={630} y={210} w={1160}>
        <Bubble speaker="donggle" face={false} text={text} />
      </Abs>
      <CenterRow y={902}>
        <SecondaryButton label="다시 듣기" icon={adv('icon-replay.svg')} onPress={() => api.speak(text, 'friend')} />
        {asking ? <PrimaryCta label="좋아, 해 볼게!" onPress={() => api.go()} /> : <PrimaryCta label="응, 듣고 있어!" onPress={() => setAsking(true)} />}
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
        <PrimaryCta
          label="주문서 받기"
          onPress={() => {
            api.patch({ orderForm: true });
            api.go();
          }}
        />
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
