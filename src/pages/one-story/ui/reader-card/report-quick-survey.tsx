import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { ENJOYMENT_OPTIONS } from '@/features/completion-survey-modal';
import { reportPalette as RP, reportType as RT } from '@/widgets/session-report';

/**
 * 05 수정안 TR-06 "05 · 1분 후기" 카드(2099:763).
 * 첫 질문(아이 즐거움)을 리포트 안에 바로 두고, 고르면 그 답을 채운 채로 설문을 연다.
 * "질문 전체 보기"는 빈 설문을 그대로 연다.
 */
export function ReportQuickSurvey({ onPick, onOpen }: {
  onPick: (enjoyment: string) => void;
  onOpen: () => void;
}) {
  // 휴대폰 폭에서는 안쪽 여백과 칩 여백을 줄여 긴 답이 카드 밖으로 나가지 않게 한다.
  const compact = useWindowDimensions().width < 720;
  return (
    <View style={[styles.card, compact && styles.cardCompact]}>
      <View style={styles.chip}>
        <Text style={styles.chipText}>1분 후기 · 하나만 눌러도 시작돼요</Text>
      </View>
      <Text style={styles.title} accessibilityRole="header">오늘 독서, 아이는 얼마나 즐거워했나요?</Text>
      <Text style={styles.desc}>답을 고르면 나머지 질문으로 바로 이어져요. 보내주신 의견은 큐돌이의 다음 이야기를 만드는 데 쓰여요.</Text>
      <View style={styles.options} accessibilityRole="radiogroup">
        {ENJOYMENT_OPTIONS.map((option) => (
          <Pressable
            key={option}
            accessibilityRole="radio"
            aria-checked={false}
            onPress={() => onPick(option)}
            style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.option, compact && styles.optionCompact, (pressed || hovered) && styles.optionActive]}
          >
            <Text style={styles.optionText}>{option}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable accessibilityRole="button" onPress={onOpen} hitSlop={6} style={styles.more}>
        <Text style={styles.moreText}>질문 전체 보기 →</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: RP.purple500, borderRadius: 36, padding: 44, gap: 20 },
  cardCompact: { padding: 24 },
  chip: { alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 6 },
  chipText: { ...RT.bodyS, color: RP.white },
  title: { ...RT.h4, color: RP.white },
  desc: { ...RT.bodySRegular, color: RP.purple100 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  option: {
    minHeight: 72,
    paddingHorizontal: 28,
    justifyContent: 'center',
    borderRadius: 999,
    borderWidth: 3,
    borderColor: RP.white,
    backgroundColor: RP.white,
  },
  optionCompact: { minHeight: 56, paddingHorizontal: 20, maxWidth: '100%' },
  optionActive: { backgroundColor: RP.purple50 },
  optionText: { ...RT.bodyM, color: RP.purple600 },
  more: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  moreText: { ...RT.bodyM, color: RP.white },
});
