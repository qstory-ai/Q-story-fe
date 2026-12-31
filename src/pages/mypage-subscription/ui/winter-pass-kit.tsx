import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { webColors as C } from '@/shared/ui';
import { formatPhone, type MyWinterPass, type WinterShipping } from '@/entities/winter-order';
import { MT, MyButton, useCompact } from '@/widgets/mypage-layout';

/**
 * 모험대 이용권 화면들이 같이 쓰는 조각(시안 MY-19 · 19B · 20 · 20B · 22 · 23 · 25).
 * 이용권 티켓, 이름과 값 줄, 창 아래 두 버튼이다.
 */

// webColors에 없는 시안 색. design-tokens의 primitives와 같은 값이다.
export const SKY_900 = '#184563';
export const ORANGE_50 = '#fff5ef';
export const ORANGE_900 = '#632806';
export const GREEN_900 = '#21543b';
export const PURPLE_300 = '#baa0ec';
export const RED = '#fa5252';

const PASS_CONTENTS = '그림책 4편 · 활동 12회 · 주간 리포트 · 디지털 모험록';
const PREMIUM_CONTENTS = '기본형 전체 + 맞춤 PDF · 실물 모험책 1권';

/** 이용권 티켓. 프리미엄 이용 중은 보라 테두리와 보라 칸, 끝나면 회색 칸이다. */
export function PassTicket({ pass }: { pass: MyWinterPass }) {
  const compact = useCompact();
  const { summary } = pass;
  const ended = summary.state === 'ended';
  const upcoming = summary.state === 'upcoming';
  const premium = pass.order.product === 'PREMIUM' && !ended;
  const rightLine = ended
    ? `${summary.totalDays}일을 모두 마쳤어요`
    : upcoming
      ? `${summary.totalDays}일 이용권`
      : `${summary.totalDays}일 중 ${summary.dayIndex}일째`;
  const panel = ended
    ? { title: '이용 종료', big: `${summary.totalDays}일 완료`, note: '기록은 다시 볼 수 있어요' }
    : upcoming
      ? { title: '이용 전', big: `${summary.totalDays}일`, note: summary.untilLabel }
      : { title: '이용 중', big: `${summary.daysLeft}일 남음`, note: summary.untilLabel };
  const panelText = [ended && styles.panelTextEnded, premium && styles.panelTextPremium];

  return (
    <View style={[styles.ticket, premium && styles.ticketPremium, compact && styles.ticketCompact]}>
      <View style={[styles.ticketInfo, compact && styles.ticketInfoCompact]}>
        <View style={styles.ticketNames}>
          <Text style={styles.cohort}>그림책 모험대 1기</Text>
          <Text style={styles.passName}>{summary.productLabel}</Text>
          <Text style={styles.passContents}>{pass.order.product === 'PREMIUM' ? PREMIUM_CONTENTS : PASS_CONTENTS}</Text>
        </View>
        <View style={styles.period}>
          <View style={styles.periodRow}>
            <Text style={styles.periodRange}>{summary.rangeLabel}</Text>
            <Text style={styles.periodRight}>{rightLine}</Text>
          </View>
          <View style={styles.track}>
            <View style={[styles.fill, ended && styles.fillEnded, premium && styles.fillPremium, { width: `${Math.round(summary.progress * 100)}%` }]} />
          </View>
        </View>
      </View>
      <View style={[styles.panel, ended && styles.panelEnded, premium && styles.panelPremium, compact && styles.panelCompact]}>
        <Text style={[styles.panelTitle, ...panelText]}>{panel.title}</Text>
        <Text style={[styles.panelBig, ...panelText]}>{panel.big}</Text>
        <Text style={[styles.panelNote, ...panelText]}>{panel.note}</Text>
      </View>
      {compact ? null : (
        <>
          <View style={styles.perforation} />
          <View style={[styles.notch, styles.notchTop, premium && styles.notchPremium]} />
          <View style={[styles.notch, styles.notchBottom, premium && styles.notchPremium]} />
        </>
      )}
    </View>
  );
}

export type InfoRow = { label: string; value: ReactNode; tone?: 'default' | 'muted' | 'discount' | 'total' };

