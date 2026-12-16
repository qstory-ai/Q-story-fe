import type { ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { KidCtaButton, kidAsset, kidColor, useKidScale } from '@/shared/ui';

import { aText, authorAsset, authorColor, fill } from './author-parts';
import type { MapInput, MapLayout, MapRect, MapSpot } from './map-layouts';

/**
 * 「나만의 동화 지도」(헨젤과 그레텔 1896:3958 · 1896:3810, 두두와 단이 1565:2448 · 1565:2300, 팝업 1896:3851 · 1565:2383).
 * 1920×1080 시안 좌표를 그대로 쓰려고 화면 가운데에 시안 크기 무대를 놓고 그 안에 그린다.
 * 동화마다 다른 길·섬·회차 자리는 map-layouts 의 배치가 정한다.
 */
export const MAP_BACKGROUND = 'activity-author/map-bg.webp';
/** 배경 그림이 늦게 뜰 때 보이는 풀밭 색. */
export const MAP_GROUND = '#bcefd0';

const DISC = 120;
const FUTURE = { side: kidColor.neutral200, top: '#faf8fc', ring: '#f3f0f7', text: '#d6cedf' } as const;
const GLOW = '#6340c0';

export function MapStage({ children }: { children: ReactNode }) {
  const { k } = useKidScale();
  return (
    <View pointerEvents="box-none" style={[fill, styles.center]}>
      <View pointerEvents="box-none" style={{ width: k(1920), height: k(1080) }}>{children}</View>
    </View>
  );
}

export type MapStop = { label: string; picture?: string; drawing?: boolean; onPress?: () => void };

/**
 * 지도 한 장. 길·섬·회차 자리는 동화별 배치(map-layouts)가 정하고, 여기서는 그대로 그린다.
 * stops 가 비어 있으면 아직 만들기 전(물음표), 채워지면 장면 그림과 이름이 들어간다.
 */
export function StoryMap({ layout, input, stops, current, selected, cta }: {
  layout: MapLayout;
  input: MapInput;
  /** [장면 1, 장면 2]. 없으면 아직 만들기 전(물음표)이다. */
  stops: [MapStop | null, MapStop | null];
  /** 지금 볼(만들) 자리. 배치가 빛을 쓰면 그 자리에 깐다. */
  current?: 0 | 1;
  /** 아이가 눌러 고른 자리. 빛을 쓰지 않는 배치(헨젤과 그레텔)에서도 밝혀서 골랐다는 것을 보인다. */
  selected?: 0 | 1;
  cta: { label: string; onPress: () => void; disabled?: boolean };
}) {
  const { k } = useKidScale();
  const map = layout.geometry(input);
  const at = (rect: MapRect) => ({ position: 'absolute' as const, left: k(rect.left), top: k(rect.top), width: k(rect.width), height: k(rect.height) });
  const glowSpot = map.glow && current !== undefined ? map.stops[current] : undefined;
  return (
    <MapStage>
      <Image accessibilityLabel="나만의 동화 지도" source={{ uri: authorAsset('map-title.webp') }} resizeMode="contain"
        style={{ position: 'absolute', top: k(42.42), left: k((1920 - 622.75) / 2), width: k(622.75), height: k(207.58) }} />
      {map.bars.map((bar, index) => (
        <View key={`bar${index}`} pointerEvents="none" style={[at(bar), { borderRadius: k(bar.radius), backgroundColor: bar.color }]} />
      ))}
      {map.pictures.map(picture => (
        <Image key={picture.asset} pointerEvents="none" source={{ uri: kidAsset(picture.asset) }} resizeMode="stretch" style={[at(picture), { opacity: picture.opacity ?? 1 }]} />
      ))}
      {map.nameTags.map(tag => (
        <View key={tag.text} pointerEvents="none" style={[at(tag), styles.center]}>
          <Image source={{ uri: kidAsset(tag.bubble) }} resizeMode="stretch" style={StyleSheet.absoluteFill} />
          <Text style={aText(k, 34, '800', kidColor.neutral900)}>{tag.text}</Text>
        </View>
      ))}
      {glowSpot ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: k(glowSpot.left - 14.76), top: k(glowSpot.top - 13.8), width: k(149.52), height: k(157.6), borderRadius: k(160), backgroundColor: GLOW, opacity: 0.25 }} />
      ) : null}
      {map.chapters.map((chapter, index) => (
        <ChapterNode key={index} number={index + 1} left={chapter.left} top={chapter.top} future={chapter.future} />
      ))}
      {map.extras.map((extra, index) => <EmptyStop key={`extra${index}`} left={extra.left} top={extra.top} />)}
      <StopNode stop={stops[0]} spot={map.stops[0]} current={selected === 0 || (current === 0 && map.glow)} />
      <StopNode stop={stops[1]} spot={map.stops[1]} current={selected === 1 || (current === 1 && map.glow)} />
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, top: k(900), alignItems: 'center' }}>
        <KidCtaButton label={cta.label} onPress={cta.onPress} disabled={cta.disabled} />
      </View>
    </MapStage>
  );
}

