import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { WINTER_PRICES as P } from '../winter-prices';

import { CAMP, CampSection, CampTitle, campImg, ct, pick } from './camp-kit';

/**
 * 자주 묻는 질문(Figma 6 · 자주 묻는 질문 3371:12560, 분류 버튼 3425:12391, 항목 3425:12262).
 * 분류 버튼을 누르면 그 분류 질문 목록으로 바뀐다. 질문 줄을 누르면 답이 펼쳐지고 다시 누르면 접힌다.
 * 문구는 답변을 모두 펼친 시안(3141:18013)에서 가져왔다.
 */

const FAQ = [
  {
    label: '프로그램 이용',
    items: [
      { q: '몇 살부터 참여할 수 있나요?', short: '4~9세 어린이가 참여해요.', long: '글자를 읽기 어려워도 낭독을 들으며 그림책을 보고, 큐돌이에게 말로 질문하거나 생각을 들려줄 수 있어요.' },
      { q: '아이가 혼자 할 수 있나요?', short: '큐돌이가 그림책 읽기, 대화, 만들기를 차례로 안내해요.', long: '처음에는 보호자님이 로그인하고 마이크 사용을 허용해 주세요. 기기 사용이 낯선 아이라면 한두 번은 함께해 주세요.' },
      { q: '한 주에 몇 번, 얼마나 오래 하나요?', short: '한 주에 그림책 한 권으로 세 번, 한 번에 약 10~20분씩 참여해요.', long: '4주 동안 그림책 4권과 12번의 활동을 만나고, 매주 아이의 질문과 작품이 담긴 리포트를 볼 수 있어요.' },
      { q: '활동을 놓치면 다음 모험도 못 하나요?', short: '지난 활동을 놓쳐도 다음 활동에 참여할 수 있어요.', long: '이미 열린 활동은 이용 기간 안에 서재에서 다시 시작하거나 이어서 할 수 있어요.' },
      { q: '형제자매도 함께 이용할 수 있나요?', short: '같은 보호자 계정에 등록된 자녀는 추가 비용 없이 함께해요.', long: '아이별로 프로필을 선택하면 독서 기록, 작품, 리포트가 각각 저장돼요.' },
    ],
  },
  {
    label: '사전 신청과 할인',
    items: [
      { q: '먼저 가입해야 하나요?', short: '이메일 인증만으로 사전 신청할 수 있어요.', long: '단, 구매할 때 같은 이메일로 가입하거나 로그인해 주세요.' },
      { q: '신청하면 바로 결제되나요?', short: '사전 신청은 0원이고, 신청만으로 결제되지 않아요.', long: '1월 11일까지 직접 구매를 결정하시면 돼요.' },
      { q: '얼마나 할인되나요?', short: `기본형은 ${P.BASIC.discount.replace(' 할인', '')}, 프리미엄은 ${P.PREMIUM.discount.replace(' 할인', '')} 할인돼요.`, long: `할인가는 기본형 ${P.BASIC.prereg}, 프리미엄 ${P.PREMIUM.prereg}이에요. 사전신청자는 1/11까지 구매해주시면 할인가가 적용돼요.` },
    ],
  },
  {
    label: '상품과 이용 조건',
    items: [
      { q: '기본형과 프리미엄은 어떻게 다른가요?', short: '프리미엄에는 아이 한 명의 맞춤 PDF와 실물책 한 권이 더해져요.', long: '두 상품 모두 그림책 4권, 활동 12회, 주간 리포트와 서재의 디지털 모험록을 포함해요.' },
      { q: '모험책은 누구에게 배송되나요?', short: '프리미엄을 구매할 때 선택한 아이 한 명의 실물책 한 권을 보내 드려요.', long: '기본형에 제공되는 주간 리포트, 디지털 모험록과는 차별화된 경험을 하실 수 있어요.' },
      { q: '이용 기간과 환불 조건은요?', short: '이용권은 열린 날부터 한 달 동안 사용해요.', long: '1월 4일에 시작하면 2월 3일까지예요. 늦게 시작해도 이용권이 열린 날부터 한 달이에요. 유료 활동을 시작하기 전이라면 이용 기간 안에 이용권 금액을 전액 돌려드려요. 이미 시작했다면 환불을 요청한 날부터 마지막 이용일까지 남은 일수만큼 돌려드려요. 별도 위약금은 없어요. 프리미엄 맞춤 제작비는 제작 단계에 따라 따로 계산해요.' },
    ],
  },
] as const;

/** 테스트와 다른 화면에서 문항 수를 확인할 때 쓴다. */
export const CAMP_FAQ_COUNT = FAQ.reduce((sum, group) => sum + group.items.length, 0);

