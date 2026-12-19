import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Image, Platform, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { KID_BUDDY_NAME, KidBuddyImage, KidIcon, KidScope, focusBackdropStyle, kidColor, kidModalSurface, modalBackdropStyle, useKidScale } from '@/shared/ui';

import { questionCardFontSize } from '../lib/balance-lines';
import { scaledText, useReaderTextScale } from '../lib/reader-text-scale';

/**
 * 큐돌이와 이야기하는 화면(피그마 「수정안」 독서 중 1184:3807 질문 카드 · 1184:3926 대화창 · 1184:3961 듣는 중).
 * 삽화를 25% 어둡게 덮고 그 위에 카드나 대화창을 올린다. 상단 바는 OneStoryPage가 뒤에 그대로 그린다.
 * - BuddyOverlay: 어두운 바탕과 가운데 정렬.
 * - BuddyQuestionCard: 큐돌이 그림 + 한 줄 말. 아직 아이가 말하기 전에 쓴다. 아래 버튼은 children으로 받는다.
 * - BuddyChatWindow: 머리(큐돌이랑 이야기 중) · 말풍선 목록 · 아래 버튼 줄.
 *
 * 질문 초대는 낭독이 끝나면 화면이 천천히 어두워지고(fadeIn) 카드가 떠오른다. 카드 속 큐돌이는 반짝이지 않는다.
 * 움직임은 react-native-web의 CSS 키프레임이라 웹에서만 돌고, 동작 줄이기 설정이면 global.css가 멈춘다.
 */

const fill = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;

/**
 * dimSettled면 바로 앞 화면(질문 초대 직전 큐돌이 버튼)이 이미 어둡게 덮어 둔 것이라 바탕은 다시 밝아졌다 어두워지지 않는다.
 * focus면 큐돌이가 먼저 묻는 질문이라 25% 대신 50%로 덮는다(피그마 2580:2839 개입 02~03).
 * aside는 카드 등장 움직임 밖에 그린다. 앞 화면에서 이미 떠 있던 큐돌이 버튼이 다시 깜빡이지 않게 한다.
 */
export function BuddyOverlay({
  children,
  label,
  fadeIn = false,
  dimSettled = false,
  focus = false,
  aside,
}: {
  children: ReactNode;
  label: string;
  fadeIn?: boolean;
  dimSettled?: boolean;
  focus?: boolean;
  aside?: ReactNode;
}) {
  return (
    <KidScope style={styles.root} accessibilityLabel={label}>
      <View style={[styles.dim, focus && styles.focusDim, fadeIn && !dimSettled && webMotion.dimIn]} pointerEvents="none" />
      {fadeIn ? (
        <View style={[fill, webMotion.cardIn]} pointerEvents="box-none">
          {children}
        </View>
      ) : (
        children
      )}
      {aside}
    </KidScope>
  );
}

/** 큐돌이 그림. imageUri가 있으면 다른 몸짓(예: 궁금해하는 큐돌이)을 쓴다. */
function BuddyPicture({ size, imageUri }: { size: number; imageUri?: string }) {
  if (!imageUri) return <KidBuddyImage size={size} />;
  return <Image source={{ uri: imageUri }} style={{ width: size, height: size }} resizeMode="contain" accessibilityLabel={KID_BUDDY_NAME} />;
}

