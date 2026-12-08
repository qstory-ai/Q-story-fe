import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/shared/ui';

import { RP, RT } from './report-palette';

/**
 * 리포트 사이드바 마지막 상자 - 체험 안내(TR-06 "이 리포트는 체험 기록이에요")와
 * 보관 안내(PAR-11 "독서 기록에 보관했어요")가 같은 모양을 쓴다.
 */
export function ReportSideBox({ title, body, saved, children }: { title: string; body?: string | null; saved?: boolean; children?: ReactNode }) {
  return (
    <View style={styles.box}>
      <View style={styles.titleRow}>
        {saved ? (
          <View style={styles.check}>
            <Icon name="check" size={14} color={RP.white} />
          </View>
        ) : null}
        <Text style={styles.title} accessibilityRole="header">{title}</Text>
      </View>
      {body ? <Text style={styles.body}>{body}</Text> : null}
      {children}
    </View>
  );
}

/** 상자 안 기록 줄 - "12월 2일 독서 리포트 ✓", "나만의 로봇 설계도 보기 >". */
export function ReportSideItem({ icon, label, action, onPress }: { icon: 'report' | 'sparkles' | 'book'; label: string; action?: string; onPress?: () => void }) {
  const content = (
    <>
      <Icon name={icon} size={16} color={RP.purple500} />
      <Text style={styles.itemLabel} numberOfLines={1}>{label}</Text>
      {action ? <Text style={styles.itemAction}>{action}</Text> : <Icon name="check" size={16} color={RP.green600} />}
    </>
  );
  if (!onPress) return <View style={styles.item}>{content}</View>;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
      {content}
    </Pressable>
  );
}

export function ReportSideButton({ label, onPress, kind = 'primary', icon }: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'outline';
  icon?: 'back' | 'replay' | 'report';
}) {
  const primary = kind === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.button, primary ? styles.buttonPrimary : styles.buttonOutline, pressed && styles.pressed]}
    >
      {icon ? <Icon name={icon} size={16} color={primary ? RP.white : RP.purple500} /> : null}
      <Text style={[styles.buttonText, primary ? styles.buttonTextPrimary : styles.buttonTextOutline]}>{label}</Text>
    </Pressable>
  );
}

export function ReportSideLinks({ links }: { links: { label: string; onPress: () => void; strong?: boolean }[] }) {
  return (
    <View style={styles.links}>
      {links.map((link) => (
        <Pressable key={link.label} accessibilityRole="button" onPress={link.onPress} hitSlop={6} style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
          <Text style={[styles.linkText, link.strong && styles.linkStrong]}>{link.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: RP.purple50, borderRadius: 32, padding: 24, gap: 14 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  check: { width: 22, height: 22, borderRadius: 11, backgroundColor: RP.green600, alignItems: 'center', justifyContent: 'center' },
  title: { ...RT.bodyS, color: RP.neutral900, flexShrink: 1 },
  body: { ...RT.bodySRegular, fontSize: 15, lineHeight: 23, color: RP.neutral700 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: RP.white,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  itemLabel: { ...RT.bodySRegular, fontSize: 15, lineHeight: 22, color: RP.neutral800, flex: 1, minWidth: 0 },
  itemAction: { ...RT.caption, fontWeight: '400', color: RP.purple500 },
  button: {
    minHeight: 56,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 20,
  },
  buttonPrimary: { backgroundColor: RP.purple500 },
  buttonOutline: { backgroundColor: RP.white, borderWidth: 2, borderColor: RP.purple500 },
  buttonText: { ...RT.bodyS },
  buttonTextPrimary: { color: RP.white },
  buttonTextOutline: { color: RP.purple500 },
  links: { flexDirection: 'row', justifyContent: 'center', gap: 20, paddingTop: 2 },
  link: { minHeight: 32, justifyContent: 'center' },
  linkText: { ...RT.bodySRegular, fontSize: 15, color: RP.neutral500 },
  linkStrong: { color: RP.purple500, fontWeight: '700' },
  pressed: { opacity: 0.85 },
});
