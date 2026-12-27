import { type ReactNode, useEffect, useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { webColors as C } from '@/shared/ui';

import { WINTER_IMG, WinterBookExample, WinterReportExample, WinterSpread, WinterTrialReturnBanner } from './WinterExamples';
import { WinterFaq } from './WinterFaq';
import { WinterButton, WinterLink, tx } from './winter-kit';

/**
 * 프로그램 상세(Figma B 3208:20993, 모바일 3208:21477. 신청 완료 24879·24920).
 * 소개 → 한 주 미리보기 → 4주의 역할 → 리포트와 모험록 → 사전신청 가격 → 자주 묻는 질문 → 마지막 안내 순서다.
 * phone(720 미만)은 03 모바일 크기, 그 위는 01 크기다. 카드 줄은 폭이 모자라면 아래로 넘어간다.
 */

/** 가격 칸 위치. "사전신청 혜택 보기"가 여기로 내려간다. */
export const WINTER_PRICE_ANCHOR = 'winter-price';

/** 확정 가격(2026-12-27 토니). 주문 금액은 1월 4일 구매 때 서버가 다시 정한다. */
export const WINTER_PRICES = {
  BASIC: { name: '기본형', regular: '24,900원', prereg: '19,900원', discount: '5,000원 할인', desc: ['그림책 4편과 대화·창작 활동', '주간 보호자 리포트와 서재 속 디지털 모험록'] },
  PREMIUM: { name: '프리미엄', regular: '59,900원', prereg: '49,900원', discount: '10,000원 할인', desc: ['기본형 전체 + 아이 한 명의 맞춤 PDF', '실물 모험책 1권과 국내 기본 배송'] },
} as const;

const PREVIEW = [
  {
    image: '/winter/preview-read.webp',
    title: '01   동글이의 그림책을 읽어요',
    body: '여름에도 일할 곳을 찾아 나선 눈사람 동글이!\n궁금한 장면에서 큐돌이에게 질문하고,\n눈 오는 날 내가 뭘 하고 노는지도 말해요.',
    alt: '눈사람 동글이 그림책 장면',
  },
  {
    image: '/winter/preview-letter.webp',
    title: '02   동글이와 직접 이야기해요',
    body: '“넌 여름에 뭐 하고 놀아?” 편지에 답하고,\n사진마다 트럭 안에 있는 동글이에게\n아이도 물어봐요. “밖에 나오면 녹아?”',
    alt: '동글이가 보낸 편지',
  },
  {
    image: '/winter/preview-gift.webp',
    title: '03   나만의 여름을 선물해요',
    body: '“동글이에게 수박 수영장을 만들어 줄래!”\n아이의 말이 그림이 돼요. 선물을 보내면\n동글이가 그 안에서 노는 모습도 볼 수 있어요.',
    alt: '아이가 만든 수박 수영장 그림',
  },
];

/** 주간 리포트 카드 오른쪽 요일 줄. */
const REPORT_DAYS = [
  { day: '수요일   ·   비밀 우체국', quote: '“넌 왜 맨날 트럭 안에 있어?”', desc: '동글이에게 트럭 밖으로 나가지 않은 이유를 물었어요.', image: WINTER_IMG.wed },
  { day: '금요일   ·   상상력 연구소', quote: '“수박 껍질로 미끄럼틀도 만들어 줘!”', desc: '시원한 수영장에 동글이가 타고 놀 미끄럼틀을 더했어요.', image: WINTER_IMG.gift },
];

/** 리포트 칸 위치. 예시 화면에서 돌아오면 여기로 내려간다. */
const WINTER_REPORT_ANCHOR = 'winter-report';

const WEEKS = [
  { title: '1주차    꼬마 발명가', body: '동글이에게 여름을 선물해요.', bg: C.skyblue50 },
  { title: '2주차    마음을 잇는 친구', body: '친구 둘의 마음을 그림으로 전해요.', bg: C.pink100 },
  { title: '3주차    구름 연구원', body: '나만의 능력을 지닌 구름을 만들어요.', bg: C.yellow100 },
  { title: '4주차    그림책 작가', body: '잃어버린 꿈의 조각으로 결말을 지어요.', bg: C.green100 },
];

/** 시안 글자 크기. 왼쪽이 01(1920), 오른쪽이 03(390). */
function sizes(phone: boolean) {
  const pick = <T,>(desktop: T, mobile: T) => (phone ? mobile : desktop);
  return {
    heroChip: pick(tx(19, 29, '700'), tx(14, 21, '700')),
    heroTitle: pick(tx(46, 61, '900'), tx(26, 36, '900')),
    heroBody: pick(tx(24, 36, '500'), tx(16, 24, '500')),
    heroMeta: pick(tx(21, 32, '700'), tx(14, 21, '700')),
    heroButton: pick(tx(22, 33, '700'), tx(17, 26, '700')),
    heroNote: pick(tx(19, 29, '500'), tx(14, 21, '500')),
    eyebrow: pick(tx(20, 30, '700'), tx(14, 21, '700')),
    title: pick(tx(36, 50, '700'), tx(22, 31, '700')),
    cardTitle: pick(tx(24, 36, '700'), tx(18, 27, '700')),
    cardBody: pick(tx(19, 31, '400'), tx(15, 24, '400')),
    weekTitle: pick(tx(22, 33, '700'), tx(17, 26, '700')),
    weekBody: pick(tx(18, 28, '500'), tx(14, 21, '500')),
    note: pick(tx(17, 26, '400'), tx(13, 20, '400')),
    priceEyebrow: pick(tx(22, 33, '700'), tx(16, 24, '700')),
    priceTitle: pick(tx(35, 52, '900'), tx(21, 32, '900')),
    priceName: pick(tx(23, 35, '700'), tx(17, 26, '700')),
    priceChip: pick(tx(16, 24, '700'), tx(13, 20, '700')),
    priceRegular: pick(tx(21, 32, '400'), tx(15, 23, '400')),
    pricePrereg: pick(tx(36, 54, '900'), tx(25, 37, '900')),
    priceDesc: pick(tx(20, 30, '500'), tx(14, 21, '500')),
    priceNote: pick(tx(19, 29, '500'), tx(14, 21, '500')),
    priceButton: pick(tx(24, 36, '700'), tx(17, 26, '700')),
    subtitle: pick(tx(20, 32, '500'), tx(15, 23, '500')),
    blockTitle: pick(tx(21, 32, '700'), tx(16, 24, '700')),
    blockBody: pick(tx(18, 29, '500'), tx(14, 22, '500')),
    reportLabel: pick(tx(19, 29, '700'), tx(14, 21, '700')),
    reportHead: pick(tx(29, 42, '900'), tx(21, 31, '900')),
    reportDesc: pick(tx(19, 31, '400'), tx(14, 22, '400')),
    reportButton: pick(tx(19, 28, '700'), tx(15, 23, '700')),
    dayLabel: pick(tx(15, 22, '700'), tx(12, 18, '700')),
    dayQuote: pick(tx(19, 29, '700'), tx(14, 21, '700')),
    dayDesc: pick(tx(16, 25, '400'), tx(12, 18, '400')),
    weekendLabel: pick(tx(15, 23, '700'), tx(12, 18, '700')),
    weekendQuote: pick(tx(21, 32, '700'), tx(15, 23, '700')),
    appliedChip: pick(tx(19, 29, '700'), tx(15, 23, '700')),
    appliedTitle: pick(tx(34, 51, '700'), tx(25, 37, '900')),
    appliedBody: pick(tx(21, 32, '500'), tx(16, 24, '500')),
    appliedLink: pick(tx(22, 33, '700'), tx(16, 24, '700')),
    benefitTitle: tx(27, 40, '700'),
    benefitPrice: pick(tx(26, 39, '700'), tx(16, 24, '700')),
    finalButton: pick(tx(23, 35, '700'), tx(17, 26, '700')),
    finalLink: pick(tx(19, 29, '700'), tx(14, 21, '700')),
  };
}

type Example = 'report' | 'book' | null;

export function WinterDetail({
  phone,
  applied,
  onBenefits,
  onApply,
  onTrial,
  onOpenHistory,
  trialReturn = false,
  sale = false,
}: {
  phone: boolean;
  /** 이미 신청했으면 가격 칸 버튼이 신청 내역을 연다. */
  applied: boolean;
  onBenefits: () => void;
  onApply: () => void;
  onTrial: () => void;
  /** 신청 완료 배너(24879·24920)의 "내 신청 내역 확인하기". 없으면 신청했어도 처음 소개를 그대로 보여 준다. */
  onOpenHistory?: () => void;
  /** 체험 리포트에서 돌아온 경우. 맨 위에 B-07 배너를 띄운다. */
  trialReturn?: boolean;
  /**
   * 1/4부터 1/11까지 판매 기간. 신청 버튼이 구매 버튼이 되고 사전신청 문구를 구매 문구로 바꾼다.
   * 전단지 QR 주소(/winter?utm_source=flyer...)를 그대로 두고 화면만 바꾸려고 같은 페이지에서 나눈다.
   */
  sale?: boolean;
}) {
  const T = sizes(phone);
  const [example, setExample] = useState<Example>(null);
  const [returned, setReturned] = useState(false);

  // 예시를 열면 맨 위로, 닫으면 리포트 칸으로 스크롤한다. 주소는 바꾸지 않는다.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    if (example) {
      window.scrollTo({ top: 0 });
    } else if (returned) {
      document.getElementById(WINTER_REPORT_ANCHOR)?.scrollIntoView({ block: 'start' });
    }
  }, [example, returned]);

  const openExample = (next: Exclude<Example, null>) => {
    setReturned(false);
    setExample(next);
  };
  const closeExample = () => {
    setReturned(true);
    setExample(null);
  };

  if (example === 'report') {
    return <WinterReportExample phone={phone} onBack={closeExample} onOpenBook={() => openExample('book')} />;
  }
  if (example === 'book') {
    return <WinterBookExample phone={phone} onBack={closeExample} />;
  }

  // 판매 기간에는 접수 완료 배너 대신 처음 소개를 보인다. 할인은 구매 카드가 서버 값으로 보여 준다.
  const showApplied = !sale && applied && Boolean(onOpenHistory);

  return (
    <View style={[styles.body, phone && styles.bodyPhone]}>
      {trialReturn && !showApplied ? <WinterTrialReturnBanner phone={phone} onPress={onBenefits} /> : null}

      {showApplied && onOpenHistory ? (
        <AppliedBanner phone={phone} onOpenHistory={onOpenHistory} />
      ) : (
        /* 소개 */
        <View style={[styles.hero, phone && styles.heroPhone]}>
          <View style={[styles.heroText, phone && styles.heroTextPhone]}>
            <View style={[styles.heroChip, phone && styles.heroChipPhone]}>
              <Text style={[T.heroChip, styles.sky700]}>겨울방학 그림책 모험대 1기    ·    4~9세</Text>
            </View>
            <Text style={[T.heroTitle, styles.ink]} accessibilityRole="header" aria-level={1}>
              {'그림책을 읽었더니,\n주인공에게 편지가 왔어요!'}
            </Text>
            <Text style={[T.heroBody, styles.body700]}>
              {phone ? '방학 동안 읽을 책도, 읽고 나서 할 놀이도 큐돌이가 이끌어 주는 4주 독서 프로그램' : '방학 동안 읽을 책도, 읽고 나서 할 놀이도\n큐돌이가 이끌어 주는 4주 독서 프로그램'}
            </Text>
            {phone ? <HeroPhoto phone /> : null}
            <Text style={[T.heroMeta, styles.sky700]}>그림책 4편   ·   한 번에 10~20분   ·   주간 리포트</Text>
            <WinterButton label={sale ? '가격 보기   ↓' : '사전신청 혜택 보기   ↓'} onPress={onBenefits} height={phone ? 52 : 66} width={phone ? undefined : 316} text={T.heroButton} />
            <Text style={[T.heroNote, styles.body700]}>{sale ? '1월 11일까지 구매  ·  계좌이체 결제' : '지금은 0원  ·  1월 4일부터 유료 구매'}</Text>
          </View>
          {phone ? null : <HeroPhoto phone={false} />}
        </View>
      )}

      {/* 한 주 미리보기 */}
      <View style={phone ? styles.gap16 : styles.gap24}>
        <View style={phone ? styles.gap6 : styles.gap8}>
          <SectionHead phone={phone} eyebrow="첫 번째 그림책  ·  눈사람은 여름에 뭘 할까?" title={phone ? '그림책 한 권으로 일주일 동안\n이렇게 놀아요!' : '그림책 한 권으로 일주일 동안 이렇게 놀아요!'} />
          <Text style={[T.subtitle, styles.body700]}>눈사람 동글이가 녹지 않고 신나게 놀 수 있는 여름을 선물해 줄까요?</Text>
        </View>
        <View style={[styles.row, phone ? styles.stack16 : styles.gap22]}>
          {PREVIEW.map((item) => (
            <View key={item.title} style={[styles.previewCard, phone && styles.cardPhone]}>
              <Image source={{ uri: item.image }} resizeMode="cover" accessibilityLabel={item.alt} style={[styles.previewImage, phone && styles.previewImagePhone]} />
              <Text style={[T.cardTitle, styles.ink]}>{item.title}</Text>
              <Text style={[T.cardBody, styles.body700]}>{phone ? item.body.replace(/\n/g, ' ') : item.body}</Text>
            </View>
          ))}
        </View>
        <View style={[styles.block, phone && styles.blockPhone]}>
          <Text style={[T.blockTitle, styles.brand]}>독후활동은 큐돌이가 준비해요</Text>
          <Text style={[T.blockBody, styles.ink, !phone && styles.flex]}>부모님이 매번 놀이를 찾지 않아도 돼요. 큐돌이가 지난 대화를 떠올려 주고 이어서 할 놀이를 알려 줘요.</Text>
        </View>
      </View>

      {/* 4주의 역할 */}
      <View style={phone ? styles.gap12 : styles.gap18}>
        <SectionHead phone={phone} eyebrow="4주 모험 일정" title="매주 한 권, 매번 다른 역할로 만나요" />
        <View style={[styles.row, phone ? styles.stack8 : styles.gap16]}>
          {WEEKS.map((week) => (
            <View key={week.title} style={[styles.weekCard, { backgroundColor: week.bg }, phone && styles.weekCardPhone]}>
              <Text style={[T.weekTitle, styles.ink]}>{week.title}</Text>
              <Text style={[T.weekBody, styles.body700]}>{week.body}</Text>
            </View>
          ))}
        </View>
        <Text style={[T.note, styles.muted]}>2~4주차 세부 활동은 준비 과정에서 달라질 수 있어요.</Text>
      </View>

      {/* 주간 리포트와 디지털 모험록 */}
      <View nativeID={WINTER_REPORT_ANCHOR} style={phone ? styles.gap12 : styles.gap18}>
        <SectionHead
          phone={phone}
          eyebrow="한 주가 끝나면   ·   기본형과 프리미엄 모두 제공"
          title={phone ? '부모는 아이의 생각을 읽고,\n아이는 내 작품을 다시 만나요' : '부모는 아이의 생각을 읽고, 아이는 내 작품을 다시 만나요'}
        />
        <ReportCard
          phone={phone}
          tone="green"
          label="부모님을 위한 주간 독서 리포트"
          head={'수박 껍질을 보고 미끄럼틀을\n떠올렸대요'}
          desc="아이가 어떤 장면에서 무슨 말을 했는지, 그림에 어떤 생각을 더했는지 매주 확인해요. 아이와 이어서 나눌 질문도 받아 보세요."
          button="주간 리포트 예시 자세히 보기    →"
          onOpen={() => openExample('report')}
        >
          <View style={phone ? styles.gap8 : styles.gap12}>
            {REPORT_DAYS.map((item) => (
              <View key={item.day} style={[styles.dayRow, phone && styles.dayRowPhone]}>
                <Image source={{ uri: item.image }} resizeMode="cover" accessibilityElementsHidden importantForAccessibility="no" style={[styles.dayImage, phone && styles.dayImagePhone]} />
                <View style={[styles.flex, styles.gap4]}>
                  <Text style={[T.dayLabel, styles.brand]}>{item.day}</Text>
                  <Text style={[T.dayQuote, styles.ink]}>{item.quote}</Text>
                  <Text style={[T.dayDesc, styles.body700]}>{item.desc}</Text>
                </View>
              </View>
            ))}
            <View style={[styles.weekend, phone && styles.weekendPhone]}>
              <Text style={[T.weekendLabel, styles.green800]}>이번 주말, 이렇게 물어보세요</Text>
              <Text style={[T.weekendQuote, styles.ink]}>“우리도 저 수영장에 들어간다면 뭐부터 해 볼까?”</Text>
            </View>
          </View>
        </ReportCard>
        <ReportCard
          phone={phone}
          tone="yellow"
          label="아이를 위한 디지털 모험록"
          head={'내가 건넨 질문과 선물이\n한 주에 두 쪽씩 쌓여요'}
          desc={'왼쪽에는 동글이에게 한 질문, 오른쪽에는 내가 만든 선물과 동글이의 답장이 담겨요.\n서재의 ‘내 작품’에서 함께 펼쳐 보세요.'}
          button="모험록 예시 펼쳐 보기    →"
          onOpen={() => openExample('book')}
        >
          <WinterSpread phone={phone} size="card" />
        </ReportCard>
        <View style={[styles.block, styles.blockWide, phone && styles.blockPhone]}>
          <Text style={[T.blockTitle, styles.brand]}>아이의 모험을 책으로 간직하고 싶다면?</Text>
          <Text style={[T.blockBody, styles.ink, !phone && styles.flex]}>프리미엄은 네 주의 기록을 아이 한 명의 맞춤 PDF와 실물책 한 권으로 엮어 집으로 보내 드려요.</Text>
        </View>
      </View>

      {/* 사전신청 가격과 구성 */}
      <View nativeID={WINTER_PRICE_ANCHOR} style={[styles.price, phone && styles.pricePhone]}>
        <View>
          <Text style={[T.priceEyebrow, styles.brand]}>{sale ? '1월 4일 ~ 1월 11일   ·   구매' : '12월 28일 ~ 1월 3일   ·   사전신청'}</Text>
          <Text style={[T.priceTitle, styles.ink]} accessibilityRole="header" aria-level={2}>{sale ? '4주 이용권을 구매하세요' : '4주 이용권을 미리 신청하세요'}</Text>
        </View>
        <View style={[styles.row, phone ? styles.stack12 : styles.gap20]}>
          {(['BASIC', 'PREMIUM'] as const).map((key) => {
            const item = WINTER_PRICES[key];
            return (
              <View key={key} style={[styles.priceCard, phone && styles.priceCardPhone]}>
                <View style={styles.priceNameRow}>
                  <Text style={[T.priceName, styles.ink]}>{item.name}</Text>
                  <View style={[styles.priceChip, phone && styles.priceChipPhone]}>
                    <Text style={[T.priceChip, styles.ink]}>{item.discount}</Text>
                  </View>
                </View>
                <View style={styles.priceRow}>
                  <Text style={[T.priceRegular, styles.muted, styles.strike]} accessibilityLabel={`정가 ${item.regular}`}>{item.regular}</Text>
                  <Text style={[T.pricePrereg, styles.brand]} accessibilityLabel={`사전신청가 ${item.prereg}`}>{item.prereg}</Text>
                </View>
                <Text style={[T.priceDesc, styles.body700]}>{item.desc.join('\n')}</Text>
              </View>
            );
          })}
        </View>
        <Text style={[T.priceNote, styles.body700]}>
          {sale
            ? '사전신청한 이메일로 로그인하면 할인가로 구매할 수 있어요. 계좌이체로 결제하고, 4주 뒤 자동으로 결제되지 않아요.'
            : '사전신청은 무료예요. 1월 4일부터 신청한 이메일로 로그인하거나 가입해 구매를 결정하세요. 자동 결제되지 않아요.'}
        </Text>
        <WinterButton label={sale ? '이용권 구매하기    →' : applied ? '내 사전신청 보기    →' : '0원으로 사전신청하기    →'} onPress={onApply} height={phone ? 54 : 76} text={T.priceButton} />
      </View>

      {/* 자주 묻는 질문 */}
      <WinterFaq phone={phone} />

      {/* 마지막 안내 */}
      <View style={styles.final}>
        <WinterButton label={sale ? '1월 11일까지 구매하기   →' : applied ? '내 사전신청 보기   →' : '1월 3일까지 무료로 신청하기   →'} onPress={onApply} height={phone ? 54 : 70} width={phone ? undefined : 580} text={T.finalButton} />
        <View style={styles.finalLink}>
          <WinterLink label="먼저 무료 그림책을 체험해 볼게요   →" onPress={onTrial} text={T.finalLink} />
        </View>
      </View>
    </View>
  );
}

