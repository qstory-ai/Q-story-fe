import { Image, Text, View } from 'react-native';
import type { PlayTurn } from '@/entities/play-session';
import type { StoryRuntimePackage } from '@/entities/story';
import { activityImageUrl } from '../lib/activity-media';
import { styles } from './styles';

/** Reading-time attempts stay distinct from completed branches and after-reading works. */
export function AttemptPictures({ turns, storyPackage }: { turns: PlayTurn[]; storyPackage: StoryRuntimePackage }) {
  const pictures = [...new Map(turns.filter(turn => turn.resultVisualId && ['TRY_FAIL', 'ATTEMPT_SCENE'].includes(turn.replyKind ?? ''))
    .map(turn => [turn.resultVisualId, turn])).values()];
  if (!pictures.length) return null;
  return <View style={styles.reportPanel}>
    <Text style={styles.reportPanelTitle}>읽는 중 상상해 본 장면</Text>
    <Text style={styles.reportPanelDescription}>이야기 속에서 직접 해 보고 다른 방법도 찾아본 기록이에요.</Text>
    {pictures.map(turn => {
      const url = activityImageUrl(turn.resultImageUrl);
      const source = url ? { uri: url } : !turn.resultVisualId?.startsWith('realtime:') ? storyPackage.imageAssets[turn.resultVisualId!] : null;
      return <View key={turn.resultVisualId} style={{ gap: 8 }}>
        {source ? <Image source={source} style={{ width: '100%', height: 240 }} resizeMode="contain" accessibilityLabel="이야기 속 시도 장면" />
          : <Text style={styles.reportPanelDescription}>{turn.resultImageStatus === 'FAILED' ? '이 장면의 그림은 완성하지 못했어요.' : '그림을 아직 불러오지 못했어요. 나눈 대화는 아래에서 볼 수 있어요.'}</Text>}
        {turn.text ? <Text style={styles.reportPanelDescription}>{turn.text}</Text> : null}
      </View>;
    })}
  </View>;
}