/** 질문 카드(868 너비, 보라 테두리 6, 화면 위에서 220). actions는 카드 아래 버튼 줄이다. */
export function BuddyQuestionCard({
  eyebrow,
  text,
  dim = false,
  wide = false,
  buddyImageUri,
  actions,
  footer,
  footerBottom = 60,
}: {
  /** 카드 맨 위 작은 보라 글씨. 큐돌이가 먼저 묻는 질문에는 없다. */
  eyebrow?: string;
  text: string;
  dim?: boolean;
  /** 큐돌이가 먼저 묻는 질문 카드(1102 너비, 2차 수정안 1333:3724). 기본은 아이가 묻는 카드(868). */
  wide?: boolean;
  /** 카드 속 큐돌이 몸짓. 없으면 기본 큐돌이. */
  buddyImageUri?: string;
  actions?: ReactNode;
  /** 화면 아래 가운데(자막 자리)에 놓는 것 - 큰 마이크. */
  footer?: ReactNode;
  /** footer 아래 여백(1920 기준). 듣는 중 마이크는 107, 마이크와 안내 글은 90이다. */
  footerBottom?: number;
}) {
  const { k, border } = useKidScale();
  const { width } = useWindowDimensions();
  const textScale = useReaderTextScale();
  const cardWidth = Math.min(k(wide ? 1102 : 868), width - 32);
  const stacked = cardWidth < 420;
  // 큐돌이가 묻는 넓은 카드는 balanceQuestionLines가 줄을 나눈 대로 보이게, 긴 줄이 있으면 글자를 조금 줄인다(QA 12-18).
  const fontSize = wide ? questionCardFontSize(text) : 44;
  const textStyle = { fontSize: k(fontSize), lineHeight: k(fontSize * 1.5), letterSpacing: k(-fontSize / 50) };

  return (
    <ScrollView
      style={fill}
      contentContainerStyle={[styles.cardLayer, { paddingTop: k(220), paddingBottom: Math.max(24, k(footer ? footerBottom : 60)), gap: Math.max(20, k(56)) }]}
      keyboardShouldPersistTaps="handled"
    >
      <View
        style={[
          styles.card,
          {
            width: cardWidth,
            ...kidModalSurface(k, border),
            paddingHorizontal: k(56),
            paddingVertical: k(44),
            gap: k(12),
          },
          dim && styles.dimmed,
        ]}
      >
        {eyebrow ? (
          <Text style={[styles.eyebrow, { fontSize: k(26), lineHeight: k(39), letterSpacing: k(-0.52) }]}>{eyebrow}</Text>
        ) : null}
        <View style={[styles.cardBody, { gap: k(32) }, stacked && styles.cardBodyStacked]}>
          <BuddyPicture size={k(240)} imageUri={buddyImageUri} />
          <Text style={[styles.cardText, !stacked && styles.cardTextFill, textStyle, scaledText(textStyle, textScale)]} accessibilityLiveRegion="polite">
            {text}
          </Text>
        </View>
      </View>
      {actions ? <View style={[styles.actions, { gap: k(58) }]}>{actions}</View> : null}
      {footer ? <View style={styles.cardFooter}>{footer}</View> : null}
    </ScrollView>
  );
}

export type BuddyMessage = {
  key: string;
  role: 'buddy' | 'me';
  text: string;
  /** 아직 받아 적는 중인 말 - 점선 말풍선과 "듣고 있어요…" 꼬리표. */
  pendingLabel?: string;
  /** 큐돌이가 생각하는 중 - 점 세 개. */
  thinking?: boolean;
  /** 지난 말 - 흐리게 그린다(다시 말해 달라는 말이 맨 아래에 올 때, 1333:4073). */
  faded?: boolean;
};

function Avatar({ role }: { role: BuddyMessage['role'] }) {
  const { k, border } = useKidScale();
  const size = k(56);
  return (
    <View
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: border(3),
          backgroundColor: role === 'me' ? kidColor.purple100 : kidColor.purple50,
        },
      ]}
    >
      {role === 'me' ? <KidIcon name="avatar-me" size={k(31)} /> : <KidBuddyImage size={k(61.6)} />}
    </View>
  );
}

