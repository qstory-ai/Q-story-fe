import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Modal, webColors as C } from '@/shared/ui';
import { messageForError } from '@/shared/api';
import {
  saveWinterShipping,
  shippingDraftFrom,
  shippingErrors,
  shippingInput,
  shippingReady,
  type WinterOrder,
  type WinterOrderMine,
  type WinterShippingDraft,
  type WinterShippingField,
} from '@/entities/winter-order';
import { MT, MyButton, MyTextField, useCompact } from '@/widgets/mypage-layout';

import { DialogActions, FormError } from './winter-pass-kit';
import { PostcodeSheet } from './winter-postcode';

/**
 * 배송 정보 바꾸기 창(시안 MY-24). 저장은 겨울 주문 화면과 같은 PUT /v1/winter-order/me/shipping이다.
 * 빈칸 검사와 보낼 값은 entities/winter-order의 shipping-form을 그대로 쓴다.
 * 부모가 열 때마다 key를 바꿔 다시 그리므로 입력은 늘 지금 배송지에서 시작한다.
 */
export function WinterShippingDialog({
  visible,
  order,
  token,
  onClose,
  onSaved,
}: {
  visible: boolean;
  order: WinterOrder;
  token: string;
  onClose: () => void;
  onSaved: (mine: WinterOrderMine) => void;
}) {
  const compact = useCompact();
  const [draft, setDraft] = useState<WinterShippingDraft>(() => shippingDraftFrom(order.shipping));
  const [tried, setTried] = useState(false);
  const [searching, setSearching] = useState(false);
  const [manual, setManual] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const errors = tried ? shippingErrors(draft) : {};
  const set = (field: WinterShippingField) => (value: string) => setDraft((prev) => ({ ...prev, [field]: value }));
  const who = order.bookChildName ?? '아이';

  async function save() {
    setTried(true);
    if (!shippingReady(draft) || saving) return;
    setSaving(true);
    setError(null);
    try {
      onSaved(await saveWinterShipping(token, shippingInput(draft)));
    } catch (failure) {
      setError(messageForError(failure, '배송 정보를 저장하지 못했어요. 잠시 후 다시 시도해 주세요.'));
      setSaving(false);
    }
  }

  return (
    <Modal visible={visible} size="dialog" title="배송 정보 바꾸기" accessibilityLabel="배송 정보 바꾸기">
      <Text style={styles.lead}>{`${who}의 실물 모험책을 이 주소로 보내 드려요.`}</Text>
      <View style={[styles.pair, compact && styles.stack]}>
        <View style={styles.flex}>
          <MyTextField label="받는 분" value={draft.name} onChangeText={set('name')} autoComplete="name" maxLength={40} errorText={errors.name} />
        </View>
        <View style={styles.flex}>
          <MyTextField
            label="연락처"
            value={draft.phone}
            onChangeText={set('phone')}
            placeholder="010-0000-0000"
            autoComplete="tel"
            keyboardType="phone-pad"
            inputMode="tel"
            maxLength={13}
            errorText={errors.phone}
          />
        </View>
      </View>
      <View style={[styles.pair, styles.addressRow]}>
        <View style={styles.flex}>
          <MyTextField
            label="받을 주소"
            value={draft.address}
            onChangeText={set('address')}
            readOnly={!manual}
            placeholder={manual ? '도로명 주소' : '주소 찾기를 눌러 주세요'}
            maxLength={200}
            errorText={errors.address}
          />
        </View>
        <MyButton label="주소 찾기" variant="secondary" size="md" onPress={() => setSearching(true)} style={[styles.find, errors.address ? styles.findShifted : null]} />
      </View>
      {manual ? (
        <MyTextField label="우편번호" value={draft.zip} onChangeText={set('zip')} placeholder="00000" keyboardType="number-pad" inputMode="numeric" maxLength={5} />
      ) : null}
      <MyTextField label="" accessibilityLabel="상세 주소" value={draft.addressDetail} onChangeText={set('addressDetail')} placeholder="000동 000호" maxLength={100} />
      {manual ? <Text style={styles.note}>주소 찾기를 열지 못했어요. 우편번호와 주소를 직접 적어 주세요.</Text> : null}
      <Text style={styles.note}>인쇄를 시작한 뒤에는 고객지원으로 알려 주세요.</Text>
      <FormError message={error} />
      <DialogActions cancelLabel="취소" confirmLabel="저장" onCancel={onClose} onConfirm={() => { void save(); }} loading={saving} />
      {searching ? (
        <PostcodeSheet
          onPick={(zip, address) => {
            setDraft((prev) => ({ ...prev, zip, address }));
            setSearching(false);
          }}
          onClose={() => setSearching(false)}
          onFail={() => {
            setSearching(false);
            setManual(true);
          }}
        />
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  lead: { ...MT.bodyS, color: C.neutral700, textAlign: 'center' },
  pair: { flexDirection: 'row', gap: 12 },
  stack: { flexDirection: 'column', gap: 16 },
  addressRow: { alignItems: 'flex-end' },
  flex: { flex: 1, minWidth: 0 },
  // MyButton 기본값이 alignSelf flex-start라 행의 flex-end가 먹지 않는다. 입력칸 바닥에 맞춘다.
  find: { alignSelf: 'flex-end' },
  findShifted: { marginBottom: 28 },
  note: { ...MT.bodyS, color: C.neutral600 },
});
