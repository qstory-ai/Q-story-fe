import { StyleSheet, View } from 'react-native';

import { KidChoiceButton, useKidScale } from '@/shared/ui';

import { COPY } from '../model/script';

/** 일시정지 덮개. 시안에 따로 없어 공통 지침대로 두 버튼만 둔다. */
export function PauseOverlay({ onResume, onLibrary }: { onResume: () => void; onLibrary: () => void }) {
  const { k } = useKidScale();
  return (
    <View accessibilityViewIsModal style={[StyleSheet.absoluteFill, styles.dim, { gap: k(32), padding: k(40) }]}>
      <KidChoiceButton label={COPY.resume} tone="purple" onPress={onResume} />
      <KidChoiceButton label={COPY.toLibrary} tone="white" onPress={onLibrary} />
    </View>
  );
}

const styles = StyleSheet.create({
  dim: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
  },
});