function SectionHead({ phone, eyebrow, title }: { phone: boolean; eyebrow: string; title: string }) {
  const T = sizes(phone);
  return (
    <View style={phone ? styles.gap6 : null}>
      <Text style={[T.eyebrow, styles.brand]}>{eyebrow}</Text>
      <Text style={[T.title, styles.ink]} accessibilityRole="header" aria-level={2}>{title}</Text>
    </View>
  );
}

/**
 * 리포트 칸 카드(21062). 왼쪽 420 폭에 설명과 흰 알약 버튼, 오른쪽에 예시 미리보기.
 * 오른쪽을 눌러도 예시가 열린다. 폰은 설명, 미리보기, 버튼 순으로 쌓는다.
 */
function ReportCard({
  phone,
  tone,
  label,
  head,
  desc,
  button,
  onOpen,
  children,
}: {
  phone: boolean;
  tone: 'green' | 'yellow';
  label: string;
  head: string;
  desc: string;
  button: string;
  onOpen: () => void;
  children: ReactNode;
}) {
  const T = sizes(phone);
  const pill = (
    <Pressable accessibilityRole="button" onPress={onOpen} style={({ pressed }) => [styles.pill, phone && styles.pillPhone, pressed && styles.pressed]}>
      <Text style={[T.reportButton, styles.brand]}>{button}</Text>
    </Pressable>
  );
  return (
    <View style={[styles.reportCard, tone === 'green' ? styles.reportGreen : styles.reportYellow, phone && styles.reportCardPhone]}>
      <View style={[styles.reportLeft, phone && styles.reportLeftPhone]}>
        <Text style={[T.reportLabel, tone === 'green' ? styles.green800 : styles.brand]}>{label}</Text>
        <Text style={[T.reportHead, styles.ink]}>{head}</Text>
        <Text style={[T.reportDesc, styles.body700]}>{phone ? desc.replace(/\n/g, ' ') : desc}</Text>
        {phone ? null : pill}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={button.replace(/\s*→$/, '')} onPress={onOpen} style={[styles.reportRight, phone && styles.reportRightPhone]}>
        {children}
      </Pressable>
      {phone ? pill : null}
    </View>
  );
}

