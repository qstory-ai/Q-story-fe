import type { ReactNode } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { KID_BUDDY_NAME, KidTag, kidColor, useKidScale } from '@/shared/ui';

import { COPY } from '../model/script';
import { BuddyHelper, PillButton, authorAsset, authorColor, fill } from './parts';

/**
 * 큐돌이가 말을 거는 카드 화면(02 · 04). 방 그림 위에 1102 너비 카드가 뜬다.
 * 아래 버튼은 children으로 받는다. 큰 버튼이면 화면 맨 아래, 고르는 버튼이면 카드 바로 아래에 둔다.
 */
export function BuddyCardScreen({
  eyebrow,
  text,
  tag,
  textSize,
  actions,
  footer,
}: {
  eyebrow: string;
  text: string;
  /** 카드 왼쪽 위에 걸치는 보라 태그(02). */
  tag?: string;
  textSize: number;
  actions?: ReactNode;
  footer?: ReactNode;
}) {
  const { k, border } = useKidScale();
  return (
    <View style={[fill, styles.cardScreen, { paddingTop: k(309), paddingBottom: k(90), paddingHorizontal: k(40) }]}>
      <Image source={{ uri: authorAsset('room-bg.png') }} style={[fill, { filter: `blur(${k(2.5)}px)` } as never]} resizeMode="cover" />
      <View
        style={[
          styles.card,
          {
            maxWidth: k(1102),
            borderRadius: k(48),
            borderWidth: border(6),
            paddingHorizontal: k(56),
            paddingVertical: k(44),
            gap: k(12),
            boxShadow: `0px ${k(10)}px 0px ${kidColor.hardShadow}`,
          } as never,
        ]}
      >
        <Text style={[styles.eyebrow, { fontSize: k(26), lineHeight: k(39), letterSpacing: k(-0.52) }]}>{eyebrow}</Text>
        <View style={[styles.cardBody, { gap: k(32) }]}>
          <Image
            source={{ uri: authorAsset('qdori-author.png') }}
            style={{ width: k(240), height: k(240) }}
            resizeMode="cover"
            accessibilityLabel={KID_BUDDY_NAME}
          />
          <Text
            accessibilityLiveRegion="polite"
            style={[styles.cardText, { fontSize: k(textSize), lineHeight: k(textSize * 1.5), letterSpacing: k(textSize * -0.02) }]}
          >
            {text}
          </Text>
        </View>
        {tag ? (
          <View style={{ position: 'absolute', left: k(38), top: k(-46) }}>
            <KidTag label={tag} />
          </View>
        ) : null}
      </View>
      {actions ? <View style={[styles.actions, { marginTop: k(68), gap: k(48) }]}>{actions}</View> : null}
      {footer ? (
        <>
          <View style={[styles.spacer, { minHeight: k(24) }]} />
          {footer}
        </>
      ) : null}
    </View>
  );
}

/**
 * 만들어진 장면을 화면 가득 보는 화면(12). 아래에 한 줄 글과 두 버튼이 있다.
 * 장면 그림은 이야기 데이터라 주소로 받는다.
 */
export function SceneViewScreen({ sceneImage, onLike, onFix }: { sceneImage?: string; onLike: () => void; onFix: () => void }) {
  const { k, border } = useKidScale();
  return (
    <View style={[fill, styles.view]}>
      {sceneImage ? <Image source={{ uri: sceneImage }} style={fill} resizeMode="cover" accessibilityLabel={COPY.viewChip} /> : null}
      <View
        pointerEvents="none"
        style={[styles.shade, { height: k(403), backgroundImage: 'linear-gradient(to bottom, rgba(0, 0, 0, 0), rgba(0, 0, 0, 0.2))' } as never]}
      />
      <View pointerEvents="box-none" style={[styles.viewBottom, { left: k(90), right: k(90), bottom: k(120), gap: k(48) }]}>
        <View style={[styles.actions, { gap: k(48) }]}>
          <PillButton label={COPY.viewLike} glyph="glyph-check.svg" tone="purple" width={292} onPress={onLike} />
          <PillButton label={COPY.viewFix} glyph="glyph-mic.svg" tone="orange" width={292} onPress={onFix} />
        </View>
        <View style={[styles.captionRow, { gap: k(92) }]}>
          <View
            style={[
              styles.caption,
              {
                maxWidth: k(1480),
                minHeight: k(144),
                marginBottom: k(5),
                borderRadius: k(48),
                borderWidth: border(6),
                paddingHorizontal: k(60),
                paddingVertical: k(20),
                boxShadow: `0px ${k(10)}px 0px ${kidColor.hardShadow}`,
              } as never,
            ]}
          >
            <Text style={[styles.captionText, { fontSize: k(45), lineHeight: k(67.5), letterSpacing: k(-0.9) }]}>{COPY.viewCaption}</Text>
          </View>
          <BuddyHelper />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cardScreen: { alignItems: 'center' },
  card: { width: '100%', alignItems: 'center', backgroundColor: kidColor.white, borderColor: kidColor.purple500 },
  eyebrow: { fontWeight: '700', textAlign: 'center', color: kidColor.purple500 },
  cardBody: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center' },
  cardText: { flex: 1, fontWeight: '800', textAlign: 'center', color: kidColor.neutral900 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center' },
  spacer: { flex: 1 },
  view: { backgroundColor: authorColor.skyblue50 },
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  viewBottom: { position: 'absolute' },
  captionRow: { flexDirection: 'row', alignItems: 'flex-end' },
  caption: { flex: 1, justifyContent: 'center', opacity: 0.85, backgroundColor: kidColor.ivory, borderColor: kidColor.white },
  captionText: { fontWeight: '700', color: kidColor.neutral800 },
});