/** 원래 이야기 회차. 보라 원 위에 흰 테두리, 아래로 짙은 보라 옆면이 비친다. 아직 안 간 회차는 흐린 흰 원이다. */
function ChapterNode({ number, left, top, future }: { number: number; left: number; top: number; future?: boolean }) {
  const { k } = useKidScale();
  const size = k(DISC);
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none"
      style={{ position: 'absolute', left: k(left), top: k(top), width: size, height: size + k(13.85) }}>
      <View style={{ position: 'absolute', left: 0, top: k(13.85), width: size, height: size, borderRadius: size, backgroundColor: future ? FUTURE.side : authorColor.purple700 }} />
      <View style={[styles.center, {
        position: 'absolute', left: 0, top: 0, width: size, height: size, borderRadius: size,
        backgroundColor: future ? FUTURE.top : kidColor.purple500, borderWidth: k(future ? 5 : 5.77), borderColor: future ? FUTURE.ring : authorColor.yellow50,
      }]}>
        <Text style={[aText(k, 43.85, '800', future ? FUTURE.text : kidColor.white), { lineHeight: k(52) }]}>{number}</Text>
      </View>
    </View>
  );
}

/** 아직 비어 있는 장면 자리. 점선 흰 원과 물음표. */
function EmptyStop({ left, top }: { left: number; top: number }) {
  const { k } = useKidScale();
  const size = k(DISC);
  const side = k(9.6);
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={{ position: 'absolute', left: k(left), top: k(top), width: size, height: size + side }}>
      <View style={{ position: 'absolute', left: 0, top: side, width: size, height: size, borderRadius: size, backgroundColor: kidColor.purple200 }} />
      <View style={[styles.center, { position: 'absolute', left: 0, top: 0, width: size, height: size, borderRadius: size, backgroundColor: kidColor.white, borderWidth: k(6.4), borderStyle: 'dashed', borderColor: kidColor.neutral200 }]}>
        <Image source={{ uri: authorAsset('icon-question.svg') }} style={{ width: k(38.4), height: k(57.6) }} />
      </View>
    </View>
  );
}

/**
 * 장면 자리. 만들기 전에는 물음표, 만든 뒤에는 보라 원이다.
 * 기본 배치는 원에 장면 그림을 넣고 이름을 아래에 단다. 두두와 단이처럼 inside 면 그림이 오기 전까지 원 가운데에 이름만 쓴다.
 * 지금 볼(고른) 자리는 빛을 두르고 아이보리로 밝힌다. 누르면 고르기만 하고, 여는 것은 아래 [장면 보기] 버튼이다.
 */
