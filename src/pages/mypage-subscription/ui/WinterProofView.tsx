import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { FIELD_RING_DATASET, Modal, webColors as C } from '@/shared/ui';
import { messageForError } from '@/shared/api';
import {
  confirmWinterBook,
  monthDay,
  sendWinterBookFix,
  type MyWinterPass,
  type WinterOrderMine,
  type WinterProofPage,
} from '@/entities/winter-order';
import { MT, MyButton, MyCard, MyCardHeading, useCompact } from '@/widgets/mypage-layout';

import { FormError, InfoRows, shippingAddress, shippingWho, type InfoRow } from './winter-pass-kit';

/**
 * 모험책 원고 확인(시안 MY-25). 원고 그림은 관리자가 올린 book.proofPages다.
 * '이대로 책 만들기'는 인쇄로 넘기고, '고칠 곳 보내기'는 적은 내용을 주문에 남긴다. 둘 다 끝나면 이용권 화면으로 돌아간다.
 */
export function WinterProofView({ pass, token, onDone }: { pass: MyWinterPass; token: string; onDone: (mine: WinterOrderMine, message: string) => void }) {
  const compact = useCompact();
  const { order } = pass;
  const book = order.book;
  const pages = book?.proofPages ?? [];
  const [note, setNote] = useState('');
  const [focused, setFocused] = useState(false);
  const [busy, setBusy] = useState<'confirm' | 'fix' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<WinterProofPage | null>(null);
  const name = order.bookChildName ?? '';

  const rows: InfoRow[] = [
    ...(name ? [{ label: '표지에 들어가는 이름', value: name }] : []),
    ...(order.shipping ? [{ label: '받는 분', value: shippingWho(order.shipping) }, { label: '받을 주소', value: shippingAddress(order.shipping) }] : []),
    ...(book?.proofDueOn ? [{ label: '확인 마감일', value: monthDay(book.proofDueOn) }] : []),
  ];

  const run = async (kind: 'confirm' | 'fix') => {
    if (busy) return;
    if (kind === 'fix' && !note.trim()) {
      setError('고칠 곳을 적어 주세요.');
      return;
    }
    setBusy(kind);
    setError(null);
    try {
      const mine = kind === 'confirm' ? await confirmWinterBook(token) : await sendWinterBookFix(token, note.trim());
      onDone(mine, kind === 'confirm' ? '원고를 확인했어요. 인쇄를 시작할게요.' : '고칠 곳을 보냈어요.');
    } catch (cause) {
      setError(messageForError(cause, '보내지 못했어요. 잠시 뒤 다시 해 주세요.'));
      setBusy(null);
    }
  };

  return (
    <>
      <MyCard>
        <View style={styles.heading}>
          <MyCardHeading title={`${name}의 그림책 모험록`} />
          <Text style={styles.subtle}>원고를 누르면 크게 볼 수 있어요.</Text>
        </View>
        <View style={[styles.pages, compact && styles.pagesWrap]}>
          {pages.map((page) => (
            <Pressable
              key={`${page.label}-${page.url}`}
              accessibilityRole="button"
              accessibilityLabel={`${page.label} 크게 보기`}
              onPress={() => setOpen(page)}
              style={({ pressed }) => [styles.page, compact && styles.pageCompact, pressed && styles.pressed]}
            >
              <Image source={{ uri: page.url }} style={[styles.pageImage, compact && styles.pageImageCompact]} resizeMode="cover" />
              <Text style={styles.pageLabel}>{page.label}</Text>
            </Pressable>
          ))}
        </View>
      </MyCard>

      <MyCard>
        <MyCardHeading title="인쇄 전에 확인해 주세요" />
        <InfoRows rows={rows} />
        <View style={styles.field}>
          <Text style={styles.fieldLabel}>고칠 곳이 있나요? (선택)</Text>
          <TextInput
            value={note}
            onChangeText={setNote}
            dataSet={FIELD_RING_DATASET}
          multiline
            maxLength={2000}
            placeholder="몇 쪽의 무엇을 고칠지 적어 주세요."
            placeholderTextColor={C.neutral500}
            accessibilityLabel="고칠 곳이 있나요? (선택)"
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            style={[styles.area, focused && styles.areaFocused]}
          />
        </View>
        <FormError message={error} />
        <View style={styles.actions}>
          <MyButton label="이대로 책 만들기" size="md" onPress={() => { void run('confirm'); }} loading={busy === 'confirm'} disabled={busy === 'fix'} />
          <MyButton label="고칠 곳 보내기" variant="secondary" size="md" onPress={() => { void run('fix'); }} loading={busy === 'fix'} disabled={busy === 'confirm'} />
        </View>
      </MyCard>

      <Modal visible={open !== null} size="dialog" title={open?.label ?? ''} accessibilityLabel={open?.label ?? '원고'}>
        {open ? <Image source={{ uri: open.url }} style={styles.bigImage} resizeMode="contain" accessibilityLabel={open.label} /> : null}
        <MyButton label="닫기" variant="secondary" size="md" onPress={() => setOpen(null)} />
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 6 },
  subtle: { ...MT.bodyS, color: C.neutral700 },
  pages: { flexDirection: 'row', gap: 16 },
  pagesWrap: { flexWrap: 'wrap', gap: 12 },
  // 시안처럼 한 줄에 네 장 너비로 둔다. 원고가 셋 이하여도 칸이 늘어나지 않는다.
  page: { flex: 1, minWidth: 0, maxWidth: '25%', gap: 12 },
  pageCompact: { flexBasis: '46%', flexGrow: 1, maxWidth: '100%' },
  pageImage: { width: '100%', height: 270, borderRadius: 16, borderWidth: 1, borderColor: C.neutral300, backgroundColor: C.neutral50 },
  pageImageCompact: { height: 180 },
  pageLabel: { ...MT.bodySBold, color: C.neutral900 },
  pressed: { opacity: 0.8 },
  field: { gap: 8 },
  fieldLabel: { ...MT.bodySBold, color: C.neutral900 },
  area: {
    ...MT.bodyS,
    color: C.neutral900,
    height: 120,
    borderWidth: 1,
    borderColor: C.neutral300,
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingVertical: 16,
    textAlignVertical: 'top',
  },
  areaFocused: { borderColor: C.purple500 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  bigImage: { width: '100%', height: 480, borderRadius: 16, backgroundColor: C.neutral50 },
});
