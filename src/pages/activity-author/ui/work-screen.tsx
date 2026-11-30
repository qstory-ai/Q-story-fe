import { Image, StyleSheet, Text, View } from 'react-native';

import { KID_BUDDY_NAME, KidMicButton, kidColor, useKidScale } from '@/shared/ui';

import { COPY, thoughtLabel, type WorkScreen as WorkScreenData } from '../model/script';
import { BuddyHelper, PillButton, authorAsset, authorColor, fill } from './parts';

/**
 * 이야기를 짓는 작업 화면(05 · 07 · 08 · 13). 왼쪽에 장면 미리보기, 오른쪽에 말풍선, 아래에 말하기 버튼이 있다.
 * 배치는 같고 글과 아래 버튼만 단계 데이터(WorkScreen)로 바뀐다.
 */
export function WorkScreen({
  screen,
  childName,
  sceneImage,
  noteCount,
  toast,
  onMic,
  onSayMore,
  onSayDone,
  onOpenNotes,
}: {
  screen: WorkScreenData;
  childName: string;
  /** 장면 그림은 이야기 데이터로 온다. 없으면 빈 틀만 보인다. */
  sceneImage?: string;
  /** 노트 버튼 위 숫자. 0이면 숨긴다. */
  noteCount: number;
  toast: boolean;
  onMic: () => void;
  onSayMore: () => void;
  onSayDone: () => void;
  onOpenNotes: () => void;
}) {
  const { k, border } = useKidScale();
  const listening = screen.bottom === 'listening';
  const tagText = { fontWeight: '800', color: kidColor.white } as const;

  return (
    <View style={fill}>
      <Image source={{ uri: authorAsset('room-bg.png') }} style={[fill, { filter: `blur(${k(2.5)}px)` } as never]} resizeMode="cover" />

      <View pointerEvents="box-none" style={[styles.columns, { top: k(210), left: k(90), right: k(130), gap: k(60) }]}>
        <View style={{ width: k(480) }}>
          <View style={[styles.preview, { borderRadius: k(48), borderWidth: border(3) }]}>
            {sceneImage ? (
              <Image source={{ uri: sceneImage }} style={styles.full} resizeMode="cover" accessibilityLabel={screen.sceneTag} />
            ) : null}
          </View>
          <View style={[styles.tag, { left: k(24), top: k(24), borderWidth: border(3), paddingHorizontal: k(24), paddingVertical: k(8) }]}>
            <Text style={[tagText, { fontSize: k(24), lineHeight: k(36), letterSpacing: k(-0.48) }]}>{screen.status}</Text>
          </View>
          <View pointerEvents="none" style={[styles.sceneTagRow, { top: k(479) }]}>
            <View style={[styles.tagBase, { borderWidth: border(3), paddingHorizontal: k(24), paddingVertical: k(8) }]}>
              <Text style={[tagText, { fontSize: k(32), lineHeight: k(48), letterSpacing: k(-0.64) }]}>{screen.sceneTag}</Text>
            </View>
          </View>
        </View>

        <View style={[styles.talk, { maxWidth: k(1160), gap: k(26) }]}>
          {screen.past ? <PastBubble text={screen.past} /> : null}
          <BuddyBubble text={screen.buddy} small={listening} />
          {screen.thought ? <ThoughtBubble label={thoughtLabel(childName)} text={screen.thought} /> : null}
          {toast ? <NoteToast /> : null}
        </View>
      </View>

      <View style={{ position: 'absolute', left: k(90), bottom: k(90) }}>
        <PillButton label={COPY.notes} glyph="glyph-note.svg" tone="white" onPress={onOpenNotes} />
        {noteCount > 0 ? (
          <View
            pointerEvents="none"
            style={[
              styles.badge,
              { right: k(-14), top: k(-16), width: k(48), height: k(48), borderRadius: k(24), borderWidth: border(2.4) },
            ]}
          >
            <Text style={[tagText, { fontSize: k(25.6), lineHeight: k(38.4) }]}>{noteCount}</Text>
          </View>
        ) : null}
      </View>

      <View pointerEvents="box-none" style={[styles.bottomCenter, { bottom: k(listening ? 101 : 90) }]}>
        {screen.bottom === 'followup' ? (
          <View style={[styles.row, { gap: k(24) }]}>
            <PillButton label={COPY.sayMore} glyph="glyph-mic.svg" tone="purple" width={250} onPress={onSayMore} />
            <PillButton label={COPY.sayDone} glyph="glyph-check.svg" tone="orange" width={250} onPress={onSayDone} />
          </View>
        ) : (
          <View style={{ alignItems: 'center', gap: k(24) }}>
            <KidMicButton listening={listening} onPress={onMic} />
            {listening ? null : (
              <Text style={[styles.micHint, { fontSize: k(26), lineHeight: k(39), letterSpacing: k(-0.52) }]}>{COPY.micHint}</Text>
            )}
          </View>
        )}
      </View>

      <View style={{ position: 'absolute', right: k(90), bottom: k(90) }}>
        <BuddyHelper tag={COPY.help} />
      </View>
    </View>
  );
}

