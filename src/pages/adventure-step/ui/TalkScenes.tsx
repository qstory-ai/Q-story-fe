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
  Img,
  PhotoCard,
  PrimaryCta,
  SecondaryButton,
  T,
  Tag,
  Title,
  usePx,
} from './stage';

/** 수요일 비밀 우체국. 화면 이름 wed-07은 시안 WED-05A · 05B, wed-08은 WED-06 ~ 09다. */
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

/** 아이가 한 말(WED-04). 보라 테두리 3, 둥글기 36, Bold 28, 오른쪽 꼬리. */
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

type Inner = { x: number; y: number; w: number; h: number };
type AlbumKey = Exclude<AdventurePhoto, 'birthday'>;

const ALBUM_KEYS: readonly AlbumKey[] = ['icecream', 'bingsu', 'skate', 'vacation'];

/** 예전 기록의 birthday는 사진첩에서 빠졌다. 그런 값이 오면 미리 보기 사진으로 본다. */
const albumKey = (photo: AdventurePhoto | undefined): AlbumKey => (!photo || photo === 'birthday' ? (PREVIEW_PHOTO as AlbumKey) : photo);

/** 큰 사진 칸(792×360)에 채우는 자리. 가로를 맞추고 위아래를 가운데에서 자른다. 여름휴가는 시안대로 위에 붙인다. */
const BIG_PHOTO: Record<AlbumKey, { src: string; inner: Inner }> = {
  icecream: { src: 'photo-icecream.png', inner: { x: 0, y: -36, w: 792, h: 431.9 } },
  bingsu: { src: 'photo-bingsu.png', inner: { x: 0, y: -42.8, w: 792, h: 445.5 } },
  skate: { src: 'photo-skate.png', inner: { x: 0, y: -43.5, w: 792, h: 447 } },
  vacation: { src: 'photo-vacation.png', inner: { x: 0, y: 0, w: 792, h: 431.9 } },
};

/** 여름휴가 두 번째 컷(기획서 4-4). 같은 자리에서 ① 다음에 이어진다. 두 컷은 선택 하나로 센다. */
const MELT_CUT = { src: 'wed-photo-melt.webp', inner: { x: 0, y: -0.98, w: 792, h: 431.9 }, caption: '주르르륵!', line: '문을 열자마자 또 이러는 거야!\n내 코가 나보다 먼저 휴가를 떠날 뻔했다니까!' };
const VACATION_CAPTION = '여름휴가 준비 완료!';
const VACATION_END = '그래서 아직도 바다에서 첨벙첨벙 놀아본 적은 없어.';

const ALBUM_OPEN = '내 여름은 이랬어. 어떤 사진이 제일 궁금해? 하나 눌러 볼래?';
const ALBUM_AGAIN = '또 궁금한 사진 있어? 위에서 하나 더 눌러 봐!';
/** 대화가 잠깐 멈췄을 때 동글이가 한 번만 꺼내는 부탁(시안 WED-08). */
const offerLine = (photo: AlbumKey) =>
  `네 얘길 들으니까 나도 ${photo === 'vacation' ? '물에서' : '신나게'} 놀고 싶어.\n그런데 말이야… 내 부탁 하나 들어 볼래?`;

/** 아이가 아무것도 누르지 않으면 이만큼 기다렸다가 동글이가 아이스크림 가게 이야기를 들려준다. */
const SILENT_WAIT_MS = 15000;
/** 고른 카드가 보라로 바뀐 걸(시안 WED-05B) 잠깐 보여 주고 넘어간다. */
const PICK_SHOW_MS = 300;
/** 아이가 답한 뒤 이만큼 조용하면 동글이가 부탁을 꺼낸다. */
const OFFER_IDLE_MS = 8000;

/** 동글이가 이야기를 다 읽을 만큼의 시간. 낭독이 끝나는 시점을 따로 받지 않아서 글자 수로 어림한다. */
const readMs = (text: string) => Math.max(3500, text.replace(/\s/g, '').length * 130);