/** 신청 완료 배너(24879, 모바일 24920). 접수 완료 칩, 구매 시작일, 신청 내역 링크, 가격 안내. */
function AppliedBanner({ phone, onOpenHistory }: { phone: boolean; onOpenHistory: () => void }) {
  const T = sizes(phone);
  const priceLine = `기본형  ${WINTER_PRICES.BASIC.prereg}      ·      프리미엄  ${WINTER_PRICES.PREMIUM.prereg}`;
  if (phone) {
    return (
      <View style={styles.gap12}>
        <View style={styles.appliedPhone}>
          <View style={styles.appliedChip}>
            <Text style={[T.appliedChip, styles.green800]}>그림책 모험대 1기   ·   접수 완료</Text>
          </View>
          <Text style={[T.appliedTitle, styles.ink]} accessibilityRole="header" aria-level={1}>{'1월 4일부터\n구매할 수 있어요.'}</Text>
          <HeroPhoto phone />
          <Text style={[T.appliedBody, styles.body700]}>{'사전신청한 이메일로 로그인하면\n할인된 가격으로 구매할 수 있어요.'}</Text>
          <WinterButton label="신청 내역 보기   →" onPress={onOpenHistory} height={50} text={T.appliedLink} />
        </View>
        <Text style={[T.benefitPrice, styles.brand, styles.centerText]}>{priceLine.replace(/\s{2,}/g, ' ').replace(' · ', '  ·  ')}</Text>
      </View>
    );
  }
  return (
    <View style={styles.gap24}>
      <View style={styles.applied}>
        <View style={styles.appliedText}>
          <View style={[styles.appliedChip, styles.appliedChipLg]}>
            <Text style={[T.appliedChip, styles.green800]}>그림책 모험대 1기   ·   접수 완료</Text>
          </View>
          <Text style={[T.appliedTitle, styles.ink]} accessibilityRole="header" aria-level={1}>1월 4일부터 구매할 수 있어요.</Text>
          <Text style={[T.appliedBody, styles.body700]}>사전신청한 보호자 이메일로 로그인하면 할인이 적용돼요.</Text>
          <WinterLink label="내 신청 내역 확인하기    →" onPress={onOpenHistory} text={T.appliedLink} />
        </View>
        <HeroPhoto phone={false} scale={0.67} />
      </View>
      <View style={styles.benefit}>
        <Text style={[T.benefitTitle, styles.ink]}>1월 4일부터 적용되는 4주 이용권 가격</Text>
        <Text style={[T.benefitPrice, styles.brand]}>{priceLine}</Text>
        <Text style={[T.appliedBody, styles.body700]}>사전신청한 이메일로 로그인하거나 가입해 주세요. 자동 결제되지 않아요.</Text>
      </View>
    </View>
  );
}

