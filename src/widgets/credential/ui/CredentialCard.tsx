import type { ReactNode } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import type { CredentialContent, CredentialTheme } from '@/entities/credential';
import { KidIcon, kidAsset, kidColor, useKidScale } from '@/shared/ui';

/**
 * 직업별 자격증 카드 하나(피그마 독서 후 04/5 기자증 · 16 자격증 · 로봇 12 자격증).
 * 배치는 직업과 상관없이 같고, 글 · 아이콘 · 도장은 서버 템플릿(content)에서, 색은 theme 이름으로 이 파일에서 정한다.
 */
const color = {
  neutral50: '#faf8fc',
  neutral300: '#d6cedf',
  pink500: '#ff6685',
} as const;

export const CREDENTIAL_THEME = {
  /** 사진을 찍기 전 회색 기자증. */
  pending: {
    main: kidColor.neutral700, brand: color.neutral50, photoBg: color.neutral50, photoLine: kidColor.neutral200,
    person: 'credential/icon-person-gray', showIcon: false, radius: 40, photoRadius: 28,
  },
  /** 활동 중에 받는 보라 증(PASS). */
  pass: {
    main: kidColor.purple500, brand: kidColor.purple100, photoBg: kidColor.purple50, photoLine: kidColor.purple200,
    person: 'credential/icon-person-purple', showIcon: true, radius: 40, photoRadius: 28,
  },
  /** 활동을 마치고 받는 자격증(LICENSE). */
  license: {
    main: kidColor.neutral700, brand: kidColor.purple100, photoBg: color.neutral50, photoLine: color.neutral300,
    person: 'credential/icon-person-cert', showIcon: true, radius: 36, photoRadius: 24,
  },
} as const satisfies Record<CredentialTheme, unknown>;

type Scale = (value: number) => number;

function cardText(k: Scale, size: number, weight: '700' | '800', textColor: string = kidColor.neutral900, lineHeight = 1.5) {
  return { fontSize: k(size), lineHeight: k(size * lineHeight), letterSpacing: k(size * -0.02), fontWeight: weight, color: textColor } as const;
}

function Stamp({ label, compact }: { label: string; compact: boolean }) {
  const { k, border } = useKidScale();
  const size = k(170);
  const inner = k(146);
  // 시안: 기울인 도장이 차지하는 201.63 칸이 카드 왼쪽 684, 위 309.66에 놓인다. 좁은 화면은 카드 아래 오른쪽에 붙인다.
  const slot = k(201.63);
  return (
    <View
      pointerEvents="none"
      style={[
        styles.center,
        compact
          ? { position: 'relative', alignSelf: 'flex-end', marginRight: 16, marginBottom: 16, width: slot, height: slot }
          : { position: 'absolute', left: k(684) - border(6), top: k(309.66) - border(6), width: slot, height: slot },
      ]}
    >
      <View style={[styles.center, { width: size, height: size, transform: [{ rotate: '-12deg' }] }]}>
        <Image source={{ uri: kidAsset('credential/stamp-ring.svg') }} style={[StyleSheet.absoluteFill, { width: size, height: size }]} />
        <Image source={{ uri: kidAsset('credential/stamp-inner.svg') }} style={{ position: 'absolute', left: k(12), top: k(12), width: inner, height: inner }} />
        <Text style={cardText(k, 52, '800', color.pink500, 1.25)}>{label}</Text>
      </View>
    </View>
  );
}

export function CredentialCard({
  content,
  theme = content.theme,
  photo,
  compact = false,
}: {
  content: CredentialContent;
  /** 템플릿 테마 대신 쓸 색(기자증을 찍기 전 회색 등). */
  theme?: CredentialTheme;
  /** 사진 칸에 겹쳐 그릴 아이 사진 또는 카메라 화면. 없으면 사람 아이콘만 보인다. */
  photo?: ReactNode;
  /** 좁은 화면. 도장을 카드 아래에 붙인다. */
  compact?: boolean;
}) {
  const { k, border } = useKidScale();
  const look = CREDENTIAL_THEME[theme];
  return (
    <View
      accessibilityLabel={`${content.cardTitle}. ${content.fields.map((field) => `${field.label} ${field.value}`).join(', ')}`}
      style={[
        styles.card,
        { width: k(900), maxWidth: '100%', borderRadius: k(look.radius), borderWidth: border(6), borderColor: look.main },
        { boxShadow: `0px ${k(10)}px 0px ${kidColor.hardShadow}` } as never,
      ]}
    >
      <View style={[styles.header, { backgroundColor: look.main, paddingHorizontal: k(50) - border(6), paddingTop: k(22) - border(6), paddingBottom: k(22) }]}>
        <View style={styles.shrink}>
          {content.brand ? <Text style={cardText(k, 26, '700', look.brand)}>{content.brand}</Text> : null}
          <Text style={cardText(k, 44, '800', kidColor.white)}>{content.cardTitle}</Text>
        </View>
        {look.showIcon && content.icon ? <KidIcon name={content.icon} size={k(64)} /> : null}
      </View>
      <View style={[styles.bodyRow, { gap: k(50), paddingHorizontal: k(50) - border(6), paddingTop: k(32), paddingBottom: k(32) - border(6) }]}>
        <View
          style={[
            styles.center,
            {
              width: k(220), height: k(270), borderRadius: k(look.photoRadius), borderWidth: border(3),
              borderColor: look.photoLine, backgroundColor: look.photoBg, overflow: 'hidden',
            },
          ]}
        >
          {/* 사진이나 카메라 화면이 아직 없을 때(켜는 중 · 사진 없이 발급)는 사람 아이콘이 보인다. */}
          <KidIcon name={look.person} size={k(120)} />
          {photo}
        </View>
        <View style={[styles.shrink, { gap: k(16) }]}>
          {content.fields.map((field, index) => (
            <View key={`${index}-${field.label}`}>
              <Text style={[cardText(k, 26, '700', kidColor.neutral500), { fontSize: Math.max(14, k(26)), lineHeight: Math.max(21, k(39)) }]}>{field.label}</Text>
              <Text style={[cardText(k, 32, '800'), { fontSize: Math.max(16, k(32)), lineHeight: Math.max(24, k(48)) }]}>{field.value}</Text>
            </View>
          ))}
        </View>
      </View>
      {theme === 'license' && content.stamp ? <Stamp label={content.stamp} compact={compact} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: kidColor.white, overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  bodyRow: { flexDirection: 'row', alignItems: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
  shrink: { flexShrink: 1 },
});