function BuddyAvatar() {
  const { k } = useKidScale();
  return <Image source={{ uri: authorAsset('qdori-avatar.png') }} style={{ width: k(56), height: k(56) }} accessibilityLabel={KID_BUDDY_NAME} />;
}

/** 큐돌이 말풍선. 듣는 중에는 한 줄짜리 작은 풍선(560)으로 바뀐다. */
function BuddyBubble({ text, small }: { text: string; small: boolean }) {
  const { k, border } = useKidScale();
  const textStyle = [styles.bubbleText, { fontSize: k(44), lineHeight: k(66), letterSpacing: k(-0.88) }];
  const box = { borderRadius: k(48), paddingHorizontal: k(60), paddingVertical: k(32) };
  if (small) {
    return (
      <View style={[styles.buddyBubble, styles.row, box, { width: k(560), maxWidth: '100%', borderWidth: border(3), gap: k(14) }]}>
        <BuddyAvatar />
        <Text style={[textStyle, styles.shrink]} accessibilityLiveRegion="polite">
          {text}
        </Text>
      </View>
    );
  }
  return (
    <View style={[styles.buddyBubble, box, { borderWidth: border(6), gap: k(4), boxShadow: `0px ${k(10)}px 0px ${kidColor.hardShadow}` } as never]}>
      <View style={[styles.row, { gap: k(14) }]}>
        <BuddyAvatar />
        <Text style={[styles.speaker, { fontSize: k(26), lineHeight: k(39), letterSpacing: k(-0.52) }]}>{KID_BUDDY_NAME}</Text>
      </View>
      <Text style={textStyle} accessibilityLiveRegion="polite">
        {text}
      </Text>
    </View>
  );
}

/** 아이가 지금 하는 말(07). 꼬리는 아래 마이크 쪽을 가리킨다. */
function ThoughtBubble({ label, text }: { label: string; text: string }) {
  const { k, border } = useKidScale();
  return (
    <View
      style={[
        styles.thought,
        { borderRadius: k(48), borderWidth: border(6), paddingHorizontal: k(60), paddingVertical: k(32), gap: k(4) },
        { boxShadow: `0px ${k(10)}px 0px ${kidColor.hardShadow}` } as never,
      ]}
    >
      <Text style={[styles.thoughtLabel, { fontSize: k(26), lineHeight: k(39), letterSpacing: k(-0.52) }]}>{label}</Text>
      <Text style={[styles.bubbleText, { fontSize: k(44), lineHeight: k(66), letterSpacing: k(-0.88) }]}>{text}</Text>
      <Image
        source={{ uri: authorAsset('tail-down.svg') }}
        style={{ position: 'absolute', left: k(288), bottom: k(-42), width: k(72.5716), height: k(44.9429) }}
      />
    </View>
  );
}

