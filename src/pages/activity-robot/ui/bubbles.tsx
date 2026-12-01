import { Image, StyleSheet, Text, View } from 'react-native';

import { KID_BUDDY_NAME, kidColor, useKidScale } from '@/shared/ui';

import { COPY } from '../model/script';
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
export function ThoughtBubble({ text, designer }: { text: string; designer: string }) {
  const { k, border } = useKidScale();
  return (
    <View
      style={[
        styles.thought,
        hardShadow(k),
        { paddingHorizontal: k(60), paddingVertical: k(32), borderRadius: k(48), borderWidth: border(6) },
      ]}
    >
      <Text style={[styles.thoughtLabel, kidType(k, 26)]}>{COPY.thoughtLabel(designer)}</Text>
      <Text style={[styles.big, kidType(k, 44)]}>{text}</Text>
      <Image
        source={{ uri: robotAsset('tail-down.svg') }}
        style={{ position: 'absolute', left: k(296), bottom: k(-34) - border(6), width: k(72.57), height: k(44.94) }}
      />
    </View>
  );
}

/** 이미 한 답(05). 오른쪽에 붙고 꼬리가 오른쪽으로 난다. */
export function PastAnswerBubble({ text }: { text: string }) {
  const { k, border } = useKidScale();
  return (
    <View
      style={[
        styles.thought,
        styles.end,
        { width: k(780), maxWidth: '100%', paddingHorizontal: k(30), paddingVertical: k(32), borderRadius: k(36), borderWidth: border(3) },
      ]}
    >
      <Text style={[styles.past, kidType(k, 28)]}>{text}</Text>
      <Image
        source={{ uri: robotAsset('tail-right.svg') }}
        style={{ position: 'absolute', right: k(-29.52) - border(3), top: k(25) - border(3), width: k(42.47), height: k(70.29) }}
      />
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
