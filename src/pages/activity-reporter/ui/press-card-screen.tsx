import type { ReactNode } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { KID_BUDDY_NAME, KidCtaButton, kidAsset, useKidScale } from '@/shared/ui';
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
      label={script.screenTitle}
      background={reporterColor.yellow50}
      backdrop={<SunburstBackdrop />}
      title={script.screenTitle}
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
      <CredentialCard content={script} theme={THEME[look]} photo={photo} />
      {look === 'license' ? (
        <Image
          source={{ uri: kidAsset(reporterArt.buddyReporter) }}
          accessibilityLabel={KID_BUDDY_NAME}
          resizeMode="contain"
          // 2차 수정안 37: 카드 왼쪽 아래에 겹쳐 둔다(화면 기준 왼쪽 271 · 위 566).
          // 본문 칸이 아래 묶음 위에서 끝나므로 아래로 내려 시안 자리에 맞춘다.
          style={{ position: 'absolute', left: k(271), bottom: -k(159), width: k(380), height: k(380) }}
        />
      ) : null}
    </ReporterShell>
  );
}

const styles = StyleSheet.create({
  footer: { alignItems: 'center' },
  actions: { flexDirection: 'row', alignItems: 'center' },
  centerText: { textAlign: 'center' },
  hidden: { opacity: 0 },
});
