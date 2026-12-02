import { StyleSheet, Text, View } from 'react-native';

import type { OneStoryRuntime } from '../../model';
import type { UseDialogue } from '../../model/use-dialogue';
import { scaledText, useReaderTextScale } from '../../lib/reader-text-scale';
import { styles } from '../styles';

export function PlaybackCaption({ runtime }: { runtime: OneStoryRuntime; dialogue: UseDialogue }) {
  const textScale = useReaderTextScale();
  const {
    isPlaybackDockState,
    currentClip,
    isBranchPlaybackState,
    narrationState,
    branchCaptionSpeaker,
    captionSpeaker,
    captionVisible,
    displayedBranchSubtitle,
    displayedSubtitle,
    sceneEndActive,
  } = runtime;

  if (!isPlaybackDockState || !(currentClip || isBranchPlaybackState)) {
    return null;
  }

  // 장면 끝 쉼은 SceneEndSpace(어두운 화면 위 큐돌이 카드)가 맡는다.
  if (sceneEndActive) return null;

  return (
    <View style={styles.playbackContent}>
      <View style={styles.captionHeader}>
        <View style={styles.captionSpeakerRow}>
          <View
            style={[
              styles.playingDot,
              (isBranchPlaybackState ||
                narrationState.isSpeaking ||
                narrationState.isPaused) &&
                styles.playingDotActive,
            ]}
          />
          <Text style={[styles.playbackSpeaker, scaledText(flat(styles.playbackSpeaker), textScale)]}>
            {isBranchPlaybackState
              ? branchCaptionSpeaker?.displayName ?? '큐돌이'
              : captionSpeaker?.displayName ?? '이야기꾼'}
          </Text>
        </View>
      </View>
      {captionVisible && (
        <Text
          accessibilityLiveRegion="polite"
          numberOfLines={2}
          style={[styles.playbackSubtitle, scaledText(flat(styles.playbackSubtitle), textScale)]}
        >
          {isBranchPlaybackState ? displayedBranchSubtitle : displayedSubtitle}
        </Text>
      )}
    </View>
  );
}

const flat = StyleSheet.flatten;
