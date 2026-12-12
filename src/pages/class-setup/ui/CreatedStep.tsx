import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { borderWidth, radius, semanticColors, space, textStyles, webColors as W } from '@/shared/ui';
import { withParticle } from '@/shared/lib';
import type { ClassResponse } from '@/entities/auth';
import { classInviteLink } from '@/features/invite-issue';
import { ClassLinkButton, ClassLinkCard, ClassLinkStage, copyToClipboard, useClassLinkCompact } from '@/widgets/class-link';

const L = semanticColors.light;

const FLOW = [
  { title: '우리 반 아이들 등록', body: '이름 · 보호자 연락처 뒷자리' },
  { title: '보호자 안내 보내기', body: '반 코드와 안내문 복사' },
  { title: '보호자가 아이 고르기', body: '출석표에서 우리 아이 선택' },
] as const;

/** 반 코드를 읽기 쉽게 가운데를 띄운다(HS4827 → HS - 4827). 복사는 원래 코드로 한다. */
export function spacedJoinCode(code: string) {
  const match = /^([A-Z]+)(\d+)$/.exec(code);
  return match ? `${match[1]} - ${match[2]}` : code;
}

/** CLS-01 반이 만들어졌어요 - 반 코드와 이어지는 순서. */
export function CreatedStep({
  classGroup,
  onBack,
  onRegister,
  onLater,
}: {
  classGroup: ClassResponse;
  onBack: () => void;
  onRegister: () => void;
  onLater: () => void;
}) {
  const compact = useClassLinkCompact();
  const [notice, setNotice] = useState<string | null>(null);
  const code = classGroup.archivedAt ? null : classGroup.joinCode;

  async function copy(value: string, what: string) {
    const ok = await copyToClipboard(value);
    setNotice(ok ? `${what} 복사했어요.` : `${what} 복사하지 못했어요. 길게 눌러 직접 복사해 주세요.`);
  }

  return (
    <ClassLinkStage
      title={`${withParticle(classGroup.name, '이/가')} 만들어졌어요!`}
      subtitle="아래 반 코드로 보호자님이 우리 반에 들어올 수 있어요."
      onBack={onBack}
      maxWidth={960}
      footer={
        <>
          <ClassLinkButton label="아이들 등록하기 →" onPress={onRegister} />
          <ClassLinkButton label="나중에 할게요" variant="secondary" onPress={onLater} />
        </>
      }
    >
      <ClassLinkCard style={!compact && styles.cardWide}>
        <View style={[styles.codeBlock, !compact && styles.codeBlockWide]}>
          <Text style={[styles.codeCaption, !compact && styles.codeCaptionWide]}>{`${classGroup.name} 반 코드`}</Text>
          <View
            style={[styles.codeBox, !compact && styles.codeBoxWide]}
            accessible
            accessibilityLabel={code ? `반 코드 ${code.split('').join(' ')}` : '반 코드 없음'}
          >
            <Text style={[styles.code, compact ? styles.codeCompact : styles.codeWide]} selectable>
              {code ? spacedJoinCode(code) : '-'}
            </Text>
          </View>
          {code ? (
            <View style={styles.copyRow}>
              <ClassLinkButton label="코드 복사하기" variant="secondary" onPress={() => void copy(code, '반 코드를')} />
              <ClassLinkButton label="안내 링크 복사" variant="secondary" onPress={() => void copy(classInviteLink(code), '안내 링크를')} />
            </View>
          ) : (
            <Text style={styles.muted}>지난 반이라 반 코드가 없어요.</Text>
          )}
          {notice ? (
            <Text accessibilityLiveRegion="polite" style={styles.muted}>
              {notice}
            </Text>
          ) : null}
        </View>
        <View style={[styles.divider, !compact && styles.dividerWide]} />
        <Text accessibilityRole="header" style={[styles.flowTitle, !compact && styles.flowTitleWide]}>
          이렇게 이어져요
        </Text>
        <View style={[styles.flow, !compact && styles.flowWide]}>
          {FLOW.map((item, index) => (
            <View
              key={item.title}
              style={[
                styles.flowItem,
                index === 0 && styles.flowItemActive,
                !compact && styles.flowItemWide,
                !compact && (index === 0 ? styles.flowItemWideActive : styles.flowItemWideIdle),
              ]}
            >
              <View style={[styles.flowBadge, !compact && styles.flowBadgeWide, index === 0 && styles.flowBadgeActive]}>
                <Text style={[styles.flowBadgeLabel, !compact && styles.flowBadgeLabelWide, index === 0 && styles.flowBadgeLabelActive]}>
                  {index + 1}
                </Text>
              </View>
              <Text style={[styles.flowItemTitle, !compact && styles.flowItemTitleWide]}>{item.title}</Text>
              <Text style={[styles.flowItemBody, !compact && styles.flowItemBodyWide]}>{item.body}</Text>
            </View>
          ))}
        </View>
      </ClassLinkCard>
    </ClassLinkStage>
  );
}