function StopNode({ stop, spot, current }: { stop: MapStop | null; spot: MapSpot; current: boolean }) {
  const { k } = useKidScale();
  if (!stop) return <EmptyStop left={spot.left} top={spot.top} />;
  const size = k(DISC);
  const side = k(9.6);
  // 두두와 단이 배치는 원 안에 이름만 썼는데, 그러면 새 장면 그림이 지도에 안 보였다(QA 12-15).
  // 그림이 있으면 원에 그림을 넣고 이름은 아래로 내린다. 그림이 아직 없을 때만 원 안에 이름을 쓴다.
  const inside = spot.label === 'inside' && !stop.picture;
  return (
    <>
      {current ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: k(spot.left - 28.8), top: k(spot.top - 28.8), width: k(177.6), height: k(187.2), borderRadius: k(190), backgroundColor: GLOW, opacity: 0.25 }} />
      ) : null}
      <Pressable accessibilityRole="radio" accessibilityState={{ selected: current }} accessibilityLabel={`${stop.label} 고르기`} disabled={!stop.onPress} onPress={stop.onPress}
        style={({ pressed }) => ({ position: 'absolute', left: k(spot.left), top: k(spot.top), width: size, height: size + side, transform: [{ translateY: pressed ? side / 2 : 0 }] })}>
        <View style={{ position: 'absolute', left: 0, top: side, width: size, height: size, borderRadius: size, backgroundColor: authorColor.purple700 }} />
        <View style={[styles.clip, styles.center, {
          position: 'absolute', left: 0, top: 0, width: size, height: size, borderRadius: size,
          backgroundColor: current ? kidColor.ivory : kidColor.purple500, borderWidth: k(5), borderColor: kidColor.purple500,
        }]}>
          {stop.picture ? <Image source={{ uri: stop.picture }} resizeMode="cover" style={[StyleSheet.absoluteFill, stop.drawing ? styles.faded : null]} /> : null}
          {inside ? <Text style={aText(k, 26, '800', current ? '#000000' : kidColor.white)}>{stop.label}</Text> : null}
        </View>
      </Pressable>
      {inside ? null : (
        <Text pointerEvents="none" style={[aText(k, 26, '800', '#000000'), styles.label, { left: k(spot.left + DISC / 2 - 150), top: k(spot.top + 145), width: k(300) }]}>{stop.label}</Text>
      )}
    </>
  );
}

/**
 * 13-1 장면 팝업. 지도 위에 덮고, 왼쪽은 장면 그림과 쪽 넘기기, 오른쪽은 글과 아이가 한 말이다.
 * 지도로 돌아가는 것은 닫기(✕)다.
 */
