import { Image, Platform, Pressable, StyleSheet, View } from 'react-native';

import { A, Abs, adv, SubtitleBar, subtitleGrowth, T, usePx } from './stage';

/**
 * 독서 중 화면 조각(시안 MON-06 · 07 · 10 · 13, 공용 컴포넌트 3045:23316).
 * 자막 바 화자 표시, 진행 바, 빛나는 큐돌이 버튼, 큐돌이가 물어보기 카드, 대화 기록 알림이다.
 * 수요일 · 금요일 화면도 자막 바 화자 표시를 같이 쓴다.
 */

/* -------------------------------------------------------------- 자막 바 화자 표시 */

type SpeakerTone = 'sky' | 'pink' | 'orange' | 'green' | 'neutral';

const TONE: Record<SpeakerTone, { border: string; cell: string }> = {
  sky: { border: A.sky700, cell: A.sky100 },
  pink: { border: A.pink700, cell: A.pink100 },
  orange: { border: A.orange700, cell: A.orange100 },
  green: { border: A.green700, cell: A.green100 },
  neutral: { border: A.neutral700, cell: A.neutral100 },
};

type Face = { src: string; x: number; y: number; size: number };

/** 얼굴 칸(196×243) 안 그림. 시안 변형마다 왼쪽 위치가 조금씩 다르다. */
const face = (name: string, x: number): Face[] => [{ src: `speakers/${name}.png`, x, y: 29, size: 214 }];

/** 시안의 화자 변형 이름 그대로. */
export const SPEAKER_VARIANTS = {
  해설: null,
  동글이: { name: '동글이', tone: 'sky', faces: face('donggle', -26.12) },
  '동글이 · 목도리 없음': { name: '동글이', tone: 'sky', faces: face('donggle-noscarf', -28.26) },
  '동글이 · 앞치마': { name: '동글이', tone: 'sky', faces: face('donggle-apron', -32.54) },
  '동글이 · 고깔모자': { name: '동글이', tone: 'sky', faces: face('donggle-partyhat', -23.98) },
  여름이: { name: '여름이', tone: 'pink', faces: face('yeoreum', -10.07) },
  '여름이 · 겨울옷': { name: '여름이', tone: 'pink', faces: face('yeoreum-winter', -9) },
  엄마: { name: '엄마', tone: 'orange', faces: face('mom', -11.14) },
  친구들: {
    name: '친구들',
    tone: 'green',
    faces: [
      { src: 'speakers/friends-1.png', x: 21.2, y: 62, size: 160 },
      { src: 'speakers/friends-2.png', x: -20, y: 103, size: 140 },
      { src: 'speakers/friends-3.png', x: 74.6, y: 103, size: 140 },
    ],
  },
  '운전사 아저씨': { name: '운전사 아저씨', tone: 'green', faces: face('driver', -11.14) },
  '아이스크림 가게 손님': { name: '손님', tone: 'orange', faces: face('icecream-customer', -13.28) },
  '빙수 가게 직원': { name: '빙수 가게 직원', tone: 'orange', faces: face('bingsu-staff', -9) },
  '빙수 가게 아이': { name: '아이', tone: 'green', faces: face('bingsu-kid', -11.14) },
  '빙수 가게 손님 · 아저씨': { name: '손님', tone: 'neutral', faces: face('bingsu-man', -11.14) },
  '빙수 가게 손님 · 할머니': { name: '손님', tone: 'pink', faces: face('bingsu-grandma', -9) },
  '스케이트장 직원': { name: '스케이트장 직원', tone: 'neutral', faces: face('rink-staff', -9) },
  '스케이트장 아이 1': { name: '아이', tone: 'green', faces: face('rink-kid-1', -9) },
  '스케이트장 아이 2': { name: '아이', tone: 'pink', faces: face('rink-kid-2', -9) },
} as const satisfies Record<string, { name: string; tone: SpeakerTone; faces: Face[] } | null>;

export type SpeakerVariant = keyof typeof SPEAKER_VARIANTS;

