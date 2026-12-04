import type { ReactNode } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';

import { KID_BUDDY_NAME, KidCtaButton, kidAsset, useKidScale, useKidViewport } from '@/shared/ui';
import { CredentialCard } from '@/widgets/credential';

import { reporterArt, type PressCardScript } from '../model/script';
import { ReporterShell, SunburstBackdrop, kidText, reporterColor } from './reporter-parts';

/**
 * 기자증 · 자격증 화면(피그마 독서 후 5 발급 전 1193:3026 · 독서 후 04 발급 뒤 1193:2977 · 독서 후 16 자격증 1205:7458).
 * 카드는 공통 CredentialCard이고 글은 서버 템플릿(BE 110)이나 기본 문구(script.ts)에서 온다.
 * look은 카드 색이다. pending은 사진을 찍기 전 회색, issued는 받은 기자증, license는 자격증이다.
 */
export type PressCardLook = 'pending' | 'issued' | 'license';
const THEME = { pending: 'pending', issued: 'pass', license: 'license' } as const;

export function PressCardScreen({
  script,
  look,
  onNext,
  onHome,
  onPause,
  photo,
  secondary,
  status,
  ctaDisabled = false,
}: {
  script: PressCardScript;
  look: PressCardLook;
  /** 사진 칸에 겹쳐 그릴 아이 사진 또는 카메라 화면. */
  photo?: ReactNode;
  /** 큰 버튼 왼쪽에 놓을 버튼(기자증의 다시 찍기). */
  secondary?: ReactNode;
  status?: ReactNode;
  ctaDisabled?: boolean;
  onNext: () => void;
  onHome: () => void;
  onPause: () => void;
}) {
  const { k } = useKidScale();
  const { width, height } = useKidViewport();
  const compact = width < 900;
  const shortLandscape = !compact && height < 500;
  const buddy = look === 'license' ? (
    <Image
      source={{ uri: kidAsset(reporterArt.buddyReporter) }}
      accessibilityLabel={KID_BUDDY_NAME}
      resizeMode="contain"
      style={compact
        ? { width: 72, height: 72, flexShrink: 0 }
        : { position: 'absolute', right: '100%', bottom: 0, marginRight: k(24), width: k(240), height: k(240) }}
    />
  ) : null;
  return (
    <ReporterShell
      label={script.screenTitle}
      background={reporterColor.yellow50}
      backdrop={<SunburstBackdrop />}
      onHome={onHome}
      onPause={onPause}
    >
      {/* 제목·카드·안내·버튼을 같은 흐름에 둬 카드가 길어져도 서로 밀어내게 한다. */}
      <ScrollView style={styles.scroll} contentContainerStyle={[
        styles.column,
        { paddingTop: compact ? 80 : k(92), paddingBottom: Math.max(16, k(40)), paddingHorizontal: 24, gap: Math.max(8, k(16)) },
      ]}>
        <Text accessibilityRole="header" style={[kidText(k, 56, '800'), styles.centerText]}>{script.screenTitle}</Text>
        <View style={[styles.content, shortLandscape && styles.sideBySide, { gap: shortLandscape ? 32 : Math.max(8, k(16)) }]}>
          <View style={{ width: k(900), maxWidth: '100%', flexShrink: 0 }}>
            <CredentialCard content={script} theme={THEME[look]} photo={photo} />
            {!compact && !shortLandscape ? buddy : null}
          </View>
          <View style={[styles.details, { gap: Math.max(8, k(16)) }, shortLandscape && { maxWidth: 400 }]}>
            {script.guide || (compact && buddy) ? (
              <View style={[styles.guideRow, { width: k(900), maxWidth: '100%', gap: 12 }]}>
                {compact ? buddy : null}
                {script.guide ? <Text style={[kidText(k, 26, '700'), styles.centerText, { flexShrink: 1, fontSize: Math.max(16, k(26)), lineHeight: Math.max(24, k(39)) }]}>{script.guide}</Text> : null}
              </View>
            ) : null}
            {status}
            <View style={[styles.actions, { gap: k(24) }]}>
              {secondary}
              <KidCtaButton label={script.cta} onPress={onNext} disabled={ctaDisabled} />
            </View>
          </View>
        </View>
      </ScrollView>
    </ReporterShell>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, width: '100%' },
  column: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  content: { alignItems: 'center', maxWidth: '100%' },
  sideBySide: { flexDirection: 'row', flex: 1, justifyContent: 'center' },
  details: { alignItems: 'center', flexShrink: 1 },
  guideRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', flexShrink: 0, maxWidth: '100%' },
  centerText: { textAlign: 'center' },
});
