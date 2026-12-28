import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { webColors as C } from '@/shared/ui';

import { WinterButton, WinterChip, tx, useWinterSize, useWinterText } from './winter-kit';

/**
 * /winter 오른쪽 카드 조각. 사전신청 카드와 구매 카드가 같이 쓴다.
 * 크기는 WinterSize(lg·sm)를 따른다.
 */

/** 신청 카드(C·D). 흰 바탕, Neutral 200 테두리. 데스크톱은 반지름 30·여백 40/36, 그 밖은 22·17/22. */
export function Card({ children }: { children: ReactNode }) {
  const lg = useWinterSize() === 'lg';
  return <View style={[styles.card, lg && styles.cardLg]}>{children}</View>;
}

export type ChipSpec = { label: string; tone: 'green' | 'pink' | 'purple' | 'sky' };

export function CardTitle({ title, subtitle, chip }: { title: string; subtitle: string; chip?: ChipSpec }) {
  const t = useWinterText();
  const lg = useWinterSize() === 'lg';
  return (
    <View style={lg ? styles.gap16 : styles.gap8}>
      {chip ? <WinterChip label={chip.label} tone={chip.tone} /> : null}
      <View style={lg ? styles.gap7 : styles.gap4}>
        <Text style={[t.title, styles.ink]} accessibilityRole="header" aria-level={1}>
          {title}
        </Text>
        <Text style={[t.sub, styles.body700]}>{subtitle}</Text>
      </View>
    </View>
  );
}

/** 카드 안 큰 알약 버튼. 데스크톱 64, 그 밖 54. 테두리 버튼은 조금 낮다. */
export function CardButton({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  danger = false,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'outline';
  disabled?: boolean;
  loading?: boolean;
  /** 취소처럼 되돌리기 어려운 행동. 글자를 진한 분홍으로 바꾼다. */
  danger?: boolean;
}) {
  const t = useWinterText();
  const lg = useWinterSize() === 'lg';
  const outline = variant === 'outline';
  const height = outline ? (lg ? 58 : 50) : lg ? 64 : 54;
  const base = outline ? (lg ? tx(19, 29, '700') : tx(16, 24, '700')) : t.button;
  return (
    <WinterButton
      label={label}
      variant={variant}
      height={height}
      text={base}
      tint={danger ? C.pink800 : undefined}
      onPress={onPress}
      disabled={disabled}
      loading={loading}
    />
  );
}

/** 오픈 전·마감·역할 안내처럼 폼 대신 보이는 카드. */
export function NoticeCard({ title, body, chip, children }: { title: string; body: string; chip?: ChipSpec; children?: ReactNode }) {
  return (
    <Card>
      <CardTitle title={title} subtitle={body} chip={chip} />
      {children ? <View style={styles.gap10}>{children}</View> : null}
    </Card>
  );
}

/** 하늘색 안내 상자(오늘 결제할 금액, 접수 확인 메일). */
export function InfoBox({ head, body }: { head: string; body: string }) {
  const t = useWinterText();
  const lg = useWinterSize() === 'lg';
  return (
    <View style={[styles.infoBox, lg && styles.infoBoxLg]}>
      <Text style={[t.infoHead, styles.sky700]}>{head}</Text>
      <Text style={[t.infoBody, styles.body700]}>{body}</Text>
    </View>
  );
}

/** 이름-값 한 줄(신청 내역). */
export function Row({ label, value, brand = false }: { label: string; value: string; brand?: boolean }) {
  const t = useWinterText();
  return (
    <View style={styles.row}>
      <Text style={[t.rowLabel, styles.body700, styles.rowLabel]}>{label}</Text>
      <Text style={[t.rowValue, brand ? styles.brand : styles.ink, styles.rowValue]}>{value}</Text>
    </View>
  );
}

export function Rows({ children }: { children: ReactNode }) {
  const lg = useWinterSize() === 'lg';
  return <View style={[styles.rows, lg && styles.rowsLg]}>{children}</View>;
}

const styles = StyleSheet.create({
  ink: { color: C.neutral900 },
  body700: { color: C.neutral700 },
  brand: { color: C.purple600 },
  sky700: { color: C.skyblue700 },
  gap4: { gap: 4 },
  gap7: { gap: 7 },
  gap8: { gap: 8 },
  gap10: { gap: 10 },
  gap16: { gap: 16 },
  card: { gap: 16, paddingHorizontal: 17, paddingVertical: 22, borderRadius: 22, borderWidth: 1, borderColor: C.neutral200, backgroundColor: C.white },
  cardLg: { gap: 22, paddingHorizontal: 40, paddingVertical: 36, borderRadius: 30 },
  infoBox: { gap: 6, paddingHorizontal: 13, paddingVertical: 14, borderRadius: 15, backgroundColor: C.skyblue50 },
  infoBoxLg: { paddingHorizontal: 20, paddingVertical: 17 },
  rows: { gap: 12, paddingHorizontal: 12, paddingVertical: 16, borderRadius: 16, backgroundColor: C.neutral50 },
  rowsLg: { gap: 18, paddingHorizontal: 22, paddingVertical: 24 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  rowLabel: { flexShrink: 0 },
  rowValue: { flexShrink: 1, textAlign: 'right' },
});
