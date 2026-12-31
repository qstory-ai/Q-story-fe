import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { webColors as C } from '@/shared/ui';
import { formatWon, type WinterProduct, type WinterProductPrice, winterProductName } from '@/entities/winter-order';

import { CardButton } from './winter-card';
import { ct } from './camp/camp-kit';
import { tx, useWinterSize, useWinterText } from './winter-kit';

/**
 * 구매 화면 조각(Figma PAY-01 3522:11880, PAY-02P 3522:12274, PAY-04 3144:19261).
 * 단계 표시, 티켓 모양 상품 카드, 오른쪽 결제 금액 칸.
 */

const STEPS = ['주문 확인', '입금', '이용권 시작'] as const;

/** "1 주문 확인 — 2 입금 — 3 이용권 시작". 지난 단계와 지금 단계는 보라 동그라미, 남은 단계는 연보라다. */
export function StepIndicator({ step }: { step: 1 | 2 | 3 }) {
  const lg = useWinterSize() === 'lg';
  return (
    <View style={styles.steps} accessibilityRole="progressbar" accessibilityLabel={`${STEPS.length}단계 중 ${step}단계, ${STEPS[step - 1]}`}>
      {STEPS.map((label, index) => {
        const n = index + 1;
        const done = n <= step;
        return (
          <View key={label} style={styles.stepItem}>
            {index > 0 ? <View style={[styles.stepLine, !lg && styles.stepLineSm]} /> : null}
            <View style={[styles.stepDot, done ? styles.stepDotOn : styles.stepDotOff]}>
              <Text style={[tx(13, 16, '700'), done ? styles.white : styles.muted]}>{n}</Text>
            </View>
            <Text style={[lg ? tx(15, 22, n === step ? '700' : '500') : tx(13, 20, n === step ? '700' : '500'), n === step ? styles.ink : styles.muted]}>{label}</Text>
          </View>
        );
      })}
    </View>
  );
}

/** 구매 화면 머리(큰 제목 + 설명, 넓은 화면은 오른쪽에 단계 표시). */
export function OrderHead({ title, subtitle, step }: { title: string; subtitle: string; step: 1 | 2 | 3 | null }) {
  const lg = useWinterSize() === 'lg';
  return (
    <View style={[styles.head, lg && styles.headLg]}>
      <View style={styles.headText}>
        <Text style={[lg ? ct(44, 56, '700') : ct(26, 36, '700'), styles.ink]} accessibilityRole="header" aria-level={1}>
          {title}
        </Text>
        <Text style={[lg ? ct(20, 30, '400') : ct(15, 23, '400'), styles.body700]}>{subtitle}</Text>
      </View>
      {step ? <StepIndicator step={step} /> : null}
    </View>
  );
}

/** 넓은 화면은 왼쪽 본문과 오른쪽 결제 금액 칸(444) 두 단(피그마 PAY 1232 폭), 그 밖은 위아래로 쌓는다. */
export function OrderColumns({ main, side }: { main: ReactNode; side: ReactNode }) {
  const lg = useWinterSize() === 'lg';
  return (
    <View style={[styles.columns, lg && styles.columnsLg]}>
      <View style={[styles.main, lg && styles.mainLg]}>{main}</View>
      <View style={lg ? styles.sideLg : undefined}>{side}</View>
    </View>
  );
}

/** 흰 칸(반지름 24, Neutral 200 테두리). 구매 화면 안의 묶음마다 쓴다. */
export function OrderBox({ children, style }: { children: ReactNode; style?: object }) {
  const lg = useWinterSize() === 'lg';
  return <View style={[styles.box, lg && styles.boxLg, style]}>{children}</View>;
}

export function productLine(product: WinterProduct | string): string {
  return product === 'PREMIUM' ? '기본형 전체 + 맞춤 PDF와 실물 모험책 1권, 국내 배송' : '그림책 4편과 12회 활동, 주간 리포트, 디지털 모험록';
}

/** 주문 확인 칸의 상품 설명 두 줄(피그마 PAY-02·02P). 첫 줄은 같고 둘째 줄이 실물책 여부를 알린다. */
export function productDetail(product: WinterProduct | string): string {
  const extra = product === 'PREMIUM' ? '아이 한 명의 맞춤 PDF와 실물 모험책 1권이 함께 와요.' : '실물책은 포함되지 않아요.';
  return `${productLine('BASIC')}
${extra}`;
}

/**
 * 티켓 모양 상품 카드(PAY-01). 오른쪽 절취선 칸에 사전 신청 할인액을 적는다. 고른 카드는 보라 테두리와 보라 칸이다.
 * 할인이 없으면(PAY-01C) 절취선 칸 없이 금액만 보인다. until은 고르지 않은 카드에 적는 마감일("1월 11일")이다.
 */
