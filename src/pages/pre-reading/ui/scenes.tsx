import { useState, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { KID_BUDDY_NAME, KidMicButton, KidPillButton, KidSpeechBubble, kidAsset, kidBuddyJumpStyle, kidColor, kidPauseOverlayStyle, useKidScale, useKidViewport } from '@/shared/ui';

import { deskLineY, guideBottomPadding } from '../lib/desk-line';

/**
 * 독서 전 활동 장면(피그마 「수정안」 독서 전01~10, 1189:2373 등).
 * 치수는 1920×1080 시안 값이고 k()가 화면에 맞게 줄인다.
 * 큐돌이와 표지는 바닥에 붙여 놓아서 화면이 시안보다 길어도 남는 높이는 위쪽에 생긴다.
 */

const asset = (name: string) => kidAsset(`pre-reading/${name}`);
const fill = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;

type BackdropKind = 'start' | 'room' | 'done';

// 그림이 뜨기 전에 보이는 바탕색(시안 프레임 색).
const BACKDROP: Record<BackdropKind, { file: string; color: string }> = {
  start: { file: 'bg-start.png', color: '#ddf1ff' },
  room: { file: 'bg-room.png', color: '#f1f9ff' },
  done: { file: 'bg-done.png', color: '#fff6d2' },
};

/** 화면 가득 까는 배경 그림. 방 그림은 시안처럼 살짝 흐리게 한다. */
export function Backdrop({ kind }: { kind: BackdropKind }) {
  const { k } = useKidScale();
  const { file, color } = BACKDROP[kind];
  return (
    <View style={[fill, { backgroundColor: color, overflow: 'hidden' }]} pointerEvents="none">
      <Image
        source={{ uri: asset(file) }}
        resizeMode="cover"
        style={[
          fill,
          // 독서 전01의 책상 그림은 화면 중앙에서 아래로 90만큼 내려 놓는다.
          kind === 'start' ? { transform: [{ translateY: k(90) }] } : null,
          kind === 'room' ? ({ filter: `blur(${k(2.5)}px)` } as never) : null,
        ]}
      />
    </View>
  );
}

type Pose = 'reading' | 'curious' | 'agree' | 'guide' | 'cheer';

// 그림 한 변 크기와 발밑 그림자 자리(그림 왼쪽 위 기준). 그림자 SVG는 번짐까지 포함해 287.656×158.092다.
const POSE: Record<Pose, { file: string; size: number; shadow: string; shadowLeft: number; shadowTop: number }> = {
  reading: { file: 'qdori-reading.png', size: 589.44, shadow: 'shadow.svg', shadowLeft: 140.1, shadowTop: 418.8 },
  curious: { file: 'qdori-curious.png', size: 589.44, shadow: 'shadow.svg', shadowLeft: 140.1, shadowTop: 418.8 },
  agree: { file: 'qdori-agree.png', size: 589.44, shadow: 'shadow-center.svg', shadowLeft: 151, shadowTop: 416.6 },
  guide: { file: 'qdori-guide.png', size: 589.44, shadow: 'shadow-center.svg', shadowLeft: 151, shadowTop: 416.6 },
  cheer: { file: 'qdori-cheer.png', size: 640.29, shadow: 'shadow.svg', shadowLeft: 167.2, shadowTop: 397.9 },
};

export function BuddyPose({ pose, fittedSize }: { pose: Pose; fittedSize?: number }) {
  const { k } = useKidScale();
  const spec = POSE[pose];
  const size = fittedSize ?? k(spec.size);
  const scaled = (value: number) => value * size / spec.size;
  return (
    <View style={{ width: size, height: size, flexShrink: 0 }} pointerEvents="none">
      <Image
        source={{ uri: asset(spec.shadow) }}
        style={{ position: 'absolute', left: scaled(spec.shadowLeft), top: scaled(spec.shadowTop), width: scaled(287.656), height: scaled(158.092) }}
      />
      <Image source={{ uri: asset(spec.file) }} style={[{ width: size, height: size }, pose === 'cheer' && kidBuddyJumpStyle]} resizeMode="cover" accessibilityLabel={KID_BUDDY_NAME} />
    </View>
  );
}

/** 큐돌이 말풍선(흰 바탕 · 보라 테두리 6 · radius 48 · ExtraBold 44). 꼬리는 아래로 34만큼 나온다. */
export function SpeechBubble({ text, tail }: { text: string; tail: 'left' | 'center' }) {
  const { k, border } = useKidScale();
  // 몸통과 꼬리를 선 하나로 그린다(shared/ui KidSpeechBubble). 꼬리는 시안대로 아래로 34만큼 나온다.
  return (
    <KidSpeechBubble
      tail={{ side: 'down', at: tail === 'left' ? 182 : 'center', width: 57.8, reach: 34 }}
      radius={48}
      line={border(6)}
      lineColor={kidColor.purple500}
      shadow
      style={[styles.bubbleWrap, styles.bubble, { paddingHorizontal: k(60), paddingVertical: k(36) }]}
    >
      <Text
        accessibilityLiveRegion="polite"
        style={[styles.bubbleText, { fontSize: k(44), lineHeight: k(66), letterSpacing: k(-0.88) }, tail === 'center' && styles.textCenter]}
      >
        {text}
      </Text>
    </KidSpeechBubble>
  );
}

/** 책 표지(562×750, radius 24)와 그 위 제목. 표지가 아직 없으면 자리만 비워 둔다. */
export function CoverCard({ coverUrl, title }: { coverUrl: string | null; title: string | null }) {
  const { k } = useKidScale();
  const box = { width: k(562.23), height: k(749.64), borderRadius: k(24), marginBottom: k(77) };
  if (!coverUrl) return <View style={[styles.cover, box]} />;
  return (
    <View style={[styles.cover, box]}>
      <Image source={{ uri: coverUrl }} resizeMode="cover" style={fill} accessibilityLabel={title ? `${title} 표지 그림` : '표지 그림'} />
      {title ? (
        <Text
          style={[styles.coverTitle, { top: k(79), left: k(40), right: k(40), fontSize: k(81.17), lineHeight: k(97.4) }]}
          numberOfLines={3}
        >
          {title}
        </Text>
      ) : null}
    </View>
  );
}

/** 01·10: 가운데 제목 · 큐돌이 · 아래 안내와 큰 버튼. */
export function TitleScene({
  title,
  guide,
  pose,
  poseTop,
  ctaLabel,
  onCta,
  guideOnDesk = false,
}: {
  title: string;
  guide: string;
  pose: Pose;
  /** 독서 전01처럼 책상 배경 위에 놓일 때 안내 문구를 늘 책상 줄 바로 위에 둔다(QA 12-11). */
  guideOnDesk?: boolean;
  /** 제목 아래에서 큐돌이 그림까지의 거리(시안 값). */
  poseTop: number;
  ctaLabel: string;
  onCta: () => void;
}) {
  const { k } = useKidScale();
  const viewport = useWindowDimensions();
  const [scene, setScene] = useState({ width: viewport.width, height: viewport.height });
  const [poseArea, setPoseArea] = useState({ width: 0, height: 0 });
  const [buttonHeight, setButtonHeight] = useState(0);
  const portrait = scene.height > scene.width;
  const narrow = scene.width < 360;
  // Text and the action keep their space. The illustration fits what is left, including its jump.
  const poseSize = Math.max(0, Math.min(k(POSE[pose].size), poseArea.width / 1.08, poseArea.height / (pose === 'cheer' ? 1.22 : 1)));
  const guidePill = (
    <View style={[styles.guidePill, { paddingHorizontal: k(32), paddingVertical: k(12), borderRadius: k(40), flexShrink: 0 }]}>
      <Text style={[styles.guide, { fontSize: Math.max(16, k(28)), lineHeight: Math.max(24, k(36)) }]}>{guide}</Text>
    </View>
  );
  const ctaGap = Math.min(k(40), scene.height * 0.04);
  const minBottom = Math.min(k(90), scene.height * 0.08);
  // 배경은 활동 화면 전체에 깔리므로 활동 화면 폭과 장면 높이로 책상 줄을 구한다(장면 폭은 1920 안쪽으로 줄 수 있다).
  const activity = useKidViewport();
  const bottomPadding = guideOnDesk && !portrait
    ? guideBottomPadding({
      sceneHeight: scene.height,
      deskY: deskLineY(activity.width, scene.height, k(90)),
      gap: k(20),
      ctaGap,
      buttonHeight,
      minPadding: minBottom,
    })
    : minBottom;
  return (
    <View onLayout={event => setScene(event.nativeEvent.layout)} style={[styles.titleScene, {
      paddingTop: narrow ? Math.max(96, k(180)) : Math.min(k(100), scene.height * 0.09),
      paddingBottom: bottomPadding,
      paddingHorizontal: 16,
    }]}>
      <Text accessibilityRole="header" style={[styles.title, { fontSize: Math.max(20, k(56)), lineHeight: Math.max(28, k(67.2)), paddingHorizontal: Math.min(k(180), scene.width * 0.12) }]}>
        {title}
      </Text>
      <View style={[styles.poseSlot, { paddingTop: Math.min(k(poseTop), scene.height * 0.04), paddingBottom: Math.min(k(16), scene.height * 0.02) }, portrait && { maxHeight: scene.height * (narrow ? 0.5 : 0.56) }]}>
        <View style={styles.poseFit} onLayout={event => setPoseArea(event.nativeEvent.layout)}>
          <View style={{ marginTop: pose === 'cheer' ? poseSize * 0.18 : 0 }}>
            <BuddyPose pose={pose} fittedSize={poseSize} />
          </View>
        </View>
        {/* 세로 화면에서는 안내도 큐돌이와 함께 놓아 책상 위쪽에 남긴다. */}
        {portrait ? guidePill : null}
      </View>
      <View style={[styles.cta, { gap: ctaGap }, portrait && { marginTop: 'auto' }]}>
        {portrait ? null : guidePill}
        <View onLayout={event => setButtonHeight(event.nativeEvent.layout.height)}>
          <KidPillButton label={ctaLabel} tone="purple" arrow onPress={onCta} />
        </View>
      </View>
    </View>
  );
}

/**
 * 02~04: 왼쪽에 큐돌이와 말풍선, 그 옆 마이크, 오른쪽에 표지.
 * 05~07 대화창 뒤에도 같은 장면을 말풍선과 마이크 없이 깐다.
 */
export function TalkScene({
  line,
  mic,
  micHint,
  micDisabled = false,
  onMic,
  coverUrl,
  title,
}: {
  line?: string;
  mic?: 'idle' | 'listening';
  micHint?: string;
  /** 로딩 문구가 떠 있는 동안 마이크를 막는다. */
  micDisabled?: boolean;
  onMic?: () => void;
  coverUrl: string | null;
  title: string | null;
}) {
  const { k } = useKidScale();
  const slot = k(248);
  const compact = useWindowDimensions().width < 900;
  // 세로가 짧은 화면(노트북 브라우저 등)에서 긴 질문이 아래로 넘쳐 스크롤이 생기지 않게, 넘치는 만큼 위 여백을 줄인다.
  // 위 여백은 시안 100까지만 줄이고(말풍선은 홈 버튼보다 오른쪽에서 시작해 겹치지 않는다), 그래도 넘치면 지금처럼 스크롤로 받는다.
  const [viewHeight, setViewHeight] = useState(0);
  const [leftHeight, setLeftHeight] = useState(0);
  const [coverHeight, setCoverHeight] = useState(0);
  const fullTop = k(190);
  const bodyHeight = Math.max(leftHeight, coverHeight) + k(63);
  const top = viewHeight && leftHeight ? Math.max(k(100), Math.min(fullTop, viewHeight - bodyHeight)) : fullTop;
  if (compact) return (
    <ScrollView style={fill} contentContainerStyle={{ paddingTop: 120, paddingHorizontal: 20, paddingBottom: 150, gap: 18, alignItems: 'center' }}>
      {title ? <Text style={{ fontSize: 20, lineHeight: 28, fontWeight: '800', color: kidColor.neutral900, textAlign: 'center' }}>{title}</Text> : null}
      {coverUrl ? <Image source={{ uri: coverUrl }} accessibilityLabel={title ? `${title} 표지 그림` : '표지 그림'} resizeMode="cover"
        style={{ width: 170, height: 210, borderRadius: 16 }} /> : null}
      {line ? <View style={{ width: '100%', borderWidth: 3, borderColor: kidColor.purple500, borderRadius: 22, backgroundColor: kidColor.white, padding: 18 }}>
        <Text accessibilityLiveRegion="polite" style={{ fontSize: 19, lineHeight: 29, color: kidColor.neutral900, fontWeight: '700' }}>{line}</Text>
      </View> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 28 }}>
        <Image source={{ uri: asset(POSE.curious.file) }} accessibilityLabel={KID_BUDDY_NAME} resizeMode="contain" style={{ width: 110, height: 120 }} />
        {mic && onMic ? <KidMicButton listening={mic === 'listening'} disabled={micDisabled} onPress={onMic} /> : null}
      </View>
      {mic && micHint ? <Text style={{ fontSize: 16, lineHeight: 24, color: kidColor.neutral900, textAlign: 'center' }}>{micHint}</Text> : null}
    </ScrollView>
  );
  return (
    // 표지 자리(시안 1333:4524 y 190~940)에 맞춘다. 표지 아래 77을 빼면 아래 여백은 63이다.
    <ScrollView
      style={fill}
      onLayout={event => setViewHeight(event.nativeEvent.layout.height)}
      contentContainerStyle={[styles.talkScene, { paddingLeft: k(90), paddingRight: k(221), paddingTop: top, paddingBottom: k(63) }]}
    >
      {/* 긴 질문 말풍선이 표지에 붙지 않게 왼쪽 칸과 표지 사이를 띄운다. 64로는 태블릿에서 40px 남짓이라 붙어 보였다(QA 12-02). */}
      {/* 왼쪽 칸과 표지는 바닥에 붙어 있어서 각자 높이가 곧 차지하는 높이다(여백과 무관). 질문이 짧아지면 여백도 다시 늘어난다. */}
      <View style={[styles.talkLeft, { marginRight: k(150) }]} onLayout={event => setLeftHeight(event.nativeEvent.layout.height)}>
        {line ? (
          <View style={[styles.talkBubble, { marginLeft: k(110), marginBottom: k(-21) }]}>
            <SpeechBubble text={line} tail="left" />
          </View>
        ) : null}
        <View style={styles.talkRow}>
          <BuddyPose pose="curious" />
          {/* 듣는 중 후광(248)이 생겨도 버튼 가운데가 움직이지 않게 자리를 고정한다. */}
          <View style={[styles.micSlot, { width: slot, height: slot, marginLeft: k(-26), marginBottom: k(189) }]}>
            {mic && onMic ? <KidMicButton listening={mic === 'listening'} disabled={micDisabled} onPress={onMic} /> : null}
            {mic && micHint ? (
              <Text style={[styles.micHint, { top: k(220), left: k(-80), right: k(-80), fontSize: k(26), lineHeight: k(39), letterSpacing: k(-0.52) }]}>
                {micHint}
              </Text>
            ) : null}
          </View>
        </View>
      </View>
      <View onLayout={event => setCoverHeight(event.nativeEvent.layout.height)}>
        <CoverCard coverUrl={coverUrl} title={title} />
      </View>
    </ScrollView>
  );
}

