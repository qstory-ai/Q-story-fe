import { Pressable, StyleSheet, Text, View } from 'react-native';
import { kidColor } from '@/shared/ui';

export function ReplyAudioNotice({ failed, onRetry }: { failed: boolean; onRetry: () => Promise<void> }) {
  if (!failed) return null;
  return <View style={styles.notice} accessibilityLiveRegion="polite">
    <Text style={styles.text}>목소리를 들려주지 못했어. 답은 그대로 있어!</Text>
    <Pressable accessibilityRole="button" onPress={() => void onRetry()} style={styles.button}>
      <Text style={styles.link}>다시 듣기</Text>
    </Pressable>
  </View>;
}
const styles = StyleSheet.create({
  notice: { position: 'absolute', top: 88, alignSelf: 'center', maxWidth: '90%', padding: 12, borderRadius: 16,
    backgroundColor: kidColor.white, borderWidth: 1, borderColor: kidColor.purple500, zIndex: 20, gap: 8,
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  text: { color: kidColor.neutral900, fontSize: 14 },
  button: { paddingHorizontal: 10, paddingVertical: 8 },
  link: { color: kidColor.purple500, fontSize: 14, fontWeight: '700' },
});
