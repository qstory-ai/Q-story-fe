import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { KidCtaButton, kidAsset, kidColor, useKidScale } from '@/shared/ui';

import { useReporterScripts } from './reporter-scripts';
import type { GuestPortrait } from '../model/script';
import { CoverArt, PatternBackdrop, ReporterChoiceButton, ReporterShell, SelectedBadge, hardShadow, kidText, reporterColor } from './reporter-parts';

/**
 * 취재거리 고르기(2차 수정안 23-2, 피그마 1489:2118). 예전에는 인물을 고르고(23) 취재 방향을 다시 골랐다(QA 12-02).
 * 이제 카드 한 장이 이야기 제목, 한 줄 설명, 그 이야기를 아는 인물을 함께 보여 준다. 카드를 고르면 그 인물 인터뷰로 바로 간다.
 * 카드 그림은 피그마 인물 그림, 없으면 상반신 그림, 그것도 없으면 책 표지다.
 */

type Chrome = { onHome: () => void; onPause: () => void };
export type TopicCard = {
  guestId: string; guestName: string; title: string; description: string;
  art?: string | null; portrait?: GuestPortrait | null; icon?: string; imageUrl?: string;
  /** 피그마 취재거리 카드 그림(TOPIC_ART). 서버 삽화(imageUrl) 다음, 인물 그림보다 먼저다. */
  cardArt?: string | null;
};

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
          padding: k(28) - line,
          gap: k(24),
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

export function TopicScreen({ topics, loading, failed = false, onRetry, selected, coverUrl, onSelect, onNext, ...chrome }: Chrome & {
  topics: TopicCard[]; loading: boolean;
  /** 서버에서 카드를 끝내 받지 못했다. 기본 카드 대신 다시 받기 버튼을 보인다. */
  failed?: boolean; onRetry?: () => void; selected: number; coverUrl: string | null; onSelect: (index: number) => void; onNext: () => void;
}) {
  const { topicScript } = useReporterScripts();
  const { k } = useKidScale();
  const picked = topics[selected];
  const art = 464;
  const artHeight = 260;
  return (
    <ReporterShell
      label={topicScript.title}
      background={reporterColor.mint50}
      backdrop={<PatternBackdrop name="bg-dots-mint" width={2094} height={1278} />}
      title={topicScript.title}
      subtitle={topicScript.subtitle}
      footer={<KidCtaButton label={picked ? topicScript.cta(picked.guestName) : topicScript.pick} disabled={!picked} onPress={onNext} />}
      {...chrome}
    >
      <ScrollView style={styles.scroll} contentContainerStyle={[styles.row, { gap: k(48), paddingVertical: k(40), paddingHorizontal: k(90) }]}>
        {topics.length ? topics.map((topic, index) => {
          const on = index === selected;
          return (
            <SelectCard key={`${topic.guestId}:${topic.title}`} width={520} selected={on}
              label={`${topicScript.tag(topic.guestName)}. ${topic.title}. ${topic.description}`} onPress={() => onSelect(index)}>
              {topic.imageUrl
                ? <CoverArt uri={topic.imageUrl} width={art} height={artHeight} radius={36} label={topic.title} />
                : topic.cardArt
                ? <CoverArt uri={kidAsset(topic.cardArt)} width={art} height={artHeight} radius={36} label={topic.title} background={kidColor.white} />
                : topic.portrait
                ? <CoverArt uri={kidAsset(topic.portrait.card)} width={art} height={artHeight} radius={36} label={topic.guestName} background={kidColor.white} />
                : topic.art
                  ? <CoverArt uri={kidAsset(topic.art)} width={art} height={artHeight} radius={36} label={topic.guestName} fit="contain" background={GUEST_ART_BG} />
                  : <CoverArt uri={coverUrl} width={art} height={artHeight} radius={36} label={topic.guestName} />}
              <View style={[styles.texts, { width: k(art), gap: k(8) }]}>
                <View style={[styles.tag, { paddingHorizontal: k(20), paddingVertical: k(6), backgroundColor: on ? reporterColor.greenLine : kidColor.neutral400 }]}>
                  <Text style={kidText(k, 24, '800', kidColor.white)}>{topicScript.tag(topic.guestName)}</Text>
                </View>
                <Text numberOfLines={2} style={kidText(k, 40, '800', on ? kidColor.neutral900 : kidColor.neutral400, 1.3)}>{topic.icon ? `${topic.icon} ${topic.title}` : topic.title}</Text>
                <Text numberOfLines={2} style={[kidText(k, 26, '700', on ? kidColor.neutral700 : kidColor.neutral400), { minHeight: k(78) }]}>{topic.description}</Text>
              </View>
            </SelectCard>
          );
        }) : failed ? (
          <View style={[styles.center, { gap: k(32) }]}>
            <Text accessibilityLiveRegion="polite" style={[kidText(k, 36, '800'), styles.centerText]}>{topicScript.failed}</Text>
            {onRetry ? <ReporterChoiceButton label={topicScript.retry.label} icon={topicScript.retry.icon} tone="white" onPress={onRetry} /> : null}
          </View>
        ) : (
          <Text accessibilityLiveRegion="polite" style={[kidText(k, 36, '800'), styles.centerText]}>{loading ? topicScript.loading : ''}</Text>
        )}
      </ScrollView>
    </ReporterShell>
  );
}

