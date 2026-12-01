import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { KidCtaButton, kidAsset, kidColor, useKidScale } from '@/shared/ui';

import { useReporterScripts } from './reporter-scripts';
import { CoverArt, PatternBackdrop, ReporterShell, SelectedBadge, hardShadow, kidText, reporterColor } from './reporter-parts';

/**
 * 인터뷰 대상 선택(피그마 독서 후 04 1193:3070). 이야기의 등장인물을 카드로 보여 주고 하나를 고른다.
 * 시안은 600 너비 카드 두 장이다. 인물이 많으면 카드를 줄여 줄을 바꾼다.
 * 인물 그림(캐릭터 시트 상반신)이 있으면 얼굴이 잘리지 않게 통째로 보여 주고, 없으면 책 표지를 쓴다.
 */

type Chrome = { onHome: () => void; onPause: () => void };
type Person = { id: string; name: string; art?: string | null };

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
          borderColor: selected ? reporterColor.pink600 : kidColor.neutral200,
          backgroundColor: selected ? reporterColor.pink100 : kidColor.white,
        },
        selected ? hardShadow(k) : null,
      ]}
    >
      {children}
      {selected ? <SelectedBadge /> : null}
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
      background={reporterColor.pink50}
      backdrop={<PatternBackdrop name="bg-dots" width={2094} height={1278} />}
      title={whoScript.title}
      footer={<KidCtaButton label={picked ? whoScript.cta(picked.name) : whoScript.title} disabled={!picked} onPress={onNext} />}
      {...chrome}
    >
      <ScrollView style={styles.scroll} contentContainerStyle={[styles.row, { gap: k(60), paddingVertical: k(40), paddingHorizontal: k(90) }]}>
        {people.map((person) => (
          <SelectCard key={person.id} width={width} selected={person.id === selected} label={`${person.name}. ${whoScript.description(title)}`} onPress={() => onSelect(person.id)}>
            {person.art
              ? <CoverArt uri={kidAsset(person.art)} width={art} height={Math.round(art * 0.7)} radius={32} label={person.name} fit="contain" background={GUEST_ART_BG} />
              : <CoverArt uri={coverUrl} width={art} height={Math.round(art * 0.7)} radius={32} label={person.name} />}
            <View style={[styles.texts, { gap: k(4) }]}>
              <Text style={[kidText(k, 44, '800'), styles.centerText]}>{person.name}</Text>
              <Text style={[kidText(k, 26, '700', kidColor.neutral700), styles.centerText]}>{whoScript.description(title)}</Text>
            </View>
          </SelectCard>
        ))}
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
