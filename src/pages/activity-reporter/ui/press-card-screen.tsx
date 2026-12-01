import type { ReactNode } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { KID_BUDDY_NAME, KidCtaButton, KidIcon, kidAsset, kidColor, useKidScale } from '@/shared/ui';

import { PRESS_BRAND, STAMP_LABEL, reporterArt, type PressCardScript } from '../model/script';
import { ReporterShell, SunburstBackdrop, fill, hardShadow, kidText, reporterColor } from './reporter-parts';

/**
 * 기자증 · 자격증 화면(피그마 독서 후 5 발급 전 1193:3026 · 독서 후 04 발급 뒤 1193:2977 · 독서 후 16 자격증 1205:7458).
 * 카드 배치는 같고 색 · 아이콘 · 도장만 다르다.
 */
export type PressCardLook = 'pending' | 'issued' | 'license';

const LOOK = {
  pending: {
    main: kidColor.neutral700,
    brand: reporterColor.neutral50,
    photoBg: reporterColor.neutral50,
    photoLine: kidColor.neutral200,
    person: 'icon-person-gray',
    paper: null,
    radius: 40,
    photoRadius: 28,
  },
  issued: {
    main: kidColor.purple500,
    brand: kidColor.purple100,
    photoBg: kidColor.purple50,
    photoLine: kidColor.purple200,
    person: 'icon-person-purple',
    paper: 'icon-newspaper',
    radius: 40,
    photoRadius: 28,
  },
  license: {
    main: kidColor.neutral700,
    brand: kidColor.purple100,
    photoBg: reporterColor.neutral50,
    photoLine: reporterColor.neutral300,
    person: 'icon-person-cert',
    paper: 'icon-newspaper-cert',
    radius: 36,
    photoRadius: 24,
  },
} as const;

function Stamp() {
  const { k, border } = useKidScale();
  const size = k(170);
  const inner = k(146);
  // 시안: 기울인 도장이 차지하는 201.63 칸이 카드 왼쪽 684, 위 309.66에 놓인다.
  const slot = k(201.63);
  return (
    <View style={[styles.center, { position: 'absolute', left: k(684) - border(6), top: k(309.66) - border(6), width: slot, height: slot }]} pointerEvents="none">
      <View style={[styles.center, { width: size, height: size, transform: [{ rotate: '-12deg' }] }]}>
        <Image source={{ uri: kidAsset('activity-reporter/stamp-ring.svg') }} style={[fill, { width: size, height: size }]} />
        <Image
          source={{ uri: kidAsset('activity-reporter/stamp-inner.svg') }}
          style={{ position: 'absolute', left: k(12), top: k(12), width: inner, height: inner }}
        />
        <Text style={kidText(k, 52, '800', reporterColor.pink500, 1.25)}>{STAMP_LABEL}</Text>
      </View>
    </View>
  );
}

function PressCard({ script, look, photo }: { script: PressCardScript; look: PressCardLook; photo?: ReactNode }) {
  const { k, border } = useKidScale();
  const colors = LOOK[look];
  return (
    <View
      accessibilityLabel={`${script.cardTitle}. ${script.fields.map((field) => `${field.label} ${field.value}`).join(', ')}`}
      style={[
        styles.card,
        { width: k(900), borderRadius: k(colors.radius), borderWidth: border(6), borderColor: colors.main },
        hardShadow(k),
      ]}
    >
      <View style={[styles.header, { backgroundColor: colors.main, paddingHorizontal: k(50) - border(6), paddingTop: k(22) - border(6), paddingBottom: k(22) }]}>
        <View>
          <Text style={kidText(k, 26, '700', colors.brand)}>{PRESS_BRAND}</Text>
          <Text style={kidText(k, 44, '800', kidColor.white)}>{script.cardTitle}</Text>
        </View>
        {colors.paper ? <KidIcon name={`activity-reporter/${colors.paper}`} size={k(64)} /> : null}
      </View>
      <View style={[styles.bodyRow, { gap: k(50), paddingHorizontal: k(50) - border(6), paddingTop: k(32), paddingBottom: k(32) - border(6) }]}>
        <View
          style={[
            styles.center,
            {
              width: k(220),
              height: k(270),
              borderRadius: k(colors.photoRadius),
              borderWidth: border(3),
              borderColor: colors.photoLine,
              backgroundColor: colors.photoBg,
              overflow: 'hidden',
            },
          ]}
        >
          {/* 사진이나 카메라 화면이 아직 없을 때(켜는 중 · 사진 없이 발급)는 사람 아이콘이 보인다. */}
          <KidIcon name={`activity-reporter/${colors.person}`} size={k(120)} />
          {photo}
        </View>
        <View style={{ gap: k(16), flexShrink: 1 }}>
          {script.fields.map((field) => (
            <View key={field.label}>
              <Text style={kidText(k, 26, '700', kidColor.neutral500)}>{field.label}</Text>
              <Text style={kidText(k, 32, '800')}>{field.value}</Text>
            </View>
          ))}
        </View>
      </View>
      {look === 'license' ? <Stamp /> : null}
    </View>
  );
}

export function PressCardScreen({
  script,
  look,
  onNext,
  onHome,
  onPause,
  photo,
  secondary,
  ctaDisabled = false,
}: {
  script: PressCardScript;
  look: PressCardLook;
  /** 사진 칸에 겹쳐 그릴 아이 사진 또는 카메라 화면. */
  photo?: ReactNode;
  /** 큰 버튼 왼쪽에 놓을 버튼(기자증의 다시 찍기). */
  secondary?: ReactNode;
  ctaDisabled?: boolean;
  onNext: () => void;
  onHome: () => void;
  onPause: () => void;
}) {
  const { k } = useKidScale();
  return (
    <ReporterShell
      label={script.title}
      background={reporterColor.yellow50}
      backdrop={<SunburstBackdrop />}
      title={script.title}
      footerBottom={126}
      footer={
        <View style={[styles.footer, { gap: k(40) }]}>
          {/* 안내 줄이 없어도 버튼이 움직이지 않게 자리는 남긴다. */}
          <Text style={[kidText(k, 26, '700'), styles.centerText, script.guide ? null : styles.hidden]} accessibilityElementsHidden={!script.guide}>
            {script.guide || ' '}
          </Text>
          <View style={[styles.actions, { gap: k(24) }]}>
            {secondary}
            <KidCtaButton label={script.cta} onPress={onNext} disabled={ctaDisabled} />
          </View>
        </View>
      }
      onHome={onHome}
      onPause={onPause}
    >
      <PressCard script={script} look={look} photo={photo} />
      {look === 'license' ? (
        <Image
          source={{ uri: kidAsset(reporterArt.buddyReporter) }}
          accessibilityLabel={KID_BUDDY_NAME}
          resizeMode="contain"
          // 화면 기준 오른쪽 90. 본문 칸이 아래 묶음 위에서 끝나므로 아래로 살짝 내려 시안 자리(위 560)에 맞춘다.
          style={{ position: 'absolute', right: k(90), bottom: -k(153), width: k(380), height: k(380) }}
        />
      ) : null}
    </ReporterShell>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: kidColor.white, overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  bodyRow: { flexDirection: 'row', alignItems: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
  footer: { alignItems: 'center' },
  actions: { flexDirection: 'row', alignItems: 'center' },
  centerText: { textAlign: 'center' },
  hidden: { opacity: 0 },
});