/** 이름과 값 줄. 둘째 줄부터 위에 옅은 선이 있다(시안 '내용' 묶음). */
export function InfoRows({ rows }: { rows: InfoRow[] }) {
  const compact = useCompact();
  return (
    <View>
      {rows.map((row, index) => (
        <View key={row.label} style={[styles.row, index > 0 && styles.rowLine, compact && styles.rowCompact]}>
          <Text style={styles.rowLabel}>{row.label}</Text>
          <Text
            style={[
              styles.rowValue,
              row.tone === 'muted' && styles.rowMuted,
              row.tone === 'discount' && styles.rowDiscount,
              row.tone === 'total' && styles.rowTotal,
              compact && styles.rowValueCompact,
            ]}
          >
            {row.value}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** "이아름 보호자 · 010-0000-0000" */
export function shippingWho(shipping: WinterShipping): string {
  return `${shipping.name} · ${formatPhone(shipping.phone)}`;
}

/** "서울 ○○구 ○○로 00, 000동 000호" */
export function shippingAddress(shipping: WinterShipping): string {
  return shipping.addressDetail ? `${shipping.address}, ${shipping.addressDetail}` : shipping.address;
}

/** 창 아래 두 버튼(MY-24 취소·저장, MY-26 닫기·문의 보내기). 좁으면 위아래로 쌓는다. */
export function DialogActions({
  cancelLabel,
  confirmLabel,
  onCancel,
  onConfirm,
  disabled,
  loading,
}: {
  cancelLabel: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  const compact = useCompact();
  return (
    <View style={[styles.dialogActions, compact && styles.dialogActionsStack]}>
      <MyButton label={cancelLabel} variant="secondary" size="md" onPress={onCancel} disabled={loading} style={styles.dialogButton} />
      <MyButton label={confirmLabel} size="md" onPress={onConfirm} disabled={disabled} loading={loading} style={styles.dialogButton} />
    </View>
  );
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <Text style={styles.formError} accessibilityLiveRegion="polite">
      {message}
    </Text>
  );
}

const styles = StyleSheet.create({
  ticket: {
    flexDirection: 'row',
    minHeight: 212,
    borderWidth: 1,
    borderColor: C.neutral300,
    borderRadius: 24,
    backgroundColor: '#ffffff',
    overflow: 'hidden',
  },
  ticketPremium: { borderWidth: 2, borderColor: C.purple500 },
  ticketCompact: { flexDirection: 'column' },
  ticketInfo: { flex: 1, minWidth: 0, justifyContent: 'center', gap: 16, paddingHorizontal: 32, paddingVertical: 28 },
  ticketInfoCompact: { paddingHorizontal: 20, paddingVertical: 20 },
  ticketNames: { gap: 4 },
  cohort: { ...MT.bodySBold, color: C.neutral600 },
  passName: { fontSize: 32, lineHeight: 42, fontWeight: '800', color: C.neutral900 },
  passContents: { ...MT.bodyS, color: C.neutral700 },
  period: { gap: 8 },
  periodRow: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  periodRange: { ...MT.bodySBold, color: C.neutral800 },
  periodRight: { ...MT.bodyS, color: C.neutral700 },
  track: { height: 8, borderRadius: 999, backgroundColor: C.neutral200, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 999, backgroundColor: C.skyblue600 },
  fillEnded: { backgroundColor: C.neutral500 },
  fillPremium: { backgroundColor: C.purple500 },
  panel: { width: 264, alignItems: 'center', justifyContent: 'center', gap: 4, backgroundColor: C.skyblue100, paddingVertical: 20 },
  panelCompact: { width: '100%' },
  panelEnded: { backgroundColor: C.neutral100 },
  panelPremium: { backgroundColor: C.purple500 },
  panelTitle: { ...MT.bodyMBold, color: SKY_900 },
  panelBig: { fontSize: 32, lineHeight: 42, fontWeight: '800', color: SKY_900 },
  panelNote: { ...MT.bodyS, color: SKY_900 },
  panelTextEnded: { color: C.neutral700 },
  panelTextPremium: { color: C.white },
  // 절취선과 위아래 반원 홈. 시안은 오른쪽 263에 점선, 249에 28 원을 둔다.
  perforation: { position: 'absolute', top: 19, bottom: 19, right: 263, borderLeftWidth: 2, borderStyle: 'dashed', borderColor: C.purple200 },
  notch: { position: 'absolute', right: 249, width: 28, height: 28, borderRadius: 14, backgroundColor: '#ffffff', borderWidth: 1, borderColor: C.neutral300 },
  notchPremium: { borderWidth: 2, borderColor: C.purple500 },
  notchTop: { top: -15 },
  notchBottom: { bottom: -15 },

  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, paddingVertical: 16 },
  rowCompact: { flexDirection: 'column', alignItems: 'flex-start', gap: 4 },
  rowLine: { borderTopWidth: 1, borderTopColor: C.neutral200 },
  rowLabel: { ...MT.bodyS, color: C.neutral600 },
  rowValue: { ...MT.bodySBold, color: C.neutral900, textAlign: 'right', flexShrink: 1 },
  rowValueCompact: { textAlign: 'left' },
  rowMuted: { color: C.neutral600 },
  rowDiscount: { color: RED },
  rowTotal: { fontSize: 26, lineHeight: 36, fontWeight: '800', color: C.purple600 },

  dialogActions: { flexDirection: 'row', gap: 12 },
  dialogActionsStack: { flexDirection: 'column-reverse' },
  dialogButton: { flex: 1 },
  formError: { ...MT.bodyS, color: C.error },
});
