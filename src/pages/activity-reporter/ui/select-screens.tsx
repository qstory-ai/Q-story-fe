import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { KidCtaButton, kidAsset, kidColor, useKidScale } from '@/shared/ui';

import { useReporterScripts } from './reporter-scripts';
import type { GuestScene } from '../model/script';
import { CoverArt, CroppedArt, PatternBackdrop, ReporterShell, SelectedBadge, hardShadow, kidText, reporterColor } from './reporter-parts';

/**
 * 인터뷰 대상 선택(피그마 독서 후 04 1193:3070). 이야기의 등장인물을 카드로 보여 주고 하나를 고른다.
 * 시안은 600 너비 카드 두 장이다. 인물이 많으면 카드를 줄여 줄을 바꾼다.
 * 2차 수정안 23(1333:2760)부터 초록 바탕 · 초록 선택 테두리이고, 장면 그림이 있는 인물은 그 그림을 잘라 쓴다.
 * 장면 그림이 없으면 상반신 그림을 통째로 보여 주고, 그것도 없으면 책 표지를 쓴다.
 */

type Chrome = { onHome: () => void; onPause: () => void };
type Person = { id: string; name: string; art?: string | null; scene?: GuestScene | null };

/** 캐릭터 시트 종이색. contain으로 남는 양옆을 그림 바탕과 이어 보이게 채운다. */
const GUEST_ART_BG = '#F7EFDB';

/** 장면 그림에서 인물 부분만 잘라 보여 준다(2차 수정안 23). 시안 칸 540×380 기준 값을 카드 너비에 맞춰 줄인다. */
function SceneArt({ scene, width, label }: { scene: GuestScene; width: number; label: string }) {
  const s = width / 540;
  const { card } = scene;
  return (
    <CroppedArt
      uri={kidAsset(scene.uri)}
      width={width}
      height={Math.round(380 * s)}
      radius={32}
      label={label}
      crop={{ width: card.width * s, height: card.height * s, left: card.left * s, top: card.top * s }}
    />
  );
}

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
          const description = person.scene?.description ?? whoScript.description(title);
          return (
            <SelectCard key={person.id} width={width} selected={person.id === selected} label={`${person.name}. ${description}`} onPress={() => onSelect(person.id)}>
              {person.scene
                ? <SceneArt scene={person.scene} width={art} label={person.name} />
                : person.art
                  ? <CoverArt uri={kidAsset(person.art)} width={art} height={Math.round(art * 0.7)} radius={32} label={person.name} fit="contain" background={GUEST_ART_BG} />
                  : <CoverArt uri={coverUrl} width={art} height={Math.round(art * 0.7)} radius={32} label={person.name} />}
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

const styles = StyleSheet.create({
  scroll: { flex: 1, alignSelf: 'stretch' },
  row: { flexGrow: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center' },
  card: { alignItems: 'center' },
  texts: { alignItems: 'center' },
  centerText: { textAlign: 'center' },
});