/**
 * 인물이 둘인 취재거리(헨젤과 그레텔)를 고른 뒤 누구를 인터뷰할지 고르는 화면(피그마 03 1896:2027).
 * 카드는 인물 그림, 이름, 한 줄 소개다. 고르면 그 인물 인터뷰로 간다.
 */
export type GuestPickCard = { id: string; name: string; intro: string; portrait?: GuestPortrait | null; art?: string | null };

export function GuestPickScreen({ guests, selected, coverUrl, onSelect, onNext, ...chrome }: Chrome & {
  guests: GuestPickCard[]; selected: number; coverUrl: string | null; onSelect: (index: number) => void; onNext: () => void;
}) {
  const { whoScript } = useReporterScripts();
  const { k } = useKidScale();
  const picked = guests[selected];
  // 피그마 03: 카드 600, 그림 540×380, 카드 사이 60, 이름과 소개는 가운데.
  const art = 540;
  const artHeight = 380;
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
        {guests.map((guest, index) => {
          const on = index === selected;
          return (
            <SelectCard key={guest.id} width={600} selected={on} label={`${guest.name}. ${guest.intro}`} onPress={() => onSelect(index)}>
              {guest.portrait
                ? <CoverArt uri={kidAsset(guest.portrait.card)} width={art} height={artHeight} radius={36} label={guest.name} background={kidColor.white} />
                : guest.art
                  ? <CoverArt uri={kidAsset(guest.art)} width={art} height={artHeight} radius={36} label={guest.name} fit="contain" background={GUEST_ART_BG} />
                  : <CoverArt uri={coverUrl} width={art} height={artHeight} radius={36} label={guest.name} />}
              <View style={[styles.pairTexts, { width: k(art), gap: k(4) }]}>
                <Text numberOfLines={1} style={[kidText(k, 44, '800', kidColor.neutral900), styles.centerText]}>{guest.name}</Text>
                <Text numberOfLines={2} style={[kidText(k, 26, '700', kidColor.neutral700), styles.centerText]}>{guest.intro}</Text>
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
  // 제목이 두 줄인 카드가 있어도 한 줄의 카드 높이를 맞춘다(QA 12-15, 셋째 카드 제목이 잘렸다).
  row: { flexGrow: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'stretch', alignContent: 'center', justifyContent: 'center' },
  center: { alignItems: 'center' },
  card: { alignItems: 'center' },
  texts: { alignItems: 'flex-start' },
  pairTexts: { alignItems: 'center' },
  tag: { borderRadius: 999 },
  centerText: { textAlign: 'center' },
});
