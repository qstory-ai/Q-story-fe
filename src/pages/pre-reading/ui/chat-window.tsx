import { useRef, type ComponentRef, type ReactNode } from 'react';
import { Image, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { KID_BUDDY_NAME, KidBuddyImage, KidIcon, kidAsset, kidColor, useKidScale } from '@/shared/ui';

import type { PreReadingMessage } from '../model/flow';

/**
 * 큐돌이 대화창(피그마 독서 전05~07, 1189:2308). 독서 중 대화창과 같은 모양을 이 페이지 안에 작게 다시 만들었다.
 * 장면을 25% 어둡게 덮고 가운데에 1340×770 창을 올린다.
 */

const fill = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;

function Avatar({ role, size }: { role: PreReadingMessage['role']; size: number }) {
  const { k, border } = useKidScale();
  const box = k(size);
  return (
    <View
      style={[
        styles.avatar,
        { width: box, height: box, borderRadius: box / 2, borderWidth: border(3), backgroundColor: role === 'me' ? kidColor.purple100 : kidColor.purple50 },
      ]}
    >
      {role === 'me' ? <KidIcon name="avatar-me" size={k(31)} /> : <KidBuddyImage size={k(size * 1.1)} />}
    </View>
  );
}

function Bubble({ message }: { message: PreReadingMessage }) {
  const { k, border } = useKidScale();
  const me = message.role === 'me';
  const big = k(32);
  const small = k(8);
  return (
    <View style={[styles.messageRow, { gap: k(16) }, me && styles.messageRowMe]}>
      {me ? null : <Avatar role="buddy" size={56} />}
      <View
        style={[
          styles.bubble,
          {
            borderWidth: border(3),
            paddingHorizontal: k(28),
            paddingVertical: k(20),
            borderTopLeftRadius: big,
            borderTopRightRadius: big,
            borderBottomLeftRadius: me ? big : small,
            borderBottomRightRadius: me ? small : big,
            backgroundColor: me ? (message.pending ? kidColor.purple50 : kidColor.purple100) : kidColor.white,
            borderColor: me ? kidColor.purple300 : kidColor.neutral200,
            borderStyle: message.pending ? 'dashed' : 'solid',
          },
        ]}
      >
        {message.thinking ? (
          <Image
            source={{ uri: kidAsset('pre-reading/thinking-dots.svg') }}
            style={{ width: k(68), height: k(16) }}
            accessibilityLabel={`${KID_BUDDY_NAME}가 생각하는 중`}
          />
        ) : (
          <Text style={[styles.bubbleText, { fontSize: Math.max(16, k(36)), lineHeight: Math.max(24, k(52.2)), letterSpacing: k(-0.72) }]}>{message.text}</Text>
        )}
      </View>
      {me ? <Avatar role="me" size={56} /> : null}
    </View>
  );
}

export function ChatWindow({ subtitle, messages, footer }: { subtitle: string; messages: PreReadingMessage[]; footer: ReactNode }) {
  const { k, border } = useKidScale();
  const { width, height } = useWindowDimensions();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const windowWidth = Math.min(Math.max(k(1340), 560), width - 32);
  const windowHeight = Math.min(Math.max(k(770), 600), height - 32);

  return (
    <View style={[fill, styles.layer]} pointerEvents="box-none">
      <View style={[fill, styles.dim]} pointerEvents="none" />
      <View
        style={[
          styles.window,
          { width: windowWidth, height: windowHeight, borderRadius: k(48), borderWidth: border(6), boxShadow: `0px ${k(10)}px 0px ${kidColor.hardShadow}` } as never,
        ]}
      >
        <View style={[styles.header, { gap: Math.max(12, k(20)), paddingHorizontal: Math.max(16, k(40)), paddingVertical: Math.max(12, k(22)) }]}>
          <Avatar role="buddy" size={72} />
          <View style={[styles.headerTitle, { gap: k(2) }]}>
            <Text style={[styles.title, { fontSize: Math.max(18, k(30)), lineHeight: Math.max(27, k(43.5)), letterSpacing: k(-0.6) }]}>{KID_BUDDY_NAME}랑 이야기 중</Text>
            <Text style={[styles.subtitle, { fontSize: Math.max(14, k(24)), lineHeight: Math.max(21, k(34.8)), letterSpacing: k(-0.48) }]} numberOfLines={1}>
              {subtitle}
            </Text>
          </View>
        </View>

        <ScrollView
          ref={scrollRef}
          style={styles.messages}
          contentContainerStyle={[styles.messagesContent, { paddingHorizontal: k(40), paddingVertical: k(28), gap: k(20) }]}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
          showsVerticalScrollIndicator={false}
          accessibilityLiveRegion="polite"
        >
          {messages.map((message) => (
            <Bubble key={message.key} message={message} />
          ))}
        </ScrollView>

        <View style={[styles.footer, { minHeight: k(152), paddingHorizontal: Math.max(16, k(40)), paddingVertical: Math.max(12, k(12)), borderTopWidth: border(3) }]}>
          {footer}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { zIndex: 40, alignItems: 'center', justifyContent: 'center' },
  dim: { backgroundColor: 'rgba(39, 34, 45, 0.25)' },
  window: { overflow: 'hidden', backgroundColor: kidColor.white, borderColor: kidColor.purple500 },
  header: { flexDirection: 'row', alignItems: 'center', backgroundColor: kidColor.purple50 },
  headerTitle: { flex: 1 },
  title: { fontWeight: '800', color: kidColor.neutral900 },
  subtitle: { fontWeight: '700', color: kidColor.neutral700 },
  avatar: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderColor: kidColor.purple200, flexShrink: 0 },
  messages: { flex: 1 },
  messagesContent: { flexGrow: 1, justifyContent: 'flex-end' },
  messageRow: { flexDirection: 'row', alignItems: 'flex-end' },
  messageRowMe: { justifyContent: 'flex-end' },
  bubble: { flexShrink: 1 },
  bubbleText: { fontWeight: '700', color: kidColor.neutral900 },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: kidColor.white,
    borderTopColor: kidColor.neutral200,
  },
});