/** 기울인 흰 액자 사진과 노란 테이프. 03 모바일은 01을 0.583배로 줄인 크기, 신청 완료 배너는 0.67배다. */
function HeroPhoto({ phone, scale = 1 }: { phone: boolean; scale?: number }) {
  const k = (value: number) => value * scale;
  const scaled = scale === 1 ? null : {
    box: { width: k(506), height: k(368) },
    photo: { padding: k(16.1), borderRadius: k(23) },
    image: { width: k(427), height: k(276), borderRadius: k(23) },
    tape: { top: k(-30), left: k(151), width: k(228), height: k(37) },
  };
  return (
    <View style={[styles.photoBox, phone && styles.photoBoxPhone, scaled?.box]}>
      <View style={[styles.photo, phone && styles.photoPhone, scaled?.photo]}>
        <Image
          source={{ uri: '/guardian/winter-adventure.webp' }}
          resizeMode="cover"
          style={[styles.photoImage, phone && styles.photoImagePhone, scaled?.image]}
          accessibilityLabel="눈 덮인 산에서 그림책을 들고 뛰는 큐돌이"
        />
        <View style={[styles.tape, phone && styles.tapePhone, scaled?.tape]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ink: { color: C.neutral900 },
  body700: { color: C.neutral700 },
  muted: { color: C.neutral600 },
  brand: { color: C.purple600 },
  sky700: { color: C.skyblue700 },
  green800: { color: C.green800 },
  strike: { textDecorationLine: 'line-through' },
  flex: { flex: 1, minWidth: 0 },
  centerText: { textAlign: 'center' },
  pressed: { opacity: 0.8 },
  gap4: { gap: 4 },
  gap6: { gap: 6 },
  gap8: { gap: 8 },
  gap12: { gap: 12 },
  gap16: { gap: 16 },
  gap18: { gap: 18 },
  gap20: { gap: 20 },
  gap22: { gap: 22 },
  gap24: { gap: 24 },
  // 본문 - 1232 폭, 위아래 42, 칸 사이 62. 03 모바일은 좌우 20, 칸 사이 30.
  body: { width: '100%', maxWidth: 1232 + 48, alignSelf: 'center', paddingHorizontal: 24, paddingVertical: 42, gap: 62 },
  bodyPhone: { paddingHorizontal: 20, paddingVertical: 10, gap: 30 },
  // 카드 줄. 폭이 모자라면 아래로 넘어간다. 폰은 한 줄에 하나씩 쌓는다.
  // stack은 row 위에 덮어 쓰므로 wrap을 꼭 끈다. 세로 줄에 wrap이 남으면 카드가 글자 폭만큼만 줄어든다.
  row: { flexDirection: 'row', flexWrap: 'wrap' },
  stack8: { flexDirection: 'column', flexWrap: 'nowrap', gap: 8 },
  stack12: { flexDirection: 'column', flexWrap: 'nowrap', gap: 12 },
  stack16: { flexDirection: 'column', flexWrap: 'nowrap', gap: 16 },
  cardPhone: { flexBasis: 'auto', gap: 8 },
  // 소개 - 하늘색 50, 반지름 36, 안쪽 56/50, 글과 사진 사이 34.
  hero: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 34, paddingHorizontal: 56, paddingVertical: 50, borderRadius: 36, backgroundColor: C.skyblue50 },
  heroPhone: { flexDirection: 'column', alignItems: 'stretch', gap: 12, paddingHorizontal: 22, paddingVertical: 24, borderRadius: 24 },
  heroText: { flexGrow: 1, flexShrink: 1, flexBasis: 578, minWidth: 0, gap: 19, alignItems: 'flex-start' },
  heroTextPhone: { flexBasis: 'auto', gap: 12, alignItems: 'stretch' },
  heroChip: { alignSelf: 'flex-start', paddingHorizontal: 18, paddingVertical: 7, borderRadius: 999, backgroundColor: C.skyblue200 },
  heroChipPhone: { paddingHorizontal: 13, paddingVertical: 5 },
  photoBox: { width: 506, maxWidth: '100%', height: 368, alignItems: 'center', justifyContent: 'center', marginHorizontal: 'auto' },
  photoBoxPhone: { width: '100%', height: 215 },
  photo: {
    padding: 16.1,
    borderRadius: 23,
    backgroundColor: C.white,
    transform: [{ rotate: '4deg' }],
    ...webOnly({ filter: 'drop-shadow(0px 13.8px 16.1px rgba(48, 33, 105, 0.18))' }),
  },
  photoPhone: { padding: 9.4, borderRadius: 13.4 },
  photoImage: { width: 427, height: 276, borderRadius: 23 },
  photoImagePhone: { width: 249, height: 161, borderRadius: 13.4 },
  tape: { position: 'absolute', top: -30, left: 151, width: 228, height: 37, backgroundColor: C.yellow300, transform: [{ rotate: '-7deg' }] },
  tapePhone: { top: -17.5, left: 88, width: 133, height: 21.5 },
  // 한 주 미리보기 카드 - 396 폭, 그림 224 높이 반지름 20, 사이 14.
  previewCard: { flexGrow: 1, flexShrink: 1, flexBasis: 320, minWidth: 0, gap: 14 },
  previewImage: { width: '100%', height: 224, borderRadius: 20 },
  previewImagePhone: { height: 166 },
  // 보라 안내 상자 - 보라 50, 안쪽 24, 반지름 22, 사이 22. 리포트 칸 아래는 안쪽 26, 반지름 20, 사이 24.
  block: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 22, padding: 24, borderRadius: 22, backgroundColor: C.purple50 },
  blockWide: { gap: 24, padding: 26, borderRadius: 20 },
  blockPhone: { flexDirection: 'column', alignItems: 'stretch', gap: 6, padding: 16, borderRadius: 16 },
  // 4주의 역할 - 296×151, 반지름 18, 안쪽 21/24.
  // 280이면 데스크톱(1232)은 네 장 한 줄, 태블릿(약 770)은 두 장씩 두 줄. 240이면 태블릿에서 3+1로 갈라졌다.
  weekCard: { flexGrow: 1, flexShrink: 1, flexBasis: 280, minWidth: 0, minHeight: 151, gap: 14, paddingHorizontal: 21, paddingVertical: 24, borderRadius: 18 },
  weekCardPhone: { flexBasis: 'auto', minHeight: 0, gap: 5, paddingHorizontal: 16, paddingVertical: 14 },
  // 리포트 카드 - 안쪽 34, 반지름 22, 사이 38. 왼쪽 420, 오른쪽 나머지.
  reportCard: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 38, padding: 34, borderRadius: 22 },
  reportCardPhone: { flexDirection: 'column', alignItems: 'stretch', gap: 14, padding: 18, borderRadius: 20 },
  reportGreen: { backgroundColor: C.green100 },
  reportYellow: { backgroundColor: C.yellow100 },
  reportLeft: { flexGrow: 1, flexShrink: 1, flexBasis: 380, maxWidth: 420, minWidth: 0, gap: 13, alignItems: 'flex-start' },
  reportLeftPhone: { flexBasis: 'auto', maxWidth: '100%', gap: 8 },
  reportRight: { flexGrow: 2, flexShrink: 1, flexBasis: 520, minWidth: 0 },
  reportRightPhone: { flexBasis: 'auto' },
  pill: { height: 58, minWidth: 330, paddingHorizontal: 26, marginTop: 8, alignItems: 'center', justifyContent: 'center', borderRadius: 60, backgroundColor: C.white },
  pillPhone: { height: 50, minWidth: 0, marginTop: 0 },
  dayRow: { flexDirection: 'row', alignItems: 'center', gap: 18, padding: 16, borderRadius: 18, backgroundColor: C.white },
  dayRowPhone: { gap: 12, padding: 12, borderRadius: 14 },
  dayImage: { width: 115, height: 88, borderRadius: 10 },
  dayImagePhone: { width: 64, height: 64, borderRadius: 8 },
  weekend: { gap: 5, padding: 18, borderRadius: 14, backgroundColor: C.white },
  weekendPhone: { gap: 3, padding: 14, borderRadius: 12 },
  // 신청 완료 배너 - 하늘색 50, 좌우 48 위아래 32, 반지름 32, 사이 32. 가격 상자는 보라 50, 좌우 40 위아래 36, 반지름 24.
  applied: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 32, paddingHorizontal: 48, paddingVertical: 32, borderRadius: 32, backgroundColor: C.skyblue50 },
  appliedText: { flexGrow: 1, flexShrink: 1, flexBasis: 520, maxWidth: 710, minWidth: 0, gap: 18, alignItems: 'flex-start' },
  appliedPhone: { gap: 16, paddingHorizontal: 18, paddingVertical: 22, borderRadius: 24, backgroundColor: C.skyblue50 },
  appliedChip: { alignSelf: 'flex-start', paddingHorizontal: 13, paddingVertical: 5, borderRadius: 999, backgroundColor: C.green100 },
  appliedChipLg: { paddingHorizontal: 18, paddingVertical: 7 },
  benefit: { gap: 16, paddingHorizontal: 40, paddingVertical: 36, borderRadius: 24, backgroundColor: C.purple50 },
  // 사전신청 가격 - 보라 50, 반지름 26, 안쪽 36/34, 사이 24.
  price: { gap: 24, paddingHorizontal: 36, paddingVertical: 34, borderRadius: 26, backgroundColor: C.purple50 },
  pricePhone: { gap: 13, paddingHorizontal: 16, paddingVertical: 24, borderRadius: 20 },
  priceCard: { flexGrow: 1, flexShrink: 1, flexBasis: 420, minWidth: 0, gap: 14, paddingHorizontal: 26, paddingVertical: 24, borderRadius: 18, backgroundColor: C.white },
  priceCardPhone: { flexBasis: 'auto', gap: 9, paddingHorizontal: 16, paddingVertical: 18 },
  priceNameRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  priceChip: { paddingHorizontal: 15, paddingVertical: 6, borderRadius: 999, backgroundColor: C.yellow100 },
  priceChipPhone: { paddingHorizontal: 12, paddingVertical: 5 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 16, flexWrap: 'wrap' },
  final: { alignItems: 'center', gap: 14 },
  finalLink: { alignItems: 'center' },
});

function webOnly<T extends object>(style: T): object {
  return Platform.OS === 'web' ? style : {};
}
