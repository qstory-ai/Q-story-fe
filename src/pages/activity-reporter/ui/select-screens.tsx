import type { ReactNode } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { KidCtaButton, KidIcon, kidAsset, kidColor, useKidScale } from '@/shared/ui';

import { oneLine, pickScript, reporterArt, whoScript } from '../model/script';
import { CroppedArt, PatternBackdrop, ReporterShell, SelectedBadge, fill, hardShadow, kidText, reporterColor } from './reporter-parts';

/**
 * 고르는 화면 두 장(피그마 독서 후 02 활동 고르기 1196:5461 · 독서 후 06 누구를 인터뷰할까 1193:3070).
 * 둘 다 카드 줄 + 아래 큰 버튼이고, 고른 카드만 분홍 테두리와 체크 배지를 단다.
 */

type Chrome = { onHome: () => void; onPause: () => void };

function SelectCard({ width, gap, selected, label, children }: { width: number; gap: number; selected: boolean; label: string; children: ReactNode }) {
  const { k, border } = useKidScale();
  return (
    <View
      accessibilityLabel={label}
      style={[
        styles.card,
        {
          width: k(width),
          padding: k(30) - (selected ? border(6) : border(3)),
          gap: k(gap),
          borderRadius: k(48),
          borderWidth: selected ? border(6) : border(3),
          borderColor: selected ? reporterColor.pink600 : kidColor.neutral200,
          backgroundColor: selected ? reporterColor.pink100 : kidColor.white,
        },
        selected ? hardShadow(k) : null,
      ]}
    >
      {children}
      {selected ? <SelectedBadge /> : null}
    </View>
  );
}

export function ActivityPickScreen({ onStart, ...chrome }: Chrome & { onStart: () => void }) {
  const { k } = useKidScale();
  return (
    <ReporterShell
      label={pickScript.title}
      background={reporterColor.pink100}
      title={pickScript.title}
      subtitle={pickScript.subtitle}
      footer={<KidCtaButton label={pickScript.cta} onPress={onStart} />}
      {...chrome}
    >
      <View style={[styles.row, { gap: k(40) }]}>
        {pickScript.options.map((option, index) => (
          <SelectCard key={option.key} width={553} gap={30} selected={index === 0} label={`${option.title}. ${oneLine(option.description)}`}>
            <Image
              source={{ uri: kidAsset(option.image) }}
              resizeMode="cover"
              style={{ width: k(493), height: k(260), borderRadius: k(32) }}
            />
            <View style={[styles.texts, { gap: k(12) }]}>
              <Text style={[kidText(k, 46, '800'), styles.centerText]}>{option.title}</Text>
              <Text style={[kidText(k, 26, '700', kidColor.neutral700), styles.centerText]}>{option.description}</Text>
            </View>
          </SelectCard>
        ))}
      </View>
    </ReporterShell>
  );
}

export function IntervieweeScreen({ onNext, ...chrome }: Chrome & { onNext: () => void }) {
  const { k, border } = useKidScale();
  const lock = k(120);
  return (
    <ReporterShell
      label={whoScript.title}
      background={reporterColor.pink50}
      backdrop={<PatternBackdrop name="bg-dots" width={2094} height={1278} />}
      title={whoScript.title}
      footer={<KidCtaButton label={whoScript.cta} onPress={onNext} />}
      {...chrome}
    >
      <View style={[styles.row, { gap: k(60) }]}>
        {whoScript.people.map((person) => (
          <SelectCard
            key={person.key}
            width={600}
            gap={16}
            selected={!person.locked}
            label={person.locked ? `${person.name}. ${whoScript.lockedTag}` : `${person.name}. ${person.description}`}
          >
            <CroppedArt uri={kidAsset(reporterArt.storyScene)} width={540} height={380} radius={32} crop={person.crop} />
            <View style={[styles.texts, { gap: k(4) }]}>
              <Text style={[kidText(k, 44, '800'), styles.centerText]}>{person.name}</Text>
              <Text style={[kidText(k, 26, '700', kidColor.neutral700), styles.centerText]}>{person.description}</Text>
            </View>
            {person.locked ? (
              <View style={[fill, styles.lockLayer, { borderRadius: k(45) }]} pointerEvents="none">
                {/* 자물쇠는 카드 위에서 147, 태그는 그 아래 20(시안 287). */}
                <View style={[styles.center, { marginTop: k(147) - border(3), width: lock, height: lock }]}>
                  <Image source={{ uri: kidAsset('activity-reporter/lock-circle.svg') }} style={[fill, { width: lock, height: lock }]} />
                  <KidIcon name="activity-reporter/icon-lock" size={k(60)} />
                </View>
                <View
                  style={{
                    marginTop: k(20),
                    borderRadius: 999,
                    borderWidth: border(3),
                    borderColor: kidColor.white,
                    backgroundColor: reporterColor.neutral600,
                    paddingHorizontal: k(24),
                    paddingVertical: k(8),
                  }}
                >
                  <Text style={kidText(k, 28, '800', kidColor.white)}>{whoScript.lockedTag}</Text>
                </View>
                <View style={[fill, styles.wash]} />
              </View>
            ) : null}
          </SelectCard>
        ))}
      </View>
    </ReporterShell>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center' },
  card: { alignItems: 'center' },
  texts: { alignItems: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
  centerText: { textAlign: 'center' },
  lockLayer: { alignItems: 'center', overflow: 'hidden' },
  // 잠긴 카드는 시안처럼 흰색 50%로 덮어 흐리게 보인다.
  wash: { backgroundColor: kidColor.white, opacity: 0.5 },
});