export function ScenePopup({ tag, title, text, quote, quoteLabel, picture, drawing, caption, prev, next, reading, onRead, onChange, onClose }: {
  tag: string;
  title: string;
  text: string;
  quote?: string;
  quoteLabel: string;
  picture?: string | null;
  drawing?: boolean;
  caption: string;
  prev?: () => void;
  next?: () => void;
  reading: boolean;
  onRead: () => void;
  /** 바꿔보고 싶어. 저장된 작품을 다시 볼 때는 없다. */
  onChange?: () => void;
  onClose: () => void;
}) {
  const { k } = useKidScale();
  return (
    <View accessibilityViewIsModal style={StyleSheet.absoluteFill}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: kidColor.neutral900, opacity: 0.5 }]} />
      <MapStage>
        <View style={{
          position: 'absolute', left: k(160), top: k(185), width: k(1600), height: k(790), flexDirection: 'row', gap: k(56), padding: k(48),
          backgroundColor: kidColor.white, borderWidth: k(6), borderColor: kidColor.purple500, borderRadius: k(48),
          boxShadow: `0 ${k(10)}px 0 rgba(0,0,0,0.25)`,
        } as never}>
          <View style={{ alignItems: 'center', gap: k(20) }}>
            <View style={[styles.clip, styles.center, { width: k(640), height: k(540), backgroundColor: kidColor.purple50, borderWidth: k(3), borderColor: kidColor.white, borderRadius: k(36) }]}>
              {picture ? <Image source={{ uri: picture }} resizeMode="cover" style={[StyleSheet.absoluteFill, drawing ? styles.faded : null]} /> : null}
              {drawing ? <Text style={aText(k, 26, '800', kidColor.purple500)}>큐돌이가 그리는 중…</Text> : null}
            </View>
            <View style={{ flexDirection: 'row', gap: k(20) }}>
              <PagePill label="‹ 이전 장면" onPress={prev} />
              <PagePill label="다음 장면 ›" onPress={next} />
            </View>
            <Text style={aText(k, 22, '700', kidColor.neutral700)}>{caption}</Text>
          </View>
          <View style={{ flex: 1, gap: k(24) }}>
            <View style={{ alignSelf: 'flex-start', paddingHorizontal: k(20), paddingVertical: k(6), borderRadius: 999, backgroundColor: authorColor.pink600 }}>
              <Text style={aText(k, 24, '800', kidColor.white)}>{tag}</Text>
            </View>
            <Text accessibilityRole="header" style={[aText(k, 52, '800'), { lineHeight: k(52 * 1.3) }]}>{title}</Text>
            <Text style={[aText(k, 32, '700', kidColor.neutral800), { lineHeight: k(32 * 1.6) }]}>{text}</Text>
            {quote ? (
              <View style={{ gap: k(6), paddingHorizontal: k(28), paddingVertical: k(20), borderRadius: k(36), borderWidth: k(3), borderColor: kidColor.purple500, backgroundColor: kidColor.purple100 }}>
                <Text style={aText(k, 24, '700', authorColor.purple700)}>{quoteLabel}</Text>
                <Text style={aText(k, 30, '800')}>{`“${quote}”`}</Text>
              </View>
            ) : null}
            <View style={{ flex: 1 }} />
            <View style={{ flexDirection: 'row', gap: k(20) }}>
              <PopupButton label={reading ? '듣는 중…' : '이야기 듣기'} tone="purple" onPress={onRead} />
              {onChange ? <PopupButton label="바꿔보고 싶어" tone="orange" onPress={onChange} /> : null}
            </View>
          </View>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="지도로 돌아가기" onPress={onClose}
          style={[styles.center, { position: 'absolute', left: k(160 + 1546), top: k(185 - 30), width: k(72), height: k(72), borderRadius: k(72), backgroundColor: kidColor.purple500 }]}>
          <Text style={[aText(k, 30, '800', kidColor.white), { lineHeight: k(34) }]}>✕</Text>
        </Pressable>
      </MapStage>
    </View>
  );
}

function PagePill({ label, onPress }: { label: string; onPress?: () => void }) {
  const { k } = useKidScale();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !onPress }} disabled={!onPress} onPress={onPress}
      style={[styles.center, { height: k(72), paddingHorizontal: k(32), borderRadius: 999, borderWidth: k(3), borderColor: kidColor.neutral200, backgroundColor: kidColor.white }]}>
      <Text style={aText(k, 30, '700', onPress ? kidColor.neutral900 : kidColor.neutral400)}>{label}</Text>
    </Pressable>
  );
}

function PopupButton({ label, tone, onPress }: { label: string; tone: 'purple' | 'orange'; onPress: () => void }) {
  const { k } = useKidScale();
  const purple = tone === 'purple';
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={[styles.center, {
        height: k(72), paddingHorizontal: k(32), borderRadius: 999, borderWidth: k(3),
        borderColor: purple ? kidColor.purple500 : kidColor.orange500, backgroundColor: purple ? kidColor.purple100 : kidColor.orange100,
      }]}>
      <Text style={aText(k, 30, '700')}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  clip: { overflow: 'hidden' },
  faded: { opacity: 0.45 },
  label: { position: 'absolute', textAlign: 'center' },
});
