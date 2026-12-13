import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { Icon } from '@/shared/ui';

import { RP, RT } from './report-palette';

/**
 * 리포트 사이드바 마지막 상자 - 체험 안내(TR-06 "이 리포트는 체험 기록이에요")와
 * 보관 안내(PAR-11 "독서 기록에 보관했어요")가 같은 틀을 쓴다.
 * 체험 안내는 05 수정안(2095:964)에서 보라 바탕(tone="brand")으로 바뀌었다.
 */
export function ReportSideBox({ title, body, saved, tone = 'default', children }: {
  title: string;
  body?: string | null;
  saved?: boolean;
  tone?: 'default' | 'brand';
  children?: ReactNode;
}) {
  const brand = tone === 'brand';
  return (
    <View style={[styles.box, brand && styles.boxBrand]}>
      <View style={styles.titleRow}>
        {saved ? (
          <View style={styles.check}>
            <Icon name="check" size={14} color={RP.white} />
          </View>
        ) : null}
        <Text style={[styles.title, brand && styles.titleBrand]} accessibilityRole="header">{title}</Text>
      </View>
      {body ? <Text style={[styles.body, brand && styles.bodyBrand]}>{body}</Text> : null}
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

/** primary·outline은 흰 상자용, white·outlineWhite는 보라 상자(tone="brand")용. */
export function ReportSideButton({ label, onPress, kind = 'primary', icon }: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'outline' | 'white' | 'outlineWhite';
  icon?: 'back' | 'replay' | 'report';
}) {
  const box = { primary: styles.buttonPrimary, outline: styles.buttonOutline, white: styles.buttonWhite, outlineWhite: styles.buttonOutlineWhite }[kind];
  const color = kind === 'primary' || kind === 'outlineWhite' ? RP.white : kind === 'white' ? RP.purple600 : RP.purple500;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.button, box, pressed && styles.pressed]}
    >
      {icon ? <Icon name={icon} size={16} color={color} /> : null}
      <Text style={[styles.buttonText, { color }]}>{label}</Text>
    </Pressable>
  );
}

/** 저장될 기록 칩 - "+ 독서 리포트 1개"처럼 가입하면 옮겨질 것을 보여 준다(보라 상자 안). */
export function ReportSideChips({ labels }: { labels: string[] }) {
  if (labels.length === 0) return null;
  return (
    <View style={styles.chips}>
      {labels.map((label) => (
        <View key={label} style={styles.chip}>
          <Text style={styles.chipText}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

export function ReportSideLinks({ links, tone = 'default' }: { links: { label: string; onPress: () => void; strong?: boolean }[]; tone?: 'default' | 'brand' }) {
  const brand = tone === 'brand';
  return (
    <View style={styles.links}>
      {links.map((link) => (
        <Pressable key={link.label} accessibilityRole="button" onPress={link.onPress} hitSlop={6} style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
          <Text style={[styles.linkText, link.strong && styles.linkStrong, brand && (link.strong ? styles.linkBrandStrong : styles.linkBrand)]}>{link.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: RP.purple50, borderRadius: 32, padding: 24, gap: 14 },
  boxBrand: { backgroundColor: RP.purple500, paddingTop: 28, gap: 16 },
  titleBrand: { color: RP.white },
  bodyBrand: { color: RP.purple100 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { backgroundColor: RP.white, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6 },
  chipText: { ...RT.bodyS, color: RP.purple600 },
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
  buttonWhite: { backgroundColor: RP.white, borderWidth: 2, borderColor: RP.white, boxShadow: '0 8px 20px rgba(46,20,115,0.25)' } as ViewStyle,
  buttonOutlineWhite: { borderWidth: 2, borderColor: RP.white },
  buttonText: { ...RT.bodyS },
  links: { flexDirection: 'row', justifyContent: 'center', gap: 20, paddingTop: 2 },
  link: { minHeight: 32, justifyContent: 'center' },
  linkText: { ...RT.bodySRegular, fontSize: 15, color: RP.neutral500 },
  linkStrong: { color: RP.purple500, fontWeight: '700' },
  linkBrand: { color: RP.purple200, fontWeight: '700' },
  linkBrandStrong: { color: RP.white },
  pressed: { opacity: 0.85 },
});
