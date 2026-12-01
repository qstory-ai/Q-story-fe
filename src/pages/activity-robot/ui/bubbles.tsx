import { Image, StyleSheet, Text, TextInput, View } from 'react-native';

import { KID_BUDDY_NAME, KidChoiceButton, KidHintButton, KidSpeechBubble, kidColor, useKidScale, type SpeechBubbleTail } from '@/shared/ui';

import { COPY } from '../model/script';
import { useRobotCopy } from './robot-copy';
import { hardShadow, kidType, robotAsset, robotColor, robotIcon } from './tokens';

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

// 꼬리 모양(shared/ui KidSpeechBubble). 몸통과 꼬리를 선 하나로 그린다.
const THOUGHT_TAIL: SpeechBubbleTail = { side: 'down', at: 332.3, width: 52.7, reach: 31 };
const PAST_TAIL: SpeechBubbleTail = { side: 'right', at: 60.1, width: 47.6, reach: 28 };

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
  return (
    <KidSpeechBubble
      tail={THOUGHT_TAIL}
      radius={48}
      line={border(6)}
      lineColor={kidColor.purple500}
      background={kidColor.purple100}
      shadow
      style={[styles.thoughtBox, { paddingHorizontal: k(60), paddingVertical: k(32) }]}
    >
      <Text style={[styles.thoughtLabel, kidType(k, 26)]}>{copy.thoughtLabel}</Text>
      <Text style={[styles.big, kidType(k, 44)]}>{text}</Text>
    </KidSpeechBubble>
  );
}

/**
 * 받아 적은 말을 고치거나 글로 쓰는 칸. 04 생각 말풍선과 같은 모양에 글 칸을 넣는다.
 * 시안에는 따로 없는 화면이라 가장 가까운 04 모양을 따랐다.
 */
export function DraftBubble({ guide, value, maxLength, onChange }: { guide: string; value: string; maxLength: number; onChange: (text: string) => void }) {
  const { k, border } = useKidScale();
  const copy = useRobotCopy();
  return (
    <KidSpeechBubble
      tail={THOUGHT_TAIL}
      radius={48}
      line={border(6)}
      lineColor={kidColor.purple500}
      background={kidColor.purple100}
      shadow
      style={[styles.thoughtBox, { gap: k(8), paddingHorizontal: k(60), paddingVertical: k(32) }]}
    >
      <Text style={[styles.thoughtLabel, kidType(k, 26)]}>{copy.thoughtLabel}</Text>
      <Text style={[styles.past, kidType(k, 24)]}>{guide}</Text>
      <TextInput
        accessibilityLabel="큐돌이에게 보낼 말"
        multiline
        maxLength={maxLength}
        value={value}
        onChangeText={onChange}
        style={[styles.input, kidType(k, 36), { minHeight: k(110), maxHeight: k(200), marginTop: k(8), padding: k(18), borderRadius: k(24), borderWidth: border(3) }]}
      />
    </KidSpeechBubble>
  );
}

/** 이미 한 답(05). 오른쪽에 붙고 꼬리가 오른쪽으로 난다. */
export function PastAnswerBubble({ text }: { text: string }) {
  const { k, border } = useKidScale();
  return (
    <KidSpeechBubble
      tail={PAST_TAIL}
      radius={36}
      line={border(3)}
      lineColor={kidColor.purple500}
      background={kidColor.purple100}
      style={[styles.thoughtBox, styles.end, { width: k(780), maxWidth: '100%', paddingHorizontal: k(30), paddingVertical: k(32) + border(3) }]}
    >
      <Text style={[styles.past, kidType(k, 28)]}>{text}</Text>
    </KidSpeechBubble>
  );
}

/**
 * 도와줘 큐돌이 힌트 카드. 큰 말풍선과 같은 모양에 서버가 만든 대답 예시를 연보라 힌트 버튼으로 붙인다.
 * 예시를 누르면 그 말이 생각 칸에 들어가고 아이가 고쳐서 보낼 수 있다.
 */
export function HelpCard({ title, text, hints, loading, error, onPick, onRetry, onClose }: {
  title: string; text: string; hints: string[]; loading: boolean; error: string;
  onPick: (hint: string) => void; onRetry: () => void; onClose: () => void;
}) {
  const { k, border } = useKidScale();
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[
        styles.buddy,
        hardShadow(k),
        { width: k(1100), maxWidth: '100%', gap: k(24), paddingHorizontal: k(60), paddingVertical: k(40), borderRadius: k(48), borderWidth: border(6) },
      ]}
    >
      <View style={[styles.row, { gap: k(14) }]}>
        <BuddyAvatar />
        <Text style={[styles.name, kidType(k, 26)]}>{title}</Text>
      </View>
      <Text style={[styles.big, kidType(k, 44)]}>{error || (loading ? '큐돌이가 힌트를 찾고 있어…' : text)}</Text>
      <View style={{ gap: k(16) }}>
        {hints.map(hint => <KidHintButton key={hint} label={hint} onPress={() => onPick(hint)} />)}
      </View>
      <View style={[styles.row, { justifyContent: 'center', gap: k(18), flexWrap: 'wrap' }]}>
        {error ? <KidChoiceButton label="힌트 다시 받기" icon={robotIcon('icon-bg-redo')} tone="white" onPress={onRetry} /> : null}
        <KidChoiceButton label="닫기" tone="white" onPress={onClose} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  buddy: { backgroundColor: kidColor.white, borderColor: kidColor.purple500 },
  thoughtBox: { alignSelf: 'stretch' },
  row: { flexDirection: 'row', alignItems: 'center' },
  start: { alignSelf: 'flex-start' },
  end: { alignSelf: 'flex-end' },
  name: { fontWeight: '700', color: robotColor.purple700 },
  big: { fontWeight: '800', color: kidColor.neutral900, flexShrink: 1 },
  thoughtLabel: { fontWeight: '700', color: kidColor.purple500 },
  past: { fontWeight: '700', color: kidColor.neutral800 },
  input: { fontWeight: '800', color: kidColor.neutral900, backgroundColor: kidColor.white, borderColor: kidColor.purple200 },
});