/** 08·09: 큐돌이가 가운데 서서 마무리 말을 한다. 버튼이 없어서 화면을 누르면 바로 넘어간다. */
export function ClosingScene({ line, pose, onNext, nextLabel }: { line: string; pose: Pose; onNext: () => void; nextLabel: string }) {
  const { k } = useKidScale();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={nextLabel} onPress={onNext} style={[styles.closingScene, { paddingBottom: k(90) }]}>
      <View style={[styles.closingBubble, { marginBottom: k(-21) }]}>
        <SpeechBubble text={line} tail="center" />
      </View>
      <BuddyPose pose={pose} />
    </Pressable>
  );
}

/** 10번 화면 왼쪽의 작은 반짝이 두 개(시안 자리 그대로). */
export function DoneSparkles() {
  const { k } = useKidScale();
  return (
    <View style={fill} pointerEvents="none">
      <Image source={{ uri: asset('deco-a.svg') }} style={{ position: 'absolute', left: '6.94%', top: '14.79%', width: k(13.53), height: k(13.53) }} />
      <Image source={{ uri: asset('deco-b.svg') }} style={{ position: 'absolute', left: '0.6%', top: '50.64%', width: k(4.2734), height: k(4.2734) }} />
    </View>
  );
}

/** 일시정지 덮개. 이어 하기와 서재로 두 버튼만 둔다. */
export function PauseOverlay({ children }: { children: ReactNode }) {
  const { k } = useKidScale();
  return (
    <View style={[fill, styles.pause, { gap: k(32), padding: k(40) }]} accessibilityViewIsModal>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  bubbleWrap: { alignSelf: 'stretch', maxWidth: '100%', minWidth: 0 },
  bubble: { alignItems: 'center', justifyContent: 'center' },
  bubbleText: { width: '100%', flexShrink: 1, fontWeight: '800', color: kidColor.neutral900 },
  textCenter: { textAlign: 'center' },
  cover: { overflow: 'hidden', flexShrink: 0 },
  // 밝은 표지(헨젤과 그레텔은 하늘이 밝다)에서도 흰 제목이 읽히게 옅은 그림자를 둔다. SLEEP처럼 어두운 표지에선 거의 안 보인다.
  coverTitle: {
    position: 'absolute',
    fontWeight: '800',
    color: kidColor.white,
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.35)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },
  titleScene: { flex: 1, minHeight: 0, alignItems: 'center' },
  title: { flexShrink: 0, fontWeight: '800', color: kidColor.neutral900, textAlign: 'center' },
  poseSlot: { flex: 1, minHeight: 0, width: '100%', alignItems: 'center' },
  poseFit: { flex: 1, minHeight: 0, width: '100%', alignItems: 'center', justifyContent: 'center' },
  cta: { flexShrink: 0, maxWidth: '100%', alignItems: 'center', zIndex: 1 },
  guide: { fontWeight: '700', color: kidColor.neutral900, textAlign: 'center' },
  guidePill: { maxWidth: '100%', backgroundColor: 'rgba(255, 255, 255, 0.85)' },
  talkScene: { flexGrow: 1, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  talkLeft: { flex: 1, minWidth: 0 },
  // 2차 수정안(1333:4517)은 말풍선이 글 길이만큼만 넓다. 긴 질문은 왼쪽 칸 너비에서 줄을 바꾼다.
  talkBubble: { alignSelf: 'flex-start', maxWidth: '100%', minWidth: 0, zIndex: 1 },
  closingBubble: { alignSelf: 'center', zIndex: 1 },
  talkRow: { flexDirection: 'row', alignItems: 'flex-end' },
  micSlot: { alignItems: 'center', justifyContent: 'center' },
  micHint: { position: 'absolute', fontWeight: '700', color: kidColor.neutral900, textAlign: 'center' },
  closingScene: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  pause: kidPauseOverlayStyle,
});