function Bubble({ message }: { message: BuddyMessage }) {
  const { k, border } = useKidScale();
  const textScale = useReaderTextScale();
  const me = message.role === 'me';
  const pending = Boolean(message.pendingLabel);
  const textStyle = { fontSize: k(36), lineHeight: k(52), letterSpacing: k(-0.72) };
  const big = k(32);
  const small = k(8);
  return (
    <View style={[styles.messageRow, { gap: k(16) }, me && styles.messageRowMe, message.faded && styles.faded]}>
      {me ? null : <Avatar role="buddy" />}
      <View
        style={[
          styles.bubble,
          {
            borderWidth: border(3),
            paddingHorizontal: k(28),
            paddingVertical: k(20),
            gap: k(8),
            borderTopLeftRadius: big,
            borderTopRightRadius: big,
            borderBottomLeftRadius: me ? big : small,
            borderBottomRightRadius: me ? small : big,
            backgroundColor: me ? (pending ? kidColor.purple50 : kidColor.purple100) : kidColor.white,
            borderColor: me ? kidColor.purple300 : kidColor.neutral200,
            borderStyle: pending ? 'dashed' : 'solid',
          },
        ]}
      >
        {message.pendingLabel ? (
          <Text style={[styles.pendingLabel, { fontSize: k(24), lineHeight: k(35), letterSpacing: k(-0.48) }]}>{message.pendingLabel}</Text>
        ) : null}
        {message.thinking ? (
          <Image
            source={{ uri: `${import.meta.env.BASE_URL}player/thinking-dots.svg` }}
            style={{ width: k(84), height: k(36) }}
            resizeMode="contain"
            accessibilityLabel={`${KID_BUDDY_NAME}가 생각하는 중`}
          />
        ) : message.text ? (
          <Text style={[styles.bubbleText, textStyle, scaledText(textStyle, textScale), pending && styles.bubbleTextPending]}>
            {message.text}
          </Text>
        ) : null}
      </View>
      {me ? <Avatar role="me" /> : null}
    </View>
  );
}

/** 대화창(1340×770, 보라 테두리 6). 말풍선은 아래부터 쌓이고 새 말이 오면 맨 아래로 내려간다. */
export function BuddyChatWindow({
  subtitle,
  messages,
  headerActions,
  extras,
  footer,
}: {
  subtitle: string;
  messages: BuddyMessage[];
  /** 머리 오른쪽 작은 버튼(글로 쓰기 · 도와줘). */
  headerActions?: ReactNode;
  /** 말풍선 아래에 붙는 단계 버튼·오류 줄. */
  extras?: ReactNode;
  footer: ReactNode;
}) {
  const { k, border } = useKidScale();
  const { width, height } = useWindowDimensions();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const windowWidth = Math.min(k(1340), width - 32);
  const windowHeight = Math.min(height - 32, Math.max(k(770), 420));
  const avatar = k(72);
  const [headerHeight, setHeaderHeight] = useState(0);

  return (
    <View style={styles.windowLayer} pointerEvents="box-none">
      <View
        style={[
          styles.window,
          {
            width: windowWidth,
            height: windowHeight,
            ...kidModalSurface(k, border),
          },
        ]}
      >
        <View
          style={[styles.header, { gap: k(20), paddingHorizontal: k(40), paddingVertical: k(22) }]}
          onLayout={(event) => setHeaderHeight(event.nativeEvent.layout.height)}
        >
          <View style={[styles.avatar, { width: avatar, height: avatar, borderRadius: avatar / 2, borderWidth: border(3), backgroundColor: kidColor.purple50 }]}>
            <KidBuddyImage size={k(79.2)} />
          </View>
          <View style={[styles.headerTitle, { gap: k(2) }]}>
            <Text style={[styles.title, { fontSize: k(30), lineHeight: k(43.5), letterSpacing: k(-0.6) }]}>{KID_BUDDY_NAME}랑 이야기 중</Text>
            <Text style={[styles.subtitle, { fontSize: k(24), lineHeight: k(34.8), letterSpacing: k(-0.48) }]} numberOfLines={1}>
              {subtitle}
            </Text>
          </View>
          {headerActions ? <View style={[styles.headerActions, { gap: k(12) }]}>{headerActions}</View> : null}
        </View>

        <ScrollView
          ref={scrollRef}
          style={styles.messages}
          contentContainerStyle={[styles.messagesContent, { paddingHorizontal: k(40), paddingVertical: k(28), gap: k(20) }]}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {messages.map((message) => (
            <Bubble key={message.key} message={message} />
          ))}
          {extras}
        </ScrollView>
        {/* 위쪽 흐림(1333:3935). 위로 밀려 올라간 말풍선이 머리 아래에서 부드럽게 사라진다. */}
        <View pointerEvents="none" style={[styles.topFade, { top: headerHeight, height: k(120) }, webMotion.topFade]} />

        <View style={[styles.footer, { minHeight: k(152), gap: k(48), paddingHorizontal: k(40), paddingVertical: k(12), borderTopWidth: border(3) }]}>
          {footer}
        </View>
      </View>
    </View>
  );
}