export function ProductTicket({ price, selected, until, onPress }: { price: WinterProductPrice; selected: boolean; until: string; onPress: () => void }) {
  const lg = useWinterSize() === 'lg';
  const sale = price.discount > 0;
  const name = winterProductName(price.product);
  return (
    <Pressable
      accessibilityRole="radio"
      aria-checked={selected}
      accessibilityLabel={`${name} ${formatWon(price.amount)}`}
      onPress={onPress}
      style={({ pressed }) => [styles.ticket, pressed && styles.pressed]}
    >
      <View style={[styles.ticketMain, lg && styles.ticketMainLg, selected ? styles.ticketOn : styles.ticketOff]}>
        <View style={styles.ticketName}>
          <View style={[styles.radio, selected && styles.radioOn]}>{selected ? <View style={styles.radioDot} /> : null}</View>
          <Text style={[lg ? tx(20, 28, '700') : tx(17, 24, '700'), styles.ink]}>{name}</Text>
        </View>
        <Text style={[lg ? tx(13, 20, '400') : tx(12, 18, '400'), styles.body700]}>{productLine(price.product)}</Text>
        <View style={styles.ticketPrice}>
          <Text style={[lg ? tx(32, 42, '700') : tx(24, 32, '700'), selected ? styles.brand : styles.ink]}>{formatWon(price.amount)}</Text>
          {sale ? <Text style={[tx(14, 20, '400'), styles.muted, styles.strike]}>{formatWon(price.listPrice)}</Text> : null}
        </View>
      </View>
      {sale ? (
        <View style={[styles.stub, lg && styles.stubLg, selected ? styles.stubOn : styles.stubOff]}>
          <Text style={[lg ? tx(14, 20, '500') : tx(12, 18, '500'), selected ? styles.white : styles.body700, styles.center]}>사전 신청 할인</Text>
          <Text style={[lg ? tx(24, 32, '700') : tx(17, 24, '700'), selected ? styles.white : styles.body700, styles.center]}>{formatWon(price.discount)}</Text>
          <Text style={[lg ? tx(14, 20, '500') : tx(12, 18, '500'), selected ? styles.white : styles.body700, styles.center]}>
            {selected || !until ? '할인 적용됨' : `${until}까지`}
          </Text>
          <View style={[styles.notch, styles.notchTop]} />
          <View style={[styles.notch, styles.notchBottom]} />
        </View>
      ) : null}
    </Pressable>
  );
}

/**
 * 오른쪽 결제 금액 칸(PAY-01·02). 정가, 사전 신청 할인, 입금할 금액과 주문 버튼.
 * - confirm: 주문 확인(PAY-02). 할인이 없어도 할인 줄을 "해당 없음"으로 두고, 아래 절약 안내는 뺀다.
 */
