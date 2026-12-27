import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { webColors as C } from '@/shared/ui';

import { tx } from './winter-kit';

/**
 * 자주 묻는 질문(Figma B 21141, 25822). 세 묶음 열 문항 아코디언이다.
 * 첫 문항만 열린 채로 시작하고, 질문 줄을 누르면 열고 닫는다.
 */

const FAQ_GROUPS = [
  {
    label: '프로그램 이용',
    items: [
      { q: '몇 살부터 참여할 수 있나요?', a: '4~9세 어린이를 위한 프로그램이에요. 아직 글자를 읽기 어려워도 낭독을 들으며 그림책을 보고, 큐돌이에게 말로 질문하거나 생각을 들려줄 수 있어요.' },
      { q: '부모가 계속 옆에서 도와줘야 하나요?', a: '처음에는 보호자님이 로그인하고 마이크 사용을 허용해 주세요. 그다음부터는 큐돌이가 그림책 읽기, 대화, 만들기를 차례로 안내해요. 기기 사용이 낯선 아이라면 처음 한두 번은 함께해 주세요.' },
      { q: '한 주에 몇 번, 얼마나 오래 하나요?', a: '한 주에 그림책 한 권으로 세 번, 한 번에 약 10~20분씩 참여해요. 4주 동안 그림책 4권과 12번의 활동을 만나고, 주말에는 아이의 질문과 작품이 담긴 리포트를 볼 수 있어요.' },
      { q: '활동을 놓치면 다음 모험도 못 하나요?', a: '지난 활동을 놓쳐도 다음 활동에 참여할 수 있어요. 이미 열린 활동은 이용 기간 안에 서재에서 다시 시작하거나 이어서 할 수 있어요.' },
      { q: '형제자매도 함께 이용할 수 있나요?', a: '한 번 구매하면 같은 가정의 보호자 계정에 등록된 자녀 모두 추가 비용 없이 참여해요. 아이별로 프로필을 선택해 주세요. 독서 기록, 작품, 리포트가 각각 저장돼요.' },
    ],
  },
  {
    label: '사전신청과 할인',
    items: [
      { q: '먼저 회원가입을 해야 하나요?', a: '사전신청은 이메일 인증만으로 가능해요. 이미 로그인한 회원은 인증된 계정 이메일로 바로 신청해요. 1월 4일부터 구매할 때는 신청한 이메일로 로그인하거나 가입해 주세요.' },
      { q: '신청하면 바로 결제되나요?', a: '1월 3일까지 사전신청은 0원이에요. 1월 4일부터 직접 구매를 결정하시면 돼요. 신청만으로 결제되지 않고, 이용권을 구매해도 4주 뒤에 자동으로 갱신되지 않아요.' },
      { q: '얼마나 할인되나요? 안내 메일을 꼭 받아야 하나요?', a: '기본형은 24,900원에서 19,900원으로 5,000원, 프리미엄은 59,900원에서 49,900원으로 10,000원 할인돼요. 접수 확인 메일은 신청하면 발송돼요. 1월 4일 구매 안내 메일을 받지 않아도 할인은 같아요.' },
    ],
  },
  {
    label: '상품과 이용 조건',
    items: [
      { q: '기본형과 프리미엄은 어떻게 다른가요?', a: '두 상품 모두 그림책 4권, 활동 12회, 주간 리포트와 서재의 디지털 모험록을 포함해요. 프리미엄은 구매할 때 선택한 아이 한 명의 맞춤 PDF와 실물책 한 권을 더 드려요. 국내 기본 배송비도 포함돼요.' },
      { q: '언제부터 이용하나요? 취소와 환불은 어떻게 하나요?', a: '이용권은 4주간 사용해요. 결제 전 사전신청은 ‘내 신청 내역’에서 취소할 수 있어요. 정확한 시작일과 종료일, 이용을 시작한 뒤의 환불 기준과 실물책 인쇄 전후의 취소 조건은 구매가 열리기 전에 안내할 예정이에요.' },
    ],
  },
] as const;

/** 테스트와 다른 화면에서 문항 수를 확인할 때 쓴다. */
export const WINTER_FAQ_COUNT = FAQ_GROUPS.reduce((sum, group) => sum + group.items.length, 0);

export function WinterFaq({ phone }: { phone: boolean }) {
  const [open, setOpen] = useState<Set<string>>(() => new Set([FAQ_GROUPS[0].items[0].q]));
  const toggle = (q: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(q)) next.delete(q);
      else next.add(q);
      return next;
    });

  const T = phone
    ? { title: tx(22, 33, '700'), group: tx(15, 23, '700'), q: tx(16, 24, '700'), sign: tx(22, 28, '500'), a: tx(14, 22, '400') }
    : { title: tx(34, 51, '700'), group: tx(19, 30, '700'), q: tx(21, 32, '700'), sign: tx(27, 34, '500'), a: tx(18, 30, '400') };

  return (
    <View style={phone ? styles.gap12 : styles.gap20}>
      <Text style={[T.title, styles.ink]} accessibilityRole="header" aria-level={2}>자주 묻는 질문</Text>
      <View style={phone ? styles.gap12 : styles.gap16}>
        {FAQ_GROUPS.map((group) => (
          <View key={group.label} style={[styles.group, phone && styles.groupPhone]}>
            <Text style={[T.group, styles.brand]}>{group.label}</Text>
            {group.items.map((item) => {
              const isOpen = open.has(item.q);
              return (
                <View key={item.q} style={[styles.item, phone && styles.itemPhone]}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: isOpen }}
                    onPress={() => toggle(item.q)}
                    style={({ pressed }) => [styles.qRow, phone && styles.qRowPhone, pressed && styles.pressed]}
                  >
                    <Text style={[T.q, styles.ink, styles.flex]}>{item.q}</Text>
                    <Text style={[T.sign, styles.brand, styles.sign, phone && styles.signPhone]} accessibilityElementsHidden importantForAccessibility="no">
                      {isOpen ? '−' : '+'}
                    </Text>
                  </Pressable>
                  {isOpen ? (
                    <View style={[styles.answer, phone && styles.answerPhone]}>
                      <Text style={[T.a, styles.body700]}>{item.a}</Text>
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ink: { color: C.neutral900 },
  body700: { color: C.neutral700 },
  brand: { color: C.purple600 },
  flex: { flex: 1, minWidth: 0 },
  gap12: { gap: 12 },
  gap16: { gap: 16 },
  gap20: { gap: 20 },
  // 묶음 - 위 14, 사이 8.
  group: { paddingTop: 14, gap: 8 },
  groupPhone: { paddingTop: 8, gap: 6 },
  // 문항 - 회색 50, 반지름 16. 질문 줄 좌우 24 위아래 16, 답 좌우 24 아래 21.
  item: { borderRadius: 16, backgroundColor: C.neutral50, overflow: 'hidden' },
  itemPhone: { borderRadius: 14 },
  qRow: { flexDirection: 'row', alignItems: 'center', gap: 18, paddingHorizontal: 24, paddingVertical: 16 },
  qRowPhone: { gap: 12, paddingHorizontal: 16, paddingVertical: 13 },
  pressed: { opacity: 0.8 },
  sign: { width: 34, textAlign: 'center' },
  signPhone: { width: 24 },
  answer: { paddingHorizontal: 24, paddingBottom: 21 },
  answerPhone: { paddingHorizontal: 16, paddingBottom: 15 },
});