/**
 * 자막 바 화자 표시(1480×255). 아래 144가 아이보리 자막 바이고, 말하는 이 얼굴이 바 위로 솟고 이름 알약이 걸친다.
 * y는 컴포넌트 윗변(시안 MON-10은 700)이다.
 * 해설은 12-31 시안(MON-06 3110:24243)부터 책 그림 칸 없이 금요일과 같은 무늬 없는 자막 바를 쓴다. 바 윗변은 y+111(811).
 */
export function SpeakerSubtitle({ variant, text, y = 700, scale = 1 }: { variant: SpeakerVariant; text: string; y?: number; scale?: number }) {
  const px = usePx();
  const look = SPEAKER_VARIANTS[variant];
  if (!look) return <SubtitleBar text={text} speaker={null} y={y + 111} scale={scale} />;
  const tone = TONE[look.tone];
  // 글씨를 키우면 바닥은 그대로 두고 바를 위로 늘린다. 얼굴 · 이름표는 바 윗변을 따라 올라간다.
  const grow = subtitleGrowth(40, 1.5, scale);
  const barH = 144 + grow;
  return (
    <Abs x={90} y={y - grow} w={1480} h={255 + grow} pointerEvents="none">
      <View
        style={[
          {
            position: 'absolute',
            left: 0,
            top: px(111),
            width: px(1480),
            height: px(barH),
            backgroundColor: A.ivory,
            borderRadius: px(48),
            borderWidth: Math.max(2, px(6)),
            borderColor: tone.border,
            overflow: 'hidden',
          },
          { boxShadow: `0px ${px(10)}px 0px ${A.shadow}` } as never,
        ]}
      >
        <View style={{ position: 'absolute', left: px(-6), top: px(-6), width: px(196), height: px(barH), backgroundColor: tone.cell }} />
        <View style={{ position: 'absolute', left: px(190), top: px(-6), right: 0, height: px(barH), paddingLeft: px(44), paddingRight: px(40), justifyContent: 'center' }}>
          <T size={40 * scale} lines={2}>
            {text}
          </T>
        </View>
      </View>
      <View style={{ position: 'absolute', left: px(6), top: px(6), width: px(196), height: px(243 + grow), borderBottomLeftRadius: px(42), overflow: 'hidden' }}>
        {look.faces.map((item) => (
          <Image key={item.src} source={{ uri: adv(item.src) }} resizeMode="cover" style={{ position: 'absolute', left: px(item.x), top: px(item.y), width: px(item.size), height: px(item.size) }} />
        ))}
      </View>
      <View style={[styles.center, { position: 'absolute', left: px(228), top: px(85), height: px(52), paddingHorizontal: px(26), borderRadius: px(26), backgroundColor: tone.border }]}>
        <T size={30} color={A.white} lh={1.2}>
          {look.name}
        </T>
      </View>
    </Abs>
  );
}

/** 자막 아래 그라데이션(y680부터 400). 삽화 위에서 자막이 잘 읽히게 한다. */
export function SubtitleShade() {
  const px = usePx();
  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', left: 0, top: px(680), width: px(1920), height: px(400), backgroundImage: 'linear-gradient(180deg, rgba(38,33,46,0) 0%, rgba(38,33,46,0.4) 100%)' } as never}
    />
  );
}

/* -------------------------------------------------------------- 진행 바 */

/** 상단 바 가운데 진행 바(흰 알약 400×60, 안쪽 332×18). 길이는 장 수에 맞춘다. */
export function ReadingProgress({ chapter, total }: { chapter: number; total: number }) {
  const px = usePx();
  const ratio = total > 0 ? Math.min(1, Math.max(0, chapter / total)) : 0;
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={`${total}장 중 ${chapter}장`}
      style={{ width: px(400), height: px(60), borderRadius: px(30), borderWidth: Math.max(1.5, px(3)), borderColor: A.white, backgroundColor: A.white }}
    >
      <View style={{ position: 'absolute', left: px(31), top: px(18), width: px(332), height: px(18), borderRadius: px(9), backgroundColor: A.purple50, overflow: 'hidden' }}>
        <View style={{ width: px(332 * ratio), height: px(18), borderRadius: px(9), backgroundColor: A.purple500 }} />
      </View>
    </View>
  );
}

/* -------------------------------------------------------------- 빛나는 큐돌이 */

