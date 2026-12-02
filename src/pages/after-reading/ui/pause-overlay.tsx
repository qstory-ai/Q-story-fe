import { StyleSheet, View } from 'react-native';
import { useActivityExit } from '@/features/reading-flow';

import { KidChoiceButton, kidPauseOverlayStyle, useKidScale } from '@/shared/ui';

import { COPY } from '../model/script';

/** 일시정지 덮개. 시안에 따로 없어 공통 지침대로 두 버튼만 둔다. */
export function PauseOverlay({ onResume, onLibrary }: { onResume: () => void; onLibrary: () => void }) {
  const exit = useActivityExit();
  const { k } = useKidScale();
  return (
    <View accessibilityViewIsModal style={[StyleSheet.absoluteFill, kidPauseOverlayStyle, { gap: k(32), padding: k(40) }]}>
      <KidChoiceButton label={COPY.resume} tone="purple" onPress={onResume} />
      <KidChoiceButton label={exit.home.label} tone="white" onPress={onLibrary} />
    </View>
  );
}
