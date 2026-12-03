import { useSyncDemoCompletionOnAuth } from '../model/use-sync-demo-completion-on-auth';
import { Text, View } from 'react-native';
import { ActionButton, storybookTheme } from '@/shared/ui';

/** Account-link failures remain visible and retryable without signing out. */
export function SyncDemoCompletionOnAuth() {
  const { error, retry } = useSyncDemoCompletionOnAuth();
  if (!error) return null;
  return <View accessibilityRole="alert" style={{ position: 'absolute', bottom: 12, left: 12, right: 12, padding: 12, gap: 8, backgroundColor: storybookTheme.color.background, zIndex: 200 }}>
    <Text>체험 기록을 계정에 연결하지 못했어요. 기록은 이 브라우저에 남아 있어요.</Text>
    <ActionButton label="기록 다시 연결하기" onPress={retry} />
  </View>;
}
