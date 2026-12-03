import { Text, View } from 'react-native';

import type { StoryCompletionDetail } from '@/entities/story-completion';
import { ActionButton } from '@/shared/ui';

import { useReadingActivities } from '../model/use-reading-activities';
import { ReadingActivities } from './reading-activities';
import { styles } from './styles';

/** 플레이 직후·보관 리포트·QR 리포트가 같은 상태와 활동 내용을 보여 준다. */
export function ReadingActivitiesSection({ token, role, detail }: {
  token: string; role: string | null; detail: StoryCompletionDetail;
}) {
  const load = useReadingActivities(token, role, detail);
  if (role !== 'PARENT' && role !== 'TUTOR') return null;
  if (load.status === 'ready' && load.activities.length > 0) {
    return <View style={{ gap: 12 }}>
      <ReadingActivities activities={load.activities} audience={role === 'PARENT' ? 'parent' : 'teacher'} />
      <ActionButton variant="secondary" size="sm" label="활동 다시 불러오기" onPress={load.retry} />
    </View>;
  }
  return (
    <View style={styles.reportPanel}>
      <Text style={styles.reportPanelTitle} accessibilityRole="header">읽기 전 · 읽은 뒤 활동</Text>
      <Text style={styles.reportPanelDescription} accessibilityLiveRegion="polite">
        {load.status === 'loading' ? '활동 기록을 불러오고 있어요…'
          : load.status === 'error' ? load.message
            : '이 회차에 연결된 활동 기록이 아직 없어요. 활동을 마친 뒤 다시 확인해 주세요.'}
      </Text>
      {load.status !== 'loading' && <ActionButton variant="secondary" size="sm" label="활동 다시 불러오기" onPress={load.retry} />}
    </View>
  );
}