/**
 * 큐돌이 버튼(168, x1662 y799). 읽는 동안은 은은한 빛이 숨 쉬듯 커졌다 작아지고(빛),
 * 물어보기 카드가 떠 있을 때는 강한 빛으로 멈춰 있다(빛 고정).
 */
export function GlowBuddy({ strong = false, onPress, label = '큐돌이' }: { strong?: boolean; onPress?: () => void; label?: string }) {
  const px = usePx();
  return (
    <Abs x={1662} y={799} w={168} h={168}>
      {strong ? (
        <Image source={{ uri: adv('glow-outer-strong.svg') }} style={{ position: 'absolute', left: px(-95.5), top: px(-95.5), width: px(359), height: px(359) }} />
      ) : (
        <Image source={{ uri: adv('glow-outer.svg') }} style={[{ position: 'absolute', left: px(-80), top: px(-80), width: px(328), height: px(328) }, styles.breathe]} />
      )}
      <Image source={{ uri: adv('glow-inner.svg') }} style={{ position: 'absolute', left: px(-30), top: px(-30), width: px(228), height: px(228) }} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={!onPress}
        onPress={onPress}
        style={({ pressed }) => [{ width: px(168), height: px(168), borderRadius: px(84), backgroundColor: A.white, overflow: 'hidden' }, pressed && styles.pressed]}
      >
        <Image source={{ uri: adv('qdori-plain.png') }} resizeMode="cover" style={{ position: 'absolute', left: 0, top: px(-3), width: px(171), height: px(171) }} />
      </Pressable>
    </Abs>
  );
}

/* -------------------------------------------------------------- 큐돌이가 물어보기 */

/** 물어보기 카드(x409 y220, 1102 너비). 왼쪽 큐돌이 240, 오른쪽 가운데 맞춤 질문. */
export function QuestionCard({ text }: { text: string }) {
  const px = usePx();
  return (
    <Abs
      x={409}
      y={220}
      w={1102}
      style={[
        styles.row,
        {
          justifyContent: 'center',
          gap: px(32),
          paddingHorizontal: px(56),
          paddingVertical: px(50),
          backgroundColor: A.white,
          borderWidth: Math.max(2, px(6)),
          borderColor: A.purple500,
          borderRadius: px(48),
        },
        { boxShadow: `0px ${px(10)}px 0px ${A.shadow}` } as never,
      ]}
    >
      <Image source={{ uri: adv('qdori-face.png') }} resizeMode="cover" accessibilityLabel="큐돌이" style={{ width: px(240), height: px(240) }} />
      <View style={{ flex: 1, alignItems: 'center' }}>
        <T size={44} align="center">
          {text}
        </T>
      </View>
    </Abs>
  );
}

/** 대화 기록 알림(흰 알약, 체크 44, Bold 26). 시안은 x620 y210이고 글 길이에 따라 가운데에 둔다. */
export function RecordNotice({ text, y = 210 }: { text: string; y?: number }) {
  const px = usePx();
  return (
    <Abs x={0} y={y} w={1920} pointerEvents="none" style={styles.centerRow}>
      <View
        accessibilityRole="alert"
        style={[
          styles.row,
          { gap: px(14), paddingLeft: px(16), paddingRight: px(28), paddingVertical: px(14), borderRadius: px(999), borderWidth: Math.max(1.5, px(3)), borderColor: A.purple200, backgroundColor: A.white },
        ]}
      >
        <Image source={{ uri: adv('check-purple.svg') }} style={{ width: px(44), height: px(44) }} />
        <T size={26} weight="b">
          {text}
        </T>
      </View>
    </Abs>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
  centerRow: { alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] },
  // 3초에 한 번 숨 쉬듯. 동작 줄이기 설정은 global.css 규칙을 따른다.
  breathe: Platform.select<object>({
    web: {
      animationKeyframes: [{ '0%': { opacity: 1, transform: 'scale(1)' }, '50%': { opacity: 0.55, transform: 'scale(0.92)' }, '100%': { opacity: 1, transform: 'scale(1)' } }],
      animationDuration: '3000ms',
      animationIterationCount: 'infinite',
      animationTimingFunction: 'ease-in-out',
    },
    default: {},
  }) as never,
});
