import { Image, StyleSheet, Text, View } from 'react-native';

import { KID_BUDDY_NAME, KidBubbleTail, kidColor, useBubbleTail, useKidScale, type BubbleTailSpec } from '@/shared/ui';

import { COPY } from '../model/script';
import { useRobotCopy } from './robot-copy';
import { hardShadow, kidType, robotAsset, robotColor } from './tokens';

function BuddyAvatar() {
  const { k } = useKidScale();
  return (
    <Image
      source={{ uri: robotAsset('qdori-avatar.png') }}
      style={{ width: k(56), height: k(56), borderRadius: k(28) }}
      accessibilityLabel={KID_BUDDY_NAME}
    />
  );
}

// 꼬리 SVG 모양(shared/ui bubble-tail). 꼬리가 붙는 쪽 모서리는 꼬리가 시작하는 곳까지만 둥글린다.
const THOUGHT_TAIL: BubbleTailSpec = { side: 'down', offset: 298.29, reach: 31, depth: 44.94, along: 72.57, tip: 3, gap: 1.94, cross: 2.29 };
const PAST_TAIL: BubbleTailSpec = { side: 'right', offset: 26.14, reach: 28.02, depth: 42.47, along: 70.29, tip: 1.5, gap: 0.97, cross: 1.14 };

/** 큐돌이가 묻는 큰 말풍선(03·05·06·07) */
export function BuddyBubble({ text }: { text: string }) {
  const { k, border } = useKidScale();
  return (
    <View
      style={[
        styles.buddy,
        hardShadow(k),
        { gap: k(4), paddingHorizontal: k(60), paddingVertical: k(32), borderRadius: k(48), borderWidth: border(6) },
      ]}
    >
      <View style={[styles.row, { gap: k(14) }]}>
        <BuddyAvatar />
        <Text style={[styles.name, kidType(k, 26)]}>{KID_BUDDY_NAME}</Text>
      </View>
      <Text style={[styles.big, kidType(k, 44)]}>{text}</Text>
    </View>
  );
}

/** 듣는 중에 뜨는 작은 말풍선(04) */
export function ListeningBubble() {
  const { k, border } = useKidScale();
  return (
    <View
      style={[
        styles.buddy,
        styles.row,
        styles.start,
        { maxWidth: '100%', gap: k(14), paddingHorizontal: k(60), paddingVertical: k(32), borderRadius: k(48), borderWidth: border(3) },
      ]}
    >
      <BuddyAvatar />
      <Text style={[styles.big, kidType(k, 44)]}>{COPY.listening}</Text>
    </View>
  );
}

/** 아이가 지금 말하는 내용(04). 아래 꼬리는 마이크 쪽을 가리킨다. */
export function ThoughtBubble({ text }: { text: string }) {
  const { k, border } = useKidScale();
  const copy = useRobotCopy();
  const { onLayout, corners, geometry } = useBubbleTail(THOUGHT_TAIL, k, border(6), k(48));
  return (
    <View
      onLayout={onLayout}
      style={[
        styles.thought,
        hardShadow(k),
        { paddingHorizontal: k(60), paddingVertical: k(32), borderRadius: k(48), borderWidth: border(6) },
        corners,
      ]}
    >
      <Text style={[styles.thoughtLabel, kidType(k, 26)]}>{copy.thoughtLabel}</Text>
      <Text style={[styles.big, kidType(k, 44)]}>{text}</Text>
      <KidBubbleTail uri={robotAsset('tail-down.svg')} geometry={geometry} background={kidColor.purple100} />
    </View>
  );
}

/** 이미 한 답(05). 오른쪽에 붙고 꼬리가 오른쪽으로 난다. */
export function PastAnswerBubble({ text }: { text: string }) {
  const { k, border } = useKidScale();
  const { onLayout, corners, geometry } = useBubbleTail(PAST_TAIL, k, border(3), k(36));
  return (
    <View
      onLayout={onLayout}
      style={[
        styles.thought,
        styles.end,
        { width: k(780), maxWidth: '100%', paddingHorizontal: k(30), paddingVertical: k(32), borderRadius: k(36), borderWidth: border(3) },
        corners,
      ]}
    >
      <Text style={[styles.past, kidType(k, 28)]}>{text}</Text>
      <KidBubbleTail uri={robotAsset('tail-right.svg')} geometry={geometry} background={kidColor.purple100} />
    </View>
  );
}

const styles = StyleSheet.create({
  buddy: { backgroundColor: kidColor.white, borderColor: kidColor.purple500 },
  thought: { backgroundColor: kidColor.purple100, borderColor: kidColor.purple500 },
  row: { flexDirection: 'row', alignItems: 'center' },
  start: { alignSelf: 'flex-start' },
  end: { alignSelf: 'flex-end' },
  name: { fontWeight: '700', color: robotColor.purple700 },
  big: { fontWeight: '800', color: kidColor.neutral900, flexShrink: 1 },
  thoughtLabel: { fontWeight: '700', color: kidColor.purple500 },
  past: { fontWeight: '700', color: kidColor.neutral800 },
});
