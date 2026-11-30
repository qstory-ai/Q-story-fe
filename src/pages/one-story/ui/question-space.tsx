import { useRef, type ComponentRef, type ReactNode } from 'react';
import { Image, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { KID_BUDDY_NAME, KidBuddyImage, KidIcon, KidScope, kidColor, useKidScale } from '@/shared/ui';

import { scaledText, useReaderTextScale } from '../lib/reader-text-scale';

/**
 * 큐돌이와 이야기하는 화면(피그마 「수정안」 독서 중 1184:3807 질문 카드 · 1184:3926 대화창 · 1184:3961 듣는 중).
 * 삽화를 25% 어둡게 덮고 그 위에 카드나 대화창을 올린다. 상단 바는 OneStoryPage가 뒤에 그대로 그린다.
 * - BuddyOverlay: 어두운 바탕과 가운데 정렬.
 * - BuddyQuestionCard: 큐돌이 그림 + 한 줄 말. 아직 아이가 말하기 전에 쓴다. 아래 버튼은 children으로 받는다.
 * - BuddyChatWindow: 머리(큐돌이랑 이야기 중) · 말풍선 목록 · 아래 버튼 줄.
 */

const fill = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;

export function BuddyOverlay({ children, label }: { children: ReactNode; label: string }) {
  return (
    <KidScope style={styles.root} accessibilityLabel={label}>
      <View style={styles.dim} pointerEvents="none" />
      {children}
    </KidScope>
  );
}

/** 질문 카드(868 너비, 보라 테두리 6, 화면 위에서 220). actions는 카드 아래 버튼 줄이다. */
export function BuddyQuestionCard({
  eyebrow,
  text,
  dim = false,
  actions,
  footer,
}: {
  /** 카드 맨 위 작은 보라 글씨. 큐돌이가 먼저 묻는 질문에는 없다. */
  eyebrow?: string;
  text: string;
  dim?: boolean;
  actions?: ReactNode;
  /** 화면 아래 가운데(자막 자리)에 놓는 것 - 큰 마이크. */
  footer?: ReactNode;
}) {
  const { k, border } = useKidScale();
  const { width } = useWindowDimensions();
  const textScale = useReaderTextScale();
  const cardWidth = Math.min(k(868), width - 32);
  const stacked = cardWidth < 420;
  const textStyle = { fontSize: k(44), lineHeight: k(66), letterSpacing: k(-0.88) };

  return (
    <View style={[styles.cardLayer, { paddingTop: k(220), gap: k(44) }]} pointerEvents="box-none">
      <View
        style={[
          styles.card,
          {
            width: cardWidth,
            borderRadius: k(48),
            borderWidth: border(6),
            paddingHorizontal: k(56),
            paddingVertical: k(44),
            gap: k(12),
            boxShadow: `0px ${k(10)}px 0px ${kidColor.hardShadow}`,
          } as never,
          dim && styles.dimmed,
        ]}
      >
        {eyebrow ? (
          <Text style={[styles.eyebrow, { fontSize: k(26), lineHeight: k(39), letterSpacing: k(-0.52) }]}>{eyebrow}</Text>
        ) : null}
        <View style={[styles.cardBody, { gap: k(32) }, stacked && styles.cardBodyStacked]}>
          <KidBuddyImage size={k(240)} />
          <Text style={[styles.cardText, textStyle, scaledText(textStyle, textScale)]} accessibilityLiveRegion="polite">
            {text}
          </Text>
        </View>
      </View>
      {actions ? <View style={[styles.actions, { gap: k(48) }]}>{actions}</View> : null}
      {footer ? <View style={[styles.cardFooter, { bottom: k(60) }]}>{footer}</View> : null}
    </View>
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
    <View style={[styles.messageRow, { gap: k(16) }, me && styles.messageRowMe]}>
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

  return (
    <View style={styles.windowLayer} pointerEvents="box-none">
      <View
        style={[
          styles.window,
          {
            width: windowWidth,
            height: windowHeight,
            borderRadius: k(48),
            borderWidth: border(6),
            boxShadow: `0px ${k(10)}px 0px ${kidColor.hardShadow}`,
          } as never,
        ]}
      >
        <View style={[styles.header, { gap: k(20), paddingHorizontal: k(40), paddingVertical: k(22) }]}>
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

        <View style={[styles.footer, { minHeight: k(152), gap: k(48), paddingHorizontal: k(40), paddingVertical: k(12), borderTopWidth: border(3) }]}>
          {footer}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...fill, zIndex: 40 },
  dim: { ...fill, backgroundColor: 'rgba(39, 34, 45, 0.25)' },
  dimmed: { opacity: 0.7 },
  cardLayer: { ...fill, alignItems: 'center' },
  card: { alignItems: 'center', backgroundColor: kidColor.white, borderColor: kidColor.purple500 },
  eyebrow: { fontWeight: '700', color: kidColor.purple500, textAlign: 'center' },
  cardBody: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center' },
  cardBodyStacked: { flexDirection: 'column' },
  cardText: { flex: 1, fontWeight: '800', color: kidColor.neutral900, textAlign: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center' },
  cardFooter: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  windowLayer: { ...fill, alignItems: 'center', justifyContent: 'center' },
  window: { overflow: 'hidden', backgroundColor: kidColor.white, borderColor: kidColor.purple500 },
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