const styles = StyleSheet.create({
  codeBlock: { alignItems: 'center', gap: space[16] },
  codeCaption: { ...textStyles.desktop.bodyLarge, color: L.text.secondary },
  codeBox: {
    minWidth: 320,
    paddingHorizontal: space[48],
    paddingVertical: space[16],
    borderRadius: radius[24],
    borderWidth: borderWidth[2],
    borderColor: L.border.brandSubtle,
    backgroundColor: L.bg.brandSubtle,
    alignItems: 'center',
  },
  code: { ...textStyles.desktop.display, color: L.text.interactive.selected, letterSpacing: 2 },
  codeCompact: { ...textStyles.desktop.heading1 },
  copyRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space[16] },
  muted: { ...textStyles.desktop.bodySmall, color: L.text.tertiary, textAlign: 'center' },
  divider: { height: 1, backgroundColor: L.border.secondary },
  flowTitle: { ...textStyles.desktop.bodyLarge, fontWeight: '700', color: L.text.primary },
  flow: { flexDirection: 'row', flexWrap: 'wrap', gap: space[16] },
  flowItem: {
    flexGrow: 1,
    flexBasis: 200,
    padding: space[20],
    gap: space[8],
    borderRadius: radius[24],
    borderWidth: borderWidth[2],
    borderColor: L.border.secondary,
    backgroundColor: L.bg.secondary,
  },
  flowItemActive: { borderColor: L.border.interactive.primary.default, backgroundColor: L.bg.brandSubtle },
  flowBadge: {
    width: space[32],
    height: space[32],
    borderRadius: radius.rounded,
    backgroundColor: L.bg.tertiary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flowBadgeActive: { backgroundColor: L.bg.brand },
  flowBadgeLabel: { ...textStyles.desktop.bodySmall, fontWeight: '700', color: L.text.secondary },
  flowBadgeLabelActive: { color: L.text.inverse },
  flowItemTitle: { ...textStyles.desktop.bodyLarge, fontWeight: '700', color: L.text.primary },
  flowItemBody: { ...textStyles.desktop.bodySmall, color: L.text.tertiary },
  // 넓은 화면(시안 CLS-01): 카드 안 간격 28로 고르게, 코드 상자 384 폭.
  cardWide: { gap: 28 },
  codeBlockWide: { gap: 28 },
  codeCaptionWide: { fontSize: 20, lineHeight: 30, fontWeight: '700', color: W.neutral700 },
  codeBoxWide: {
    minWidth: 384,
    paddingHorizontal: 68,
    paddingVertical: space[20],
    borderRadius: radius[32],
    borderColor: W.purple100,
    backgroundColor: W.purple50,
  },
  codeWide: { fontSize: 52, lineHeight: 64, fontWeight: '700', color: W.purple600, letterSpacing: 0 },
  dividerWide: { height: 1.2, backgroundColor: W.neutral200 },
  flowTitleWide: { fontSize: 20, lineHeight: 30, fontWeight: '700', color: W.neutral900 },
  flowWide: { flexWrap: 'nowrap', alignItems: 'flex-start' },
  flowItemWide: { flex: 1, flexBasis: 0, padding: space[24], gap: space[4], borderRadius: radius[32] },
  flowItemWideActive: { backgroundColor: W.purple50, borderColor: W.purple500, borderWidth: borderWidth[2] },
  flowItemWideIdle: { backgroundColor: W.neutral50, borderColor: W.neutral200, borderWidth: borderWidth[1] },
  flowBadgeWide: { width: 33.6, height: 33.6, backgroundColor: W.neutral200 },
  flowBadgeLabelWide: { fontSize: 17, lineHeight: 26, color: W.neutral700 },
  flowItemTitleWide: { fontSize: 20, lineHeight: 30, fontWeight: '700', color: W.neutral900 },
  flowItemBodyWide: { fontSize: 17, lineHeight: 26, color: W.neutral700 },
});