/** 자막 바(시안 WED-05A ~ 09). 왼쪽에 동글이 얼굴 동그라미, 오른쪽에 대사 두 줄까지. */
function AlbumSubtitle({ text }: { text: string }) {
  const px = usePx();
  return (
    <>
      <Abs x={90} y={765} w={1480} h={144} pointerEvents="none" style={[{ backgroundColor: A.ivory, borderRadius: px(48), overflow: 'hidden', justifyContent: 'center', paddingLeft: px(240), paddingRight: px(40) }, { boxShadow: `0px ${px(10)}px 0px ${A.shadow}` } as never]}>
        <T size={38} weight="b" lh={1.38} lines={2}>
          {`“${text}”`}
        </T>
      </Abs>
      <Abs x={154} y={781} w={112} h={112} pointerEvents="none" style={{ borderRadius: px(56), backgroundColor: A.sky100, borderWidth: Math.max(1.5, px(3)), borderColor: A.sky300, overflow: 'hidden' }}>
        <Image source={{ uri: adv('donggle-face.png') }} accessibilityLabel="동글이" style={{ position: 'absolute', left: px(-23 - 3), top: px(1 - 3), width: px(124), height: px(124) }} />
      </Abs>
    </>
  );
}

/** 고르기 카드(시안 고르기/*). 큰 카드 620×200 · 48, 탭 260×72 · 28. 고른 것은 보라로 채운다. */
function ChoiceCard({ label, size, selected, onPress }: { label: string; size: 'big' | 'tab'; selected: boolean; onPress: () => void }) {
  const px = usePx();
  const big = size === 'big';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} 사진`}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        {
          width: px(big ? 620 : 260),
          height: px(big ? 200 : 72),
          borderRadius: px(24),
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: selected ? A.purple500 : A.white,
          borderWidth: Math.max(1.5, px(selected ? 4 : 3)),
          borderColor: selected ? A.purple500 : A.purple200,
        },
        pressed && { opacity: 0.85 },
      ]}
    >
      <T size={big ? 48 : 28} lh={1.2} color={selected ? A.white : A.neutral900}>
        {label}
      </T>
    </Pressable>
  );
}

const GRID: { key: AlbumKey; x: number; y: number }[] = [
  { key: 'icecream', x: 324, y: 212 },
  { key: 'bingsu', x: 976, y: 212 },
  { key: 'skate', x: 324, y: 444 },
  { key: 'vacation', x: 976, y: 444 },
];

/** 사진 고르기 네 칸(시안 WED-05A · 05B). */
function ChoiceGrid({ picked, onPick }: { picked: AlbumKey | null; onPick: (photo: AlbumKey) => void }) {
  return (
    <>
      {GRID.map((cell) => (
        <Abs key={cell.key} x={cell.x} y={cell.y}>
          <ChoiceCard label={photoCaption(cell.key)} size="big" selected={picked === cell.key} onPress={() => onPick(cell.key)} />
        </Abs>
      ))}
    </>
  );
}

/** 위쪽 탭 네 개(시안 WED-06 ~ 09). 지금 크게 보는 사진이 보라다. */
function PhotoTabs({ shown, onPick }: { shown: AlbumKey; onPick: (photo: AlbumKey) => void }) {
  return (
    <>
      {ALBUM_KEYS.map((key, index) => (
        <Abs key={key} x={416 + 276 * index} y={98}>
          <ChoiceCard label={photoCaption(key)} size="tab" selected={shown === key} onPress={() => onPick(key)} />
        </Abs>
      ))}
    </>
  );
}

/** 크게 보는 사진(시안 사진/크게 보는 사진 840×452). */
function BigPhoto({ src, inner, caption }: { src: string; inner: Inner; caption: string }) {
  const px = usePx();
  return (
    <Abs x={540} y={245.5} w={840} h={452} style={[{ backgroundColor: A.white, borderRadius: px(24) }, { boxShadow: `0px ${px(10)}px ${px(12)}px rgba(38, 33, 46, 0.16)` } as never]}>
      <View style={{ position: 'absolute', left: px(24), top: px(24), width: px(792), height: px(360), borderRadius: px(12), overflow: 'hidden', backgroundColor: A.neutral100 }}>
        <Image key={src} source={{ uri: adv(src) }} resizeMode="stretch" style={{ position: 'absolute', left: px(inner.x), top: px(inner.y), width: px(inner.w), height: px(inner.h) }} />
      </View>
      <View style={{ position: 'absolute', left: px(24), top: px(394), width: px(792), alignItems: 'center' }}>
        <T size={30} align="center">
          {caption}
        </T>
      </View>
    </Abs>
  );
}

/**
 * WED-07 사진 고르기(시안 WED-05A · 05B). 네 칸 중 하나를 누르면 보라로 바뀌고 크게 보는 화면으로 간다.
 * 아이가 말없이 기다리면 동글이가 아이스크림 가게 사진을 보여 준다. 이건 누른 사진이 아니라서 누른 기록에는 남지 않는다.
 */
function Wed07({ api }: { api: SceneApi }) {
  const [picked, setPicked] = useState<AlbumKey | null>(null);
  const pick = (photo: AlbumKey) => {
    if (picked) return;
    setPicked(photo);
    setTimeout(() => {
      api.patch(withTapped(api.answers, photo));
      api.go('talk');
    }, PICK_SHOW_MS);
  };
  useEffect(() => {
    const timer = setTimeout(() => {
      api.patch({ photo: PREVIEW_PHOTO });
      api.go('talk');
    }, SILENT_WAIT_MS);
    return () => clearTimeout(timer);
    // 처음 열었을 때만 기다린다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <>
      <Background src={adv('wed-bg-office.png')} blur={5} />
      <ChoiceGrid picked={picked} onPick={pick} />
      <AlbumSubtitle text={ALBUM_OPEN} />
      <HelpBuddy onPress={() => api.go('help')} />
    </>
  );
}

type Beat = 'story' | 'melt' | 'end' | 'again' | 'offer';

/**
 * WED-08 크게 보는 사진(시안 WED-06 ~ 09). 위쪽 탭으로 사진을 바꾸고, 동글이가 그 사진 이야기를 자막과 목소리로 들려준다.
 * - 처음 이야기가 끝나기 전에는 부탁 듣기가 잠겨 있다. 아이가 말하지 않아도 이야기가 끝나면 열린다.
 * - 여름휴가를 직접 누르면 ① 준비 완료 → ② 주르르륵 두 컷으로 이어지고, 부탁 버튼은 처음부터 켜 둔다.
 * - 아이가 답한 뒤 잠깐 조용하면 동글이가 한 번만 부탁을 꺼낸다.
 * - 사진 더 볼래는 사진 · 대화 · 부탁 버튼을 그대로 두고 탭을 다시 고르라고만 한다.
 */
function Wed08({ api }: { api: SceneApi }) {
  const answers = api.answers;
  const [shown, setShown] = useState<AlbumKey>(() => albumKey(answers.photo));
  // 여름휴가 이야기를 처음 듣는 중인지. 그때만 ② 컷과 마무리 말이 이어진다.
  const [firstVacation, setFirstVacation] = useState(() => albumKey(answers.photo) === 'vacation' && !(answers.told ?? []).includes('vacation'));
  // 이 화면에 들어오기 전에 이야기를 하나라도 들었으면(도와줘에서 돌아온 경우 등) 부탁은 이미 열려 있다. 여름휴가는 처음부터 켠다.
  const [unlocked, setUnlocked] = useState(() => canHearRequest(answers) || albumKey(answers.photo) === 'vacation');
  const [beat, setBeat] = useState<Beat>('story');
  const [opening, setOpening] = useState(() => photoLine(albumKey(answers.photo), answers.told ?? []));
  // 탭을 바꾸면 전 사진에서 받은 답은 자막에서 내린다.
  const [staleReply, setStaleReply] = useState<unknown>(null);

  /** 본 사진을 기록에 남긴다. 누른 사진이면 누른 기록에도 더한다. */
  const record = (photo: AlbumKey, tapped: boolean) => {
    const current = api.answers;
    api.patch({
      ...(tapped ? withTapped(current, photo) : { photo }),
      ...withTold(current, photo),
      ...(photo === 'vacation' ? { vacationCuts: Math.max(current.vacationCuts ?? 0, 1) } : {}),
    });
  };

  const show = (photo: AlbumKey) => {
    const told = api.answers.told ?? [];
    const line = photoLine(photo, told);
    record(photo, true);
    setFirstVacation(photo === 'vacation' && !told.includes('vacation'));
    setShown(photo);
    setOpening(line);
    setBeat('story');
    setStaleReply(api.reply);
    if (photo === 'vacation') setUnlocked(true);
    api.speak(line, 'friend');
  };

  useEffect(() => {
    record(shown, false);
    api.speak(opening, 'friend');
    // 들어올 때 한 번만 남기고 읽는다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 이야기가 끝나면 부탁을 연다. 여름휴가 첫 이야기는 ② 컷과 마무리 말로 이어진다.
  useEffect(() => {
    if (beat === 'story') {
      const timer = setTimeout(() => {
        setUnlocked(true);
        if (firstVacation) {
          setBeat('melt');
          api.patch({ vacationCuts: 2 });
          api.speak(MELT_CUT.line, 'friend');
        }
      }, readMs(opening));
      return () => clearTimeout(timer);
    }
    if (beat === 'melt') {
      const timer = setTimeout(() => {
        setBeat('end');
        api.speak(VACATION_END, 'friend');
      }, readMs(MELT_CUT.line));
      return () => clearTimeout(timer);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beat, opening, firstVacation]);

  const reply = api.reply && api.reply !== staleReply ? api.reply : null;
  const asked = !!reply;

  // 아이가 답한 뒤 조용하면 동글이가 부탁을 한 번만 꺼낸다(시안 WED-08).
  useEffect(() => {
    if (!asked || answers.offered || api.listening || api.busy) return;
    const timer = setTimeout(() => {
      setBeat('offer');
      api.patch({ offered: true });
      api.speak(offerLine(shown), 'friend');
    }, OFFER_IDLE_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asked, reply, api.listening, api.busy]);

  const take = async (text: string) => {
    setBeat('story');
    const answer = await api.ask({ scene: 'ALBUM', text, photo: shown });
    if (!answer?.understood) return;
    setUnlocked(true);
    // 리포트에 남길 질문은 처음 물어본 말이다. 큰 사진은 아이가 탭을 눌렀을 때만 바뀐다.
    if (answer.note && !api.answers.question) api.setAnswer('question', answer.note);
    if (answer.idea) api.patch({ idea: answer.idea });
  };

  const melt = shown === 'vacation' && beat !== 'story' && beat !== 'again' && firstVacation;
  const photo = melt ? MELT_CUT : { ...BIG_PHOTO[shown], caption: shown === 'vacation' ? VACATION_CAPTION : photoCaption(shown) };
  const subtitle =
    api.notice ??
    (beat === 'offer'
      ? offerLine(shown)
      : beat === 'again'
        ? ALBUM_AGAIN
        : reply
          ? reply.text
          : beat === 'melt'
            ? MELT_CUT.line
            : beat === 'end'
              ? VACATION_END
              : opening);
  // 여름휴가 두 컷을 보는 동안은 시안 WED-09 버튼(사진 더 볼래 · 응, 부탁이 뭔데?)을 쓴다.
  const vacationTelling = shown === 'vacation' && firstVacation && !asked && (beat === 'story' || beat === 'melt');
  const micLabel = api.listening ? '다 말했어' : api.busy ? '생각하는 중…' : asked ? '더 물어볼래' : '말하기';
  return (
    <>
      <Background src={adv('wed-bg-office.png')} blur={5} />
      <PhotoTabs shown={shown} onPick={show} />
      <BigPhoto src={photo.src} inner={photo.inner} caption={photo.caption} />
      <AlbumSubtitle text={subtitle} />
      <CenterRow y={944}>
        {vacationTelling ? (
          <>
            <SecondaryButton label="사진 더 볼래" tone="purple" onPress={() => setBeat('again')} />
            <SecondaryButton label="응, 부탁이 뭔데?" tone="orange" onPress={() => api.go()} />
          </>
        ) : (
          <>
            <SecondaryButton label={micLabel} tone="purple" onPress={() => api.mic(take)} />
            {/* 마이크가 안 될 때 자막이 '글로 적어 줘'라고 하므로 글로 묻는 길도 둔다. */}
            <SecondaryButton label="글로 쓰기" tone="plain" icon={adv('icon-pencil.svg')} onPress={() => api.write('사진을 보고 동글이한테 궁금한 걸 적어 줘', take)} />
            <SecondaryButton label="동글이의 부탁 듣기" tone="orange" disabled={!unlocked} onPress={() => api.go()} />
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
      <Background src={adv('wed-bg-office.png')} blur={5} />
      {photo ? (
        <>
          <PhotoTabs shown={albumKey(photo)} onPick={() => undefined} />
          <BigPhoto src={BIG_PHOTO[albumKey(photo)].src} inner={BIG_PHOTO[albumKey(photo)].inner} caption={photoCaption(photo)} />
        </>
      ) : (
        <ChoiceGrid picked={null} onPick={() => undefined} />
      )}
      <AlbumSubtitle text={ALBUM_OPEN} />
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
