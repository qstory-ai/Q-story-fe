import { Fragment } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { webColors as C } from '@/shared/ui';
import { formatWon, kstDottedDate, winterDeadlineLabel, winterPassSummary, type WinterOrder } from '@/entities/winter-order';
import { MT, MyButton, MyCard, MyCardHeading, useCompact } from '@/widgets/mypage-layout';

const ORANGE_50 = '#fff5ef';
const ORANGE_600 = '#e06414';

/** 주문 → 입금 → 이용권 시작. 입금 확인 중에는 2단계가 지금 단계다. */
const STEPS = ['주문 확인', '입금', '이용권 시작'] as const;
const CURRENT_STEP = 1;

/**
 * 입금 확인 중 이용권 화면(시안 MY-11A). 아직 이용권이 열리지 않아 MY-19 화면 대신 이 화면을 보인다.
 * 이용권 상태 카드(진행 단계와 입금 안내)와 이 주문 한 줄짜리 결제 내역 카드 두 장이다.
 * 버튼은 모두 구매 화면(/winter)의 해당 단계로 보낸다. 입금 안내는 PAY-03, 주문 취소는 ORD-01, 주문 상세는 구매 내역이다.
 */
export function WinterCheckingView({
  order,
  onDeposit,
  onDetail,
  onCancel,
}: {
  order: WinterOrder;
  onDeposit: () => void;
  onDetail: () => void;
  onCancel: () => void;
}) {
  const compact = useCompact();
  const name = `그림책 모험대 1기 · ${winterPassSummary(order, order.accessStartsOn).productLabel}`;
  const deadline = winterDeadlineLabel(order.depositDeadlineAt);
  const meta = [kstDottedDate(order.createdAt), '계좌이체', `주문 ${order.orderNo}`].filter(Boolean).join(' · ');

  return (
    <>
      <MyCard>
        <MyCardHeading
          title="이용권 상태"
          right={
            <View style={styles.chip}>
              <Text style={styles.chipText}>입금 확인 중</Text>
            </View>
          }
        />
        <View style={styles.steps} accessibilityLabel="2단계 입금 중">
          {STEPS.map((label, index) => (
            <Fragment key={label}>
              {index > 0 ? <View style={styles.stepLine} /> : null}
              <View style={styles.step}>
                <View style={[styles.stepNo, index > CURRENT_STEP && styles.stepNoLater]}>
                  <Text style={[styles.stepNoText, index > CURRENT_STEP && styles.stepNoTextLater]}>{index + 1}</Text>
                </View>
                <Text style={[styles.stepLabel, index === CURRENT_STEP && styles.stepLabelCurrent]}>{label}</Text>
              </View>
            </Fragment>
          ))}
        </View>
        <View style={[styles.notice, compact && styles.stack]}>
          <View style={styles.noticeText}>
            <Text style={styles.name}>{name}</Text>
            <Text style={styles.body}>
              {deadline ? `입금을 확인하면 이용권이 열려요. 입금 기한은 ${deadline}예요.` : '입금을 확인하면 이용권이 열려요.'}
            </Text>
          </View>
          <MyButton label="입금 안내 보기" size="md" onPress={onDeposit} />
        </View>
      </MyCard>

      <MyCard>
        <MyCardHeading title="결제 내역" />
        <View style={[styles.payRow, compact && styles.stack]}>
          <View style={styles.noticeText}>
            <Text style={styles.name}>{name}</Text>
            <Text style={styles.meta}>{meta}</Text>
          </View>
          <View style={styles.payRight}>
            <Text style={styles.name}>{formatWon(order.amount)}</Text>
            <MyButton label="주문 상세" variant="secondary" size="md" onPress={onDetail} />
            <MyButton label="주문 취소" variant="text" size="md" onPress={onCancel} />
          </View>
        </View>
      </MyCard>
    </>
  );
}

const styles = StyleSheet.create({
  chip: { height: 28, borderRadius: 999, paddingHorizontal: 14, justifyContent: 'center', backgroundColor: ORANGE_50 },
  chipText: { ...MT.caption, fontWeight: '700', color: ORANGE_600 },

  steps: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepNo: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: C.purple500 },
  stepNoLater: { backgroundColor: C.neutral200 },
  stepNoText: { ...MT.bodySBold, color: C.white },
  stepNoTextLater: { color: C.neutral600 },
  stepLabel: { ...MT.bodySBold, color: C.neutral500 },
  stepLabelCurrent: { color: C.neutral900 },
  stepLine: { width: 32, height: 2, backgroundColor: C.neutral300 },

  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    borderWidth: 1,
    borderColor: C.skyblue200,
    borderRadius: 16,
    backgroundColor: C.skyblue50,
    paddingHorizontal: 24,
    paddingVertical: 20,
  },
  stack: { flexDirection: 'column', alignItems: 'flex-start' },
  noticeText: { flex: 1, minWidth: 0, gap: 6 },
  name: { ...MT.bodyMBold, color: C.neutral900 },
  body: { ...MT.bodyS, color: C.neutral700 },
  meta: { ...MT.bodyS, color: C.neutral600 },

  payRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  payRight: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 16 },
});
