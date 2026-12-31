import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useNavigate } from 'react-router-dom';

import { FIELD_RING_DATASET, Modal, webColors as C } from '@/shared/ui';
import { messageForError } from '@/shared/api';
import { submitFeedback } from '@/features/feedback-modal';
import {
  formatWon,
  kstDottedDate,
  WINTER_INQUIRY_TOPICS,
  winterInquiryMessage,
  type MyWinterPass,
} from '@/entities/winter-order';
import { MT, MyButton, MyCard, MyCardHeading } from '@/widgets/mypage-layout';

import { REFUND_PATH } from './WinterPassSections';
import { DialogActions, FormError, InfoRows, PassTicket, shippingAddress, type InfoRow } from './winter-pass-kit';

/**
 * 주문 상세(시안 MY-23)와 이 주문 문의하기 창(MY-26).
 * 금액과 날짜는 주문 값 그대로다. 결제 증빙은 발급 방법이 정해지지 않아 줄을 두지 않는다.
 * 문의는 고객 의견(POST /v1/feedback)으로 보낸다. 글 앞에 주문번호와 고른 주제를 붙여 운영진이 알아보게 한다.
 * 보내면 문의 창을 닫고 MY-17A 완료 창을 띄운다.
 */

export function WinterOrderDetail({ pass, token, accountEmail }: { pass: MyWinterPass; token: string; accountEmail: string | null }) {
  const navigate = useNavigate();
  const [asking, setAsking] = useState(0);
  const [sent, setSent] = useState(false);
  const { order, summary } = pass;
  const ended = summary.state === 'ended';
  const email = order.accountEmail ?? accountEmail;

  const orderRows: InfoRow[] = [
    { label: '주문한 날', value: kstDottedDate(order.createdAt) },
    ...(email ? [{ label: '이용 계정', value: email }] : []),
    ...(order.bookChildName ? [{ label: '책을 만들 아이', value: order.bookChildName }] : []),
    ...(order.shipping ? [{ label: '받을 주소', value: shippingAddress(order.shipping) }] : []),
  ];
  const payRows: InfoRow[] = [
    { label: summary.productLabel, value: formatWon(order.listPrice) },
    ...(order.discount > 0 ? [{ label: '사전 신청 할인', value: `-${formatWon(order.discount)}`, tone: 'discount' as const }] : []),
    { label: '결제한 금액', value: formatWon(order.amount), tone: 'total' },
    { label: '결제 방법', value: '계좌이체' },
    ...(order.paidAt ? [{ label: '입금 확인', value: kstDottedDate(order.paidAt) }] : []),
  ];

  return (
    <>
      <MyCard>
        <MyCardHeading title="주문한 이용권" />
        <View>
          <PassTicket pass={pass} />
          <View style={styles.rowsGap}>
            <InfoRows rows={orderRows} />
          </View>
        </View>
      </MyCard>

      <MyCard>
        <MyCardHeading title="결제 금액" />
        <InfoRows rows={payRows} />
        <View style={styles.actions}>
          <MyButton label="이 주문 문의하기" variant="secondary" size="md" onPress={() => setAsking((n) => n + 1)} />
          {ended ? null : <MyButton label="환불 요청" variant="text" size="md" onPress={() => navigate(REFUND_PATH)} />}
        </View>
      </MyCard>

      {asking > 0 ? (
        <WinterInquiryDialog
          key={asking}
          orderLine={`주문 ${order.orderNo} · ${summary.productLabel}`}
          orderNo={order.orderNo}
          email={email}
          token={token}
          onClose={() => setAsking(0)}
          onSent={() => {
            setAsking(0);
            setSent(true);
          }}
        />
      ) : null}
      <InquirySentDialog visible={sent} onClose={() => setSent(false)} />
    </>
  );
}

/** 문의를 보낸 뒤 뜨는 작은 창(시안 MY-17A 고객지원 제출 완료와 같은 모양과 문구). */
function InquirySentDialog({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <Modal visible={visible} size="dialog" title="의견을 보내 주셔서 고마워요!" accessibilityLabel="문의를 보냈어요">
      <Text style={styles.sentNote}>남겨 주신 내용이 잘 전달됐어요.</Text>
      <MyButton label="닫기" size="md" full onPress={onClose} style={styles.sentButton} />
    </Modal>
  );
}

function WinterInquiryDialog({
  orderLine,
  orderNo,
  email,
  token,
  onClose,
  onSent,
}: {
  orderLine: string;
  orderNo: string;
  email: string | null;
  token: string;
  onClose: () => void;
  onSent: () => void;
}) {
  const [topic, setTopic] = useState<string | null>(null);
  const [detail, setDetail] = useState('');
  const [focused, setFocused] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = Boolean(topic) && detail.trim().length > 0;

  const send = async () => {
    if (!topic || !ready || sending) return;
    setSending(true);
    setError(null);
    try {
      await submitFeedback(token, { message: winterInquiryMessage(orderNo, topic, detail) });
      onSent();
    } catch (cause) {
      setError(messageForError(cause, '문의를 보내지 못했어요. 잠시 뒤 다시 해 주세요.'));
      setSending(false);
    }
  };

  return (
    <Modal visible size="dialog" title="무엇을 도와드릴까요?" accessibilityLabel="무엇을 도와드릴까요?">
      <Text style={styles.orderLine}>{orderLine}</Text>
      <View style={styles.chips} accessibilityRole="radiogroup">
        {WINTER_INQUIRY_TOPICS.map((item) => {
          const selected = topic === item;
          return (
            <Pressable
              key={item}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => setTopic(item)}
              style={({ pressed }) => [styles.chip, selected && styles.chipSelected, pressed && styles.pressed]}
            >
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{item}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.field}>
        <Text style={styles.fieldLabel}>자세한 내용</Text>
        <TextInput
          value={detail}
          onChangeText={setDetail}
          dataSet={FIELD_RING_DATASET}
          multiline
          maxLength={1900}
          accessibilityLabel="자세한 내용"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[styles.area, focused && styles.areaFocused]}
        />
      </View>
      {email ? <Text style={styles.note}>{`답변은 ${email}으로 보내 드려요.`}</Text> : null}
      <FormError message={error} />
      <DialogActions
        cancelLabel="닫기"
        confirmLabel="문의 보내기"
        onCancel={onClose}
        onConfirm={() => { void send(); }}
        disabled={!ready}
        loading={sending}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  rowsGap: { marginTop: 8 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },

  orderLine: { ...MT.bodyS, color: C.neutral600, textAlign: 'center', marginTop: -8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: C.neutral300, borderRadius: 999, paddingHorizontal: 20, paddingVertical: 12, backgroundColor: C.white },
  chipSelected: { borderWidth: 2, borderColor: C.purple500, paddingHorizontal: 19, paddingVertical: 11 },
  chipText: { ...MT.bodySBold, color: C.neutral800 },
  chipTextSelected: { color: C.purple600 },
  pressed: { opacity: 0.8 },
  field: { gap: 8 },
  fieldLabel: { ...MT.bodySBold, color: C.neutral900 },
  area: {
    ...MT.bodyS,
    color: C.neutral900,
    height: 168,
    borderWidth: 1,
    borderColor: C.neutral300,
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingVertical: 16,
    textAlignVertical: 'top',
  },
  areaFocused: { borderColor: C.purple500 },
  note: { ...MT.bodyS, color: C.neutral600 },
  sentNote: { ...MT.bodyS, color: C.neutral500, textAlign: 'center' },
  // 시안 WEB/버튼 넓게(64 높이).
  sentButton: { minHeight: 64 },
});