/** 앞서 아이가 한 말(08). 오른쪽에 붙고 꼬리가 바깥을 향한다. */
function PastBubble({ text }: { text: string }) {
  const { k, border } = useKidScale();
  return (
    <View style={[styles.past, { width: k(780), borderRadius: k(36), borderWidth: border(3), paddingHorizontal: k(30), paddingVertical: k(32) }]}>
      <Text style={[styles.pastText, { fontSize: k(28), lineHeight: k(42), letterSpacing: k(-0.56) }]}>{text}</Text>
      <Image
        source={{ uri: authorAsset('tail-right.svg') }}
        style={{ position: 'absolute', right: k(-33.75), top: k(20.86), width: k(42.4715), height: k(70.2858) }}
      />
    </View>
  );
}

/** "이야기 노트에 적었어!" 알림(09). */
function NoteToast() {
  const { k, border } = useKidScale();
  const circle = k(48);
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.toast, styles.row, { borderRadius: k(36), borderWidth: border(3), paddingHorizontal: k(24), paddingVertical: k(16), gap: k(20) }]}
    >
      <View style={[styles.toastCircle, { width: circle, height: circle, borderRadius: circle / 2 }]}>
        <Image source={{ uri: authorAsset('glyph-pencil.svg') }} style={{ width: k(26.6667), height: k(26.6667) }} />
      </View>
      <View style={styles.shrink}>
        <Text style={[styles.toastTitle, { fontSize: k(24), lineHeight: k(36), letterSpacing: k(-0.48) }]}>{COPY.toastTitle}</Text>
        <Text style={[styles.toastLine, { fontSize: k(30), lineHeight: k(45), letterSpacing: k(-0.6) }]}>{COPY.toastLine}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  full: { width: '100%', height: '100%' },
  row: { flexDirection: 'row', alignItems: 'center' },
  shrink: { flexShrink: 1 },
  columns: { position: 'absolute', flexDirection: 'row', alignItems: 'flex-start' },
  preview: { width: '100%', aspectRatio: 480 / 514.286, overflow: 'hidden', borderColor: kidColor.white, backgroundColor: kidColor.purple100 },
  tagBase: { borderRadius: 999, borderColor: kidColor.white, backgroundColor: authorColor.purple700 },
  tag: { position: 'absolute', borderRadius: 999, borderColor: kidColor.white, backgroundColor: authorColor.purple700 },
  sceneTagRow: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  talk: { flex: 1, alignItems: 'flex-start' },
  buddyBubble: { alignSelf: 'stretch', backgroundColor: kidColor.white, borderColor: kidColor.purple500 },
  speaker: { fontWeight: '700', color: authorColor.purple700 },
  bubbleText: { fontWeight: '800', color: kidColor.neutral900 },
  thought: { alignSelf: 'stretch', backgroundColor: kidColor.purple100, borderColor: kidColor.purple500 },
  thoughtLabel: { fontWeight: '700', color: kidColor.purple500 },
  past: { alignSelf: 'flex-end', maxWidth: '100%', backgroundColor: kidColor.purple100, borderColor: kidColor.purple500 },
  pastText: { fontWeight: '700', color: kidColor.neutral800 },
  toast: { maxWidth: '100%', backgroundColor: authorColor.yellow100, borderColor: authorColor.yellow500 },
  toastCircle: { alignItems: 'center', justifyContent: 'center', backgroundColor: authorColor.yellow600 },
  toastTitle: { fontWeight: '700', color: authorColor.yellow800 },
  toastLine: { fontWeight: '800', color: kidColor.neutral900 },
  badge: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    borderColor: kidColor.white,
    backgroundColor: authorColor.pink500,
  },
  bottomCenter: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  micHint: { fontWeight: '700', textAlign: 'center', color: kidColor.neutral900 },
});