export function CampFaq({ phone }: { phone: boolean }) {
  const [tab, setTab] = useState(0);
  // 처음엔 첫 분류 첫 질문만 펼친다. 분류를 바꾸면 그 분류 첫 질문을 펼친다.
  const [open, setOpen] = useState<Set<string>>(() => new Set([FAQ[0].items[0].q]));
  const toggle = (q: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(q)) next.delete(q);
      else next.add(q);
      return next;
    });
  const pickTab = (index: number) => {
    setTab(index);
    setOpen(new Set([FAQ[index].items[0].q]));
  };

  const T = {
    tab: pick(phone, ct(22, 33, '800'), ct(15, 22, '800')),
    q: pick(phone, ct(23, 34, '800'), ct(16, 24, '800')),
    short: pick(phone, ct(21, 31, '800'), ct(15, 22, '800')),
    long: pick(phone, ct(19, 28, '700'), ct(14, 21, '700')),
  };
  const icon = phone ? 22 : 28;

  return (
    <CampSection phone={phone} bg={CAMP.white} style={phone ? styles.sectionPhone : styles.section}>
      <View style={[styles.wrap, phone ? styles.gap20 : styles.gap28]}>
        <View style={phone ? null : styles.titleBox}>
          <CampTitle phone={phone} color={CAMP.brand}>자주 묻는 질문</CampTitle>
        </View>
        <View style={[styles.list, phone ? styles.gap20 : styles.gap36]}>
          <View style={[styles.tabs, phone && styles.tabsPhone]} accessibilityRole="tablist">
            {FAQ.map((group, index) => {
              const active = index === tab;
              return (
                <Pressable
                  key={group.label}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  onPress={() => pickTab(index)}
                  style={({ pressed }) => [styles.tab, phone && styles.tabPhone, active ? styles.tabOn : styles.tabOff, pressed && styles.pressed]}
                >
                  <Text style={[T.tab, active ? styles.white : styles.tabText]}>{group.label}</Text>
                </Pressable>
              );
            })}
          </View>
          <View>
            {FAQ[tab].items.map((item) => {
              const expanded = open.has(item.q);
              return (
                <View key={item.q} style={[styles.item, expanded && (phone ? styles.itemOpenPhone : styles.itemOpen)]}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded }}
                    onPress={() => toggle(item.q)}
                    style={({ pressed }) => [styles.qRow, phone && styles.qRowPhone, pressed && styles.pressed]}
                  >
                    <Text style={[T.q, styles.flex, expanded ? styles.brand : styles.ink]}>{item.q}</Text>
                    <Image
                      source={{ uri: campImg(expanded ? 'faq-collapse.svg' : 'faq-expand.svg') }}
                      style={{ width: icon, height: icon }}
                      accessibilityElementsHidden
                      importantForAccessibility="no"
                    />
                  </Pressable>
                  {expanded ? (
                    <View style={[styles.answer, phone && styles.answerPhone]}>
                      <Text style={[T.short, styles.ink]}>{item.short}</Text>
                      <Text style={[T.long, styles.answerText]}>{item.long}</Text>
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        </View>
      </View>
    </CampSection>
  );
}

const styles = StyleSheet.create({
  section: { paddingTop: 90, paddingBottom: 120 },
  sectionPhone: { paddingTop: 48, paddingBottom: 56 },
  wrap: { width: '100%', alignItems: 'center' },
  titleBox: { paddingBottom: 16 },
  list: { width: '100%', maxWidth: 1080 },
  gap20: { gap: 20 },
  gap28: { gap: 28 },
  gap36: { gap: 36 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 14 },
  tabsPhone: { gap: 8 },
  tab: { paddingHorizontal: 30, paddingVertical: 14, borderRadius: 999 },
  tabPhone: { paddingHorizontal: 16, paddingVertical: 9 },
  tabOn: { backgroundColor: CAMP.brand },
  tabOff: { backgroundColor: '#f1eff7' },
  tabText: { color: '#55506e' },
  item: { borderBottomWidth: 1.5, borderBottomColor: '#dcd7ec' },
  itemOpen: { paddingBottom: 24 },
  itemOpenPhone: { paddingBottom: 16 },
  qRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 24 },
  qRowPhone: { paddingHorizontal: 4, paddingVertical: 16 },
  answer: { gap: 6, paddingHorizontal: 28, paddingVertical: 24, borderRadius: 20, backgroundColor: '#f3f0ff' },
  answerPhone: { paddingHorizontal: 16, paddingVertical: 16, borderRadius: 16 },
  answerText: { color: '#55506e' },
  flex: { flex: 1, minWidth: 0 },
  ink: { color: CAMP.ink },
  brand: { color: CAMP.brand },
  white: { color: CAMP.white },
  pressed: { opacity: 0.8 },
});
