import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { CampFaq } from './camp/CampFaq';
import { CampFinal } from './camp/CampFinal';
import { CampFirstBook } from './camp/CampFirstBook';
import { CampHero, CampStickyBar } from './camp/CampHero';
import { CampPad } from './camp/CampPad';
import { CampPain } from './camp/CampPain';
import { CampPlan } from './camp/CampPlan';
import { CampPrice } from './camp/CampPrice';
import { CampRecord } from './camp/CampRecord';
import { CampStart } from './camp/CampStart';
import { CampWeeks } from './camp/CampWeeks';
import { WinterAppliedDetail } from './WinterAppliedDetail';
import { WinterBookExample, WinterReportExample, WinterTrialReturnBanner } from './WinterExamples';

export { WINTER_PRICES, WINTER_PRICE_ANCHOR } from './winter-prices';

/**
 * 프로그램 상세 수정안 3(Figma CAMP-01F 3371:11898).
 * 첫 화면 → 방학 고민 세 칸 → 첫 번째 그림책 → 4주 일정 → 언제 시작하면 좋을까요 → 아이의 기록 → 이용권 → 자주 묻는 질문 → 마지막 안내 순서다.
 * 칸마다 camp/ 아래 파일 하나다. 화면 아래에는 신청 바가 붙어 있다.
 * phone(720 미만)은 칸마다 글을 한 줄로 쌓고 그림은 폭에 맞게 줄인다.
 */

type Example = 'report' | 'book' | null;

/** 리포트 칸 위치. 예시 화면에서 돌아오면 여기로 내려간다. */
const WINTER_RECORD_ANCHOR = 'winter-record';

export function WinterDetail({
  phone,
  applied,
  onBenefits,
  onApply,
  onTrial,
  trialReturn = false,
  sale = false,
  saleOpen = false,
  onBack,
}: {
  phone: boolean;
  /** 이미 신청했으면 신청 버튼이 신청 내역을 연다. */
  applied: boolean;
  onBenefits: () => void;
  onApply: () => void;
  onTrial: () => void;
  /** 체험 리포트에서 돌아온 경우. 맨 위에 B-07 배너를 띄운다. */
  trialReturn?: boolean;
  /**
   * 1/4부터 1/11까지 판매 기간. 신청 버튼이 구매 버튼이 되고 사전 신청 문구를 구매 문구로 바꾼다.
   * 전단지 QR 주소(/winter?utm_source=flyer...)를 그대로 두고 화면만 바꾸려고 같은 페이지에서 나눈다.
   */
  sale?: boolean;
  /** 구매 기간이 열렸는지. 열리면 신청한 보호자도 접수 후 화면 대신 상세를 본다. */
  saleOpen?: boolean;
  /** 첫 화면 왼쪽 위 돌아가기. 들어온 곳(홈, 리포트, 첫 화면)은 부르는 쪽이 정한다. */
  onBack?: () => void;
}) {
  const [example, setExample] = useState<Example>(null);
  const [returned, setReturned] = useState(false);

  // 예시를 열면 맨 위로, 닫으면 기록 칸으로 스크롤한다. 주소는 바꾸지 않는다.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    if (example) {
      window.scrollTo({ top: 0 });
    } else if (returned) {
      document.getElementById(WINTER_RECORD_ANCHOR)?.scrollIntoView({ block: 'start' });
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

  // 판매 기간에는 접수 완료 화면을 쓰지 않는다. 할인은 구매 카드가 서버 값으로 보여 준다.
  // 신청한 보호자는 긴 상세 대신 접수 후 화면(CAMP-01B)을 본다.
  if (!sale && !saleOpen && applied) return <WinterAppliedDetail phone={phone} onBack={onBack} />;
  const barLabel = sale ? ' 이용권 구매하기' : applied ? ' 내 사전 신청 보기' : ' 사전 신청하기';
  // 시안 3393:12279. 신청 전에만 할인 문구를 앞에 붙인다(폰은 CampStickyBar가 뺀다).
  const barLead = sale || applied ? undefined : '최대 10,000원 할인';

  return (
    <View style={[styles.page, phone ? styles.pagePhone : null]}>
      {trialReturn ? (
        <View style={[styles.trial, phone && styles.trialPhone]}>
          <WinterTrialReturnBanner phone={phone} onPress={onBenefits} />
        </View>
      ) : null}

      <CampHero phone={phone} sale={sale} applied={applied} onBenefits={onBenefits} onBack={onBack} />
      <CampPain phone={phone} />
      <CampPlan phone={phone} />
      <CampPad phone={phone} />
      <CampFirstBook phone={phone} />
      <CampWeeks phone={phone} />
      <CampStart phone={phone} />
      <View nativeID={WINTER_RECORD_ANCHOR}>
        <CampRecord phone={phone} onOpenReport={() => openExample('report')} onOpenBook={() => openExample('book')} />
      </View>
      <CampPrice phone={phone} sale={sale} applied={applied} onApply={onApply} />
      <CampFaq phone={phone} />
      <CampFinal phone={phone} sale={sale} applied={applied} onApply={onApply} onTrial={onTrial} />

      <CampStickyBar phone={phone} label={barLabel} lead={barLead} onPress={onApply} />
    </View>
  );
}

const styles = StyleSheet.create({
  // 아래 고정 신청 바(96, 폰 64)에 마지막 칸이 가리지 않게 바닥을 띄운다.
  page: { width: '100%', paddingBottom: 96 + 24 },
  pagePhone: { paddingBottom: 64 + 16 },
  trial: { width: '100%', maxWidth: 1232 + 48, alignSelf: 'center', paddingHorizontal: 24, paddingTop: 24 },
  trialPhone: { paddingHorizontal: 20, paddingTop: 12 },
});