const webOnly = (style: object): object => (Platform.OS === 'web' ? style : {});

/**
 * 질문 초대 움직임(CSS 키프레임). fill-mode backwards라 지연 동안은 시작 모습, 끝나면 원래 스타일로 돌아간다.
 * react-native-web은 StyleSheet.create를 거친 스타일만 키프레임을 CSS로 만든다(인라인 객체는 버린다).
 */
const webMotion = StyleSheet.create({
  dimIn: webOnly({
    animationKeyframes: [{ from: { opacity: 0 }, to: { opacity: 1 } }],
    animationDuration: '700ms',
    animationTimingFunction: 'ease-out',
  }),
  cardIn: webOnly({
    animationKeyframes: [{ from: { opacity: 0, transform: [{ scale: 0.96 }] }, to: { opacity: 1, transform: [{ scale: 1 }] } }],
    animationDuration: '400ms',
    animationDelay: '450ms',
    animationFillMode: 'backwards',
    animationTimingFunction: 'ease-out',
  }),
  topFade: webOnly({ backgroundImage: `linear-gradient(to bottom, ${kidColor.white}, rgba(255, 255, 255, 0))` }),
} as Record<'dimIn' | 'cardIn' | 'topFade', object>);

const styles = StyleSheet.create({
  root: { ...fill, zIndex: 40 },
  dim: { ...fill, ...modalBackdropStyle },
  focusDim: focusBackdropStyle,
  dimmed: { opacity: 0.7 },
  cardLayer: { flexGrow: 1, alignItems: 'center' },
  card: { flexShrink: 0, alignItems: 'center' },
  eyebrow: { fontWeight: '700', color: kidColor.purple500, textAlign: 'center' },
  cardBody: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center' },
  cardBodyStacked: { flexDirection: 'column' },
  cardTextFill: { flex: 1 },
  cardText: { flexShrink: 1, minWidth: 0, fontWeight: '800', color: kidColor.neutral900, textAlign: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center' },
  cardFooter: { flexShrink: 0, marginTop: 'auto', alignItems: 'center' },
  windowLayer: { ...fill, alignItems: 'center', justifyContent: 'center' },
  window: { overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', backgroundColor: kidColor.purple50 },
  headerTitle: { flex: 1 },
  headerActions: { flexDirection: 'row', alignItems: 'center' },
  title: { fontWeight: '800', color: kidColor.neutral900 },
  subtitle: { fontWeight: '700', color: kidColor.neutral700 },
  avatar: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderColor: kidColor.purple200 },
  messages: { flex: 1 },
  messagesContent: { flexGrow: 1, justifyContent: 'flex-end' },
  messageRow: { flexDirection: 'row', alignItems: 'flex-end' },
  messageRowMe: { justifyContent: 'flex-end' },
  faded: { opacity: 0.5 },
  topFade: { position: 'absolute', left: 0, right: 0 },
  bubble: { flexShrink: 1 },
  bubbleText: { fontWeight: '700', color: kidColor.neutral900 },
  bubbleTextPending: { color: kidColor.neutral700 },
  pendingLabel: { fontWeight: '700', color: kidColor.purple500 },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: kidColor.white,
    borderTopColor: kidColor.neutral200,
  },
});
