import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { KidCtaButton, kidAsset, kidColor, useKidScale } from '@/shared/ui';

import { useReporterScripts } from './reporter-scripts';
import { guestIntro, type GuestPortrait } from '../model/script';
import { CoverArt, PatternBackdrop, ReporterShell, SelectedBadge, hardShadow, kidText, reporterColor } from './reporter-parts';

/**
 * 인터뷰 대상 선택(피그마 독서 후 04 1193:3070). 이야기의 등장인물을 카드로 보여 주고 하나를 고른다.
 * 시안은 600 너비 카드 두 장이다. 인물이 많으면 카드를 줄여 줄을 바꾼다.
 * 2차 수정안 23(1333:2760)부터 초록 바탕 · 초록 선택 테두리다. 잠금 없이 주인공 모두를 고를 수 있다.
 * 피그마 그림이 있는 인물은 그 그림을, 없으면 상반신 그림을 통째로, 그것도 없으면 책 표지를 쓴다.
 * 소개 글은 서버 cast의 intro(BE 117)다. 예전 서버면 화면의 예비 표, 그것도 없으면 기본 소개다.
 */

type Chrome = { onHome: () => void; onPause: () => void };
type Person = { id: string; name: string; intro?: string | null; art?: string | null; portrait?: GuestPortrait | null };

/** 캐릭터 시트 종이색. contain으로 남는 양옆을 그림 바탕과 이어 보이게 채운다. */
const GUEST_ART_BG = '#F7EFDB';

function SelectCard({ width, selected, label, onPress, children }: { width: number; selected: boolean; label: string; onPress: () => void; children: ReactNode }) {
  const { k, border } = useKidScale();
  const line = selected ? border(6) : border(3);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={[
        styles.card,
        {
          width: k(width),
          padding: k(30) - line,
          gap: k(16),
          borderRadius: k(48),
          borderWidth: line,
          borderColor: selected ? reporterColor.greenLine : kidColor.neutral200,
          backgroundColor: selected ? reporterColor.green100 : kidColor.white,
        },
        selected ? hardShadow(k) : null,
      ]}
    >
      {children}
      {selected ? <SelectedBadge tone="green" /> : null}
    </Pressable>
  );
}

export function IntervieweeScreen({ people, selected, title, coverUrl, onSelect, onNext, ...chrome }: Chrome & {
  people: Person[]; selected: string; title: string; coverUrl: string | null; onSelect: (id: string) => void; onNext: () => void;
}) {
  const { whoScript } = useReporterScripts();
  const { k } = useKidScale();
  const width = people.length <= 2 ? 600 : people.length === 3 ? 480 : 400;
  const art = width - 60;
  const picked = people.find(person => person.id === selected);
  return (
    <ReporterShell
      label={whoScript.title}
      background={reporterColor.mint50}
      backdrop={<PatternBackdrop name="bg-dots-mint" width={2094} height={1278} />}
      title={whoScript.title}
      footer={<KidCtaButton label={picked ? whoScript.cta(picked.name) : whoScript.title} disabled={!picked} onPress={onNext} />}
      {...chrome}
    >
      <ScrollView style={styles.scroll} contentContainerStyle={[styles.row, { gap: k(60), paddingVertical: k(40), paddingHorizontal: k(90) }]}>
        {people.map((person) => {
          const description = guestIntro(person, whoScript.description(title));
          const artHeight = Math.round(art * (person.portrait ? 380 / 540 : 0.7));
          return (
            <SelectCard key={person.id} width={width} selected={person.id === selected} label={`${person.name}. ${description}`} onPress={() => onSelect(person.id)}>
              {person.portrait
                ? <CoverArt uri={kidAsset(person.portrait.card)} width={art} height={artHeight} radius={32} label={person.name} background={kidColor.white} />
                : person.art
                  ? <CoverArt uri={kidAsset(person.art)} width={art} height={artHeight} radius={32} label={person.name} fit="contain" background={GUEST_ART_BG} />
                  : <CoverArt uri={coverUrl} width={art} height={artHeight} radius={32} label={person.name} />}
              <View style={[styles.texts, { gap: k(4) }]}>
                <Text style={[kidText(k, 44, '800'), styles.centerText]}>{person.name}</Text>
                <Text style={[kidText(k, 26, '700', kidColor.neutral700), styles.centerText]}>{description}</Text>
              </View>
            </SelectCard>
          );
        })}
      </ScrollView>
    </ReporterShell>
  );
}

/**
 * 취재 방향 고르기(QA 12-02). 인물을 고른 뒤 AI가 만든 방향 세 개 중 하나를 고르고 인터뷰실로 간다.
 * 방향을 받는 중이거나 못 받았으면 그냥 인터뷰로 넘어갈 수 있다.
 */
export function AngleScreen({ guestName, angles, loading, error, selected, onSelect, onNext, onSkip, onRetry, ...chrome }: Chrome & {
  guestName: string; angles: string[]; loading: boolean; error: string; selected: string;
  onSelect: (angle: string) => void; onNext: () => void; onSkip: () => void; onRetry: () => void;
}) {
  const { k } = useKidScale();
  const title = `${guestName}에게 무엇을 취재할까?`;
  const ready = angles.length > 0;
  return (
    <ReporterShell
      label={title}
      background={reporterColor.mint50}
      backdrop={<PatternBackdrop name="bg-dots-mint" width={2094} height={1278} />}
      title={title}
      footer={ready
        ? <KidCtaButton label={selected ? '이 방향으로 취재할래!' : '취재 방향을 골라 줘'} disabled={!selected} onPress={onNext} />
        : <KidCtaButton label="그냥 인터뷰할래" disabled={loading} onPress={onSkip} />}
      {...chrome}
    >
      <ScrollView style={styles.scroll} contentContainerStyle={[styles.row, { gap: k(48), paddingVertical: k(40), paddingHorizontal: k(90) }]}>
        {ready ? angles.map((angle, index) => (
          <SelectCard key={angle} width={480} selected={angle === selected} label={`취재 방향 ${index + 1}. ${angle}`} onPress={() => onSelect(angle)}>
            <View style={[styles.texts, { gap: k(16), paddingVertical: k(32), minHeight: k(220), justifyContent: 'center' }]}>
              <Text style={[kidText(k, 26, '700', kidColor.neutral700), styles.centerText]}>{`취재 방향 ${index + 1}`}</Text>
              <Text style={[kidText(k, 40, '800'), styles.centerText]}>{angle}</Text>
            </View>
          </SelectCard>
        )) : (
          <View style={[styles.texts, { gap: k(24) }]}>
            <Text accessibilityLiveRegion="polite" style={[kidText(k, 36, '800'), styles.centerText]}>
              {loading ? `${guestName}의 이야기에서 취재거리를 찾고 있어…` : error || '취재 방향을 준비하지 못했어.'}
            </Text>
            {!loading ? <KidCtaButton label="다시 받기" onPress={onRetry} /> : null}
          </View>
        )}
      </ScrollView>
    </ReporterShell>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, alignSelf: 'stretch' },
  row: { flexGrow: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center' },
  card: { alignItems: 'center' },
  texts: { alignItems: 'center' },
  centerText: { textAlign: 'center' },
});