export function PricePanel({
  price,
  buttonLabel,
  onPress,
  confirm = false,
  disabled = false,
  loading = false,
  footer,
}: {
  price: WinterProductPrice;
  buttonLabel: string;
  onPress: () => void;
  confirm?: boolean;
  disabled?: boolean;
  loading?: boolean;
  footer?: ReactNode;
}) {
  const t = useWinterText();
  const lg = useWinterSize() === 'lg';
  const sale = price.discount > 0;
  const rowText = lg ? tx(15, 22, '400') : tx(14, 21, '400');
  return (
    <OrderBox>
      <Text style={[lg ? tx(20, 28, '700') : tx(18, 26, '700'), styles.ink]}>결제 금액</Text>
      <View style={styles.priceRows}>
        <View style={styles.priceRow}>
          <Text style={[rowText, styles.muted]}>4주 {winterProductName(price.product)}</Text>
          <Text style={[rowText, sale ? [styles.muted, styles.strike] : styles.ink]}>{formatWon(price.listPrice)}</Text>
        </View>
        {sale || confirm ? (
          <View style={styles.priceRow}>
            <Text style={[rowText, styles.muted]}>사전 신청 할인</Text>
            <Text style={[rowText, sale ? styles.pink : styles.muted]}>{sale ? `-${formatWon(price.discount)}` : '해당 없음'}</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.divider} />
      <View style={styles.priceRow}>
        <Text style={[lg ? tx(16, 24, '700') : tx(15, 22, '700'), styles.ink]}>입금할 금액</Text>
        <Text style={[lg ? tx(26, 34, '700') : tx(22, 30, '700'), styles.brand]}>{formatWon(price.amount)}</Text>
      </View>
      {sale && !confirm ? (
        <View style={styles.saveNote}>
          <Text style={[t.hint, styles.pink, styles.center]}>정가보다 {formatWon(price.discount)} 저렴하게 구매해요</Text>
        </View>
      ) : null}
      <CardButton label={buttonLabel} onPress={onPress} disabled={disabled} loading={loading} />
      {footer}
    </OrderBox>
  );
}

/**
 * 사전 신청 할인이 없는 계정의 안내(PAY-01C·02B). 사전 신청한 이메일로 다시 로그인하면 할인가로 살 수 있다고 알린다.
 * onLogin이 있으면(주문 확인 단계) 로그아웃하고 다시 로그인하는 버튼을 붙인다.
 */
export function PreregAskBox({ amount, preregEnd, preregOpen = false, onLogin }: { amount: string; preregEnd: string; preregOpen?: boolean; onLogin?: () => void }) {
  const t = useWinterText();
  const lg = useWinterSize() === 'lg';
  const ended = !preregEnd ? '' : preregOpen ? ` 사전 신청은 ${preregEnd}까지 받아요.` : ` 새 사전 신청은 ${preregEnd}에 끝났어요.`;
  return (
    <View style={[styles.ask, lg && styles.askLg]}>
      <Text style={[lg ? tx(18, 26, '700') : tx(16, 24, '700'), styles.ink]}>사전 신청하셨나요?</Text>
      <Text style={[t.hint, styles.body700]}>{`신청한 이메일로 로그인하면 ${amount}에 구매할 수 있어요.${ended}`}</Text>
      {onLogin ? <CardButton label="신청한 이메일로 로그인" variant="outline" onPress={onLogin} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  ink: { color: C.neutral900 },
  body700: { color: C.neutral700 },
  muted: { color: C.neutral500 },
  brand: { color: C.purple600 },
  white: { color: C.white },
  pink: { color: C.pink600 },
  center: { textAlign: 'center' },
  strike: { textDecorationLine: 'line-through' },
  pressed: { opacity: 0.9 },
  steps: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', rowGap: 8 },
  stepItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepLine: { width: 24, height: 1, marginHorizontal: 10, backgroundColor: C.neutral300 },
  stepLineSm: { width: 14, marginHorizontal: 6 },
  stepDot: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  stepDotOn: { backgroundColor: C.purple500 },
  stepDotOff: { backgroundColor: C.purple50 },
  head: { gap: 14 },
  headLg: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 24 },
  headText: { gap: 4, flexShrink: 1 },
  columns: { gap: 16 },
  columnsLg: { flexDirection: 'row', alignItems: 'flex-start', gap: 24 },
  main: { gap: 16 },
  mainLg: { flex: 1, minWidth: 0, gap: 24 },
  sideLg: { width: 444, flexShrink: 0, gap: 16 },
  box: { gap: 14, padding: 20, borderRadius: 20, borderWidth: 1, borderColor: C.neutral200, backgroundColor: C.white },
  boxLg: { gap: 20, paddingHorizontal: 36, paddingVertical: 32, borderRadius: 32, borderColor: C.neutral300 },
  ticket: { flexDirection: 'row' },
  ticketMain: { flex: 1, minWidth: 0, gap: 6, paddingHorizontal: 18, paddingVertical: 18, borderTopLeftRadius: 20, borderBottomLeftRadius: 20, borderRightWidth: 0, backgroundColor: C.white },
  ticketMainLg: { paddingHorizontal: 26, paddingVertical: 26, gap: 8, borderTopLeftRadius: 24, borderBottomLeftRadius: 24 },
  ticketOn: { borderWidth: 2, borderColor: C.purple500, borderRightWidth: 0 },
  ticketOff: { borderWidth: 1, borderColor: C.neutral200, borderRightWidth: 0 },
  ticketName: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  ticketPrice: { flexDirection: 'row', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: C.neutral300, alignItems: 'center', justifyContent: 'center', backgroundColor: C.white },
  radioOn: { borderColor: C.purple500, backgroundColor: C.purple500 },
  radioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.white },
  stub: { width: 104, gap: 2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8, borderTopRightRadius: 20, borderBottomRightRadius: 20, borderLeftWidth: 1, borderStyle: 'dashed' },
  stubLg: { width: 158, gap: 4, borderTopRightRadius: 24, borderBottomRightRadius: 24 },
  stubOn: { backgroundColor: C.purple500, borderLeftColor: C.white },
  stubOff: { backgroundColor: C.neutral100, borderLeftColor: C.neutral300, borderWidth: 1, borderColor: C.neutral200 },
  // 절취선 위아래 반달 홈. 바탕색 동그라미로 판다.
  notch: { position: 'absolute', left: -9, width: 18, height: 18, borderRadius: 9, backgroundColor: C.white, borderWidth: 1, borderColor: C.neutral200 },
  notchTop: { top: -10 },
  notchBottom: { bottom: -10 },
  priceRows: { gap: 10 },
  priceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  divider: { height: 1, backgroundColor: C.neutral200 },
  ask: { gap: 8, padding: 18, borderRadius: 16, backgroundColor: C.skyblue50, borderWidth: 1, borderColor: C.skyblue200 },
  askLg: { gap: 6, paddingHorizontal: 24, paddingVertical: 20, borderRadius: 16 },
  saveNote: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10, backgroundColor: C.pink50 },
});
