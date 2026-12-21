import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { ENJOYMENT_OPTIONS } from '@/features/completion-survey-modal';
import { webColors } from '@/shared/ui';
import { reportPalette as RP, reportType as RT } from '@/widgets/session-report';

/** 시안 설명 글 색(Neutral/600). 리포트 팔레트에는 없는 단계다. */
const NEUTRAL_600 = webColors.neutral600;

/**
 * TRY-03 수정안(2738:1159) "1분 후기" 카드. 흰 카드에 답 여섯 개를 세 칸씩 두 줄로 둔다.
 * 첫 질문(아이 즐거움)을 리포트 안에 바로 두고, 고르면 그 답을 채운 채로 설문을 연다.
 * 시안에서 "질문 전체 보기" 줄이 빠져 onOpen은 쓰지 않아도 된다.
 */
export function ReportQuickSurvey({ onPick }: {
  onPick: (enjoyment: string) => void;
  onOpen?: () => void;
}) {
  // 휴대폰 폭에서는 한 줄에 하나씩, 좁은 태블릿은 두 칸씩 둔다.
  const width = useWindowDimensions().width;
  const compact = width < 720;
  const perRow = compact ? 1 : width < 1080 ? 2 : 3;
  return (
    <View style={[styles.card, compact && styles.cardCompact]}>
      <View style={styles.chip}>
        <Text style={styles.chipText}>1분 후기</Text>
      </View>
      <View style={styles.head}>
        <Text style={styles.title} accessibilityRole="header">오늘 독서, 아이는 얼마나 즐거워했나요?</Text>
        <Text style={styles.desc}>답을 고르면 다음 질문으로 이어져요. 후기를 남기지 않아도 가입할 수 있어요.</Text>
      </View>
      <View style={styles.options} accessibilityRole="radiogroup">
        {ENJOYMENT_OPTIONS.map((option) => (
          <Pressable
            key={option}
            accessibilityRole="radio"
            aria-checked={false}
            onPress={() => onPick(option)}
            style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
              styles.option,
              { flexBasis: `${100 / perRow - 2}%` },
              (pressed || hovered) && styles.optionActive,
            ]}
          >
            <Text style={styles.optionText}>{option}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: RP.white, borderRadius: 32, borderWidth: 1, borderColor: RP.neutral200, paddingTop: 40, paddingHorizontal: 44, paddingBottom: 44, gap: 24 },
  cardCompact: { padding: 24 },
  chip: { alignSelf: 'flex-start', backgroundColor: RP.purple50, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 6 },
  chipText: { ...RT.bodyS, color: RP.purple600 },
  head: { gap: 8 },
  title: { ...RT.h4, color: RP.neutral900 },
  desc: { ...RT.bodySRegular, color: NEUTRAL_600 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  option: {
    flexGrow: 1,
    minHeight: 64,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
    borderWidth: 2,
    borderColor: RP.purple200,
    backgroundColor: RP.white,
  },
  optionActive: { backgroundColor: RP.purple50, borderColor: RP.purple500 },
  optionText: { ...RT.bodyM, color: RP.neutral800, textAlign: 'center' },
});
