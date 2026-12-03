import type { ReactNode } from 'react';
import { Image, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { KID_BUDDY_NAME, KidTag, kidAsset, kidColor, useKidScale } from '@/shared/ui';

import { reporterArt, type BuddyCardScript } from '../model/script';
import { ReporterChoiceButton, hardShadow, kidText } from './reporter-parts';

/**
 * 큐돌이 편집장 카드(1102 너비, 보라 테두리 6). 글만 다른 네 장이 같이 쓴다.
 * 독서 후 03 취재 요청 1193:2953 · 독서 후 12 생각 한마디 1193:3447 · 독서 후 16 취재 마칠까 1193:3260 · 독서 후 17 힌트 1193:3322.
 */
export function BuddyCard({
  eyebrow,
  text,
  textSize = 44,
  tag,
  children,
}: {
  eyebrow: string;
  text: string;
  textSize?: number;
  /** 카드 왼쪽 위에 걸치는 보라 태그. */
  tag?: string;
  /** 본문 아래에 붙는 것(힌트 버튼). */
  children?: ReactNode;
}) {
  const { k, border } = useKidScale();
  const { width } = useWindowDimensions();
  const compact = width < k(1182);
  const line = border(6);
  return (
    <View
      style={[
        styles.card,
        {
          width: Math.min(k(1102), width - k(80)),
          borderRadius: k(48),
          borderWidth: line,
          paddingHorizontal: k(56),
          paddingVertical: k(44),
          gap: k(12),
        },
        hardShadow(k),
      ]}
    >
      <Text style={[kidText(k, 26, '700', kidColor.purple500), styles.centerText]}>{eyebrow}</Text>
      <View style={[styles.row, { gap: k(32), flexDirection: compact ? 'column' : 'row' }]}>
        <Image
          source={{ uri: kidAsset(reporterArt.buddyReporter) }}
          accessibilityLabel={KID_BUDDY_NAME}
          resizeMode="contain"
          style={{ width: k(240), height: k(240) }}
        />
        <View style={[styles.texts, { gap: k(16) }, compact && { flex: undefined, width: '100%' }]}>
          <Text style={kidText(k, textSize, '800')}>{text}</Text>
          {children}
        </View>
      </View>
      {tag ? (
        <View style={{ position: 'absolute', left: k(44), top: -k(40) }}>
          <KidTag label={tag} />
        </View>
      ) : null}
    </View>
  );
}

/** 카드와 아래 선택 버튼 두 개를 시안 자리(카드 위 309, 버튼은 카드 아래 56)에 놓는다. */
export function BuddyCardLayer({ top = 309, children, actions }: { top?: number; children: ReactNode; actions?: ReactNode }) {
  const { k } = useKidScale();
  return (
    <ScrollView style={styles.layer} contentContainerStyle={{ alignItems: 'center', paddingTop: k(top), paddingBottom: 32, gap: k(56) }} keyboardShouldPersistTaps="handled">
      {children}
      {actions ? <View style={[styles.actions, { gap: k(48) }]}>{actions}</View> : null}
    </ScrollView>
  );
}

/** 대본의 카드 글과 선택지 두 개를 그대로 그린다. 첫 선택지가 onPrimary, 둘째가 onSecondary. */
export function BuddyChoiceCard({ script, onPrimary, onSecondary }: { script: BuddyCardScript; onPrimary: () => void; onSecondary: () => void }) {
  const [primary, secondary] = script.choices;
  return (
    <BuddyCardLayer
      actions={
        <>
          <ReporterChoiceButton label={primary.label} icon={primary.icon} tone={primary.tone} onPress={onPrimary} />
          <ReporterChoiceButton label={secondary.label} icon={secondary.icon} tone={secondary.tone} onPress={onSecondary} />
        </>
      }
    >
      <BuddyCard eyebrow={script.eyebrow} text={script.text} textSize={script.textSize} tag={script.tag} />
    </BuddyCardLayer>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  card: { backgroundColor: kidColor.white, borderColor: kidColor.purple500 },
  row: { flexDirection: 'row', alignItems: 'center' },
  texts: { flex: 1, alignItems: 'flex-start' },
  centerText: { textAlign: 'center' },
  actions: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap' },
});
