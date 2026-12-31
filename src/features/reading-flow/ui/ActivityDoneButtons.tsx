import { StyleSheet, View } from 'react-native';

import { KidCtaButton, useKidScale } from '@/shared/ui';

import type { AfterReadingActivity } from '../lib/more-activities';
import { useMoreActivities } from '../model/use-more-activities';

export const MORE_ACTIVITIES_LABEL = '다른 독후활동 하기';

/**
 * 독후 활동 완료 화면 아래 버튼 줄. 원래 있던 나가기(서재로 가기·체험 마치기) 버튼은 그대로 두고,
 * 다른 활동을 더 할 수 있으면 그 왼쪽에 주황 [다른 독후활동 하기]를 붙인다(활동 고르기 화면의 주황·보라 두 버튼과 같은 짝).
 */
export function ActivityDoneButtons({ current, exitLabel, onExit, disabled = false, beforeLeave }: {
  current: AfterReadingActivity;
  exitLabel: string;
  onExit: () => void;
  disabled?: boolean;
  /** 다른 활동으로 떠나기 전에 진행 중인 요청을 멈춘다. */
  beforeLeave?: () => void;
}) {
  const { k } = useKidScale();
  const more = useMoreActivities(current, beforeLeave);
  const exit = <KidCtaButton label={exitLabel} disabled={disabled} onPress={onExit} />;
  if (!more) return exit;
  return (
    <View style={[styles.row, { gap: k(16) }]}>
      <KidCtaButton label={MORE_ACTIVITIES_LABEL} tone="orange" icon={false} disabled={disabled} onPress={more} />
      {exit}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center' },
});
