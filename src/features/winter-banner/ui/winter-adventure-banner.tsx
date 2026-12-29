import { type ReactNode, useEffect, useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigate } from 'react-router-dom';

import { Icon, webColors as C } from '@/shared/ui';
import { useAuth } from '@/entities/auth';
import type { WinterEntryFrom } from '@/entities/analytics';
import { useWinterPreregSummary, winterBannerCta, type WinterBannerCta } from '@/entities/winter-prereg';
import { WINTER_ORDER_CLOSES_AT, WINTER_ORDER_OPENS_AT, fetchWinterOrderQuote } from '@/entities/winter-order';

import { shouldShowWinterBanner, winterAppliedBannerText, winterPreregStartText, winterPreregUntilText, winterReportTitle } from '../model/winter-banner';

const PHOTO = '/guardian/winter-adventure.webp';
const PHOTO_LABEL = '눈 덮인 산에서 그림책을 들고 뛰는 큐돌이';
// 리포트 배너(RPT-13 3196:26116) 그림. 피그마에서 받아 두 배 크기 webp로 줄였다.
const REPORT_ART = {
  summer: '/guardian/winter/report-work-summer.webp',
  icecream: '/guardian/winter/report-work-icecream.webp',
  cover: '/guardian/winter/report-cover-art.webp',
  qdori: '/guardian/winter/report-cover-qdori.webp',
};
/** 리포트 배너 폭이 이만큼은 돼야 오른쪽 그림(660×420)이 글과 겹치지 않는다. 좁으면 그림 없이 글과 버튼만 둔다. */
const REPORT_ART_MIN_WIDTH = 1100;

/**
 * 겨울방학 모험대 안내(피그마 사전신청 준비 테스크 A 3208:20799 · 20939 · 20965).
 * 보호자 홈과 완독 리포트가 같이 쓴다. 로그인한 보호자에게만, 기간 안에만 보인다(shouldShowWinterBanner).
 * 배너 전체와 화살표 링크가 같은 곳으로 간다. 주소와 문구는 사전신청 상태로 정한다(winterBannerCta).
 *  - 신청 전: 공통 상세(/winter?from=…). 홈은 편지 사진, 리포트는 아이 이름과 모험록 표지.
 *  - 신청 후: "사전신청 완료!" 배너. 신청 내역(/winter?view=me&back=…)으로 간다.
 *  - 오픈 전: 예고 문구만 두고 누를 수 없다.
 * from은 들어온 자리 통계용이다. 홈은 home_banner, 완독 리포트는 report.
 */
export function WinterAdventureBanner({ from, compact = false, childName = null }: {
  from: WinterEntryFrom;
  compact?: boolean;
  /** 완독 리포트에서 제목에 부를 아이 이름. 없으면 "아이가"로 쓴다. */
  childName?: string | null;
}) {
  const { state } = useAuth();
  const navigate = useNavigate();
  const token = state.status === 'authenticated' ? state.token : null;
  const role = state.status === 'authenticated' ? state.user.role : null;
  const visible = shouldShowWinterBanner(role);
  // 보이지 않을 때는 신청 내역을 묻지 않는다.
  const summary = useWinterPreregSummary(visible ? token : null);
  if (!visible) return null;
  const cta = winterBannerCta(summary.phase, summary.applied, from);
  if (cta.kind === 'applied') return <AppliedBanner cta={cta} token={token} compact={compact} onOpen={() => navigate(cta.path)} />;

  const report = from === 'report';
  const onOpen = cta.kind === 'teaser' ? null : () => navigate(cta.path);
  // 날짜는 사전 신청 상태 API 값으로 쓴다(못 읽으면 같은 날짜의 상수).
  const startText = winterPreregStartText(summary.opensAt);
  const untilText = winterPreregUntilText(summary.closesAt);
  if (report && cta.kind === 'apply') return <ReportBanner label={cta.label} childName={childName} compact={compact} onOpen={onOpen ?? (() => undefined)} />;
  return (
    <BannerFrame onOpen={onOpen} label={cta.kind === 'teaser' ? undefined : cta.label} style={[styles.winter, !report && styles.winterHome, compact && styles.winterCompact]}>
      <View style={styles.winterText}>
        <View style={styles.winterCopy}>
          <View style={styles.winterChip}>
            <Text style={styles.winterChipText}>그림책 모험대 1기</Text>
          </View>
          {report ? (
            <>
              <Text style={[styles.winterTitle, styles.reportTitle, compact && styles.winterTitleCompact]}>{winterReportTitle(childName)}</Text>
              <Text style={[styles.winterBody, styles.reportBodyOld, compact && styles.winterBodyCompact]}>매주 그림책을 읽고 만든 작품이 디지털 모험록에 쌓여요.</Text>
            </>
          ) : (
            <>
              <Text style={[styles.winterTitle, compact && styles.winterTitleCompact]}>방학 내내 “오늘은 또 뭐 해 주지?”</Text>
              <Text style={[styles.winterBody, compact && styles.winterBodyCompact]}>
                {'책 고르기부터 독후놀이까지 준비해 뒀어요.\n매주 아이가 읽은 그림책 속 친구에게서 편지가 도착해요.'}
              </Text>
            </>
          )}
        </View>
        {cta.kind === 'teaser' && startText ? <Text style={styles.winterAccent}>{startText}</Text> : null}
        {cta.kind === 'apply' && !report && untilText ? <Text style={styles.winterAccent}>{untilText}</Text> : null}
        {cta.kind === 'teaser' ? null : <ArrowLink label={cta.label} />}
      </View>
      {compact ? null : report ? <AdventureBookCover /> : <TiltedPhoto />}
    </BannerFrame>
  );
}

/**
 * 완독 리포트 배너(RPT-13 3196:26116). 한 줄 설명과 보라 버튼, 오른쪽에 작품 사진 두 장과 모험록 표지, 분홍 "실물책 증정" 띠.
 * 리포트는 좁은 칸에서도 쓰여 compact로 부른다. 그래서 그림은 compact와 상관없이 배너 실제 폭으로 정한다.
 */
function ReportBanner({ label, childName, compact, onOpen }: { label: string; childName: string | null; compact: boolean; onOpen: () => void }) {
  const [width, setWidth] = useState(0);
  const art = width >= REPORT_ART_MIN_WIDTH;
  const small = compact && !art;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
      onPress={onOpen}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={({ pressed }) => [styles.winter, styles.reportFlat, small && styles.winterCompact, art && styles.reportWide, pressed && styles.pressed]}
    >
      <View style={[styles.reportText, art && styles.reportTextWide]}>
        <View style={styles.reportCopy}>
          <View style={[styles.winterChip, styles.reportChip]}>
            <Text style={styles.winterChipText}>그림책 모험대 1기</Text>
          </View>
          <Text style={[styles.winterTitle, small && styles.winterTitleCompact]}>{winterReportTitle(childName)}</Text>
          <Text style={[styles.reportBody, small && styles.winterBodyCompact]}>매주 그림책을 읽고 만든 작품이 디지털 모험록에 쌓여요.</Text>
        </View>
        <View style={styles.reportButton}>
          <Text style={styles.reportButtonText}>{label}</Text>
          <Icon name="next" size={22} color={C.white} strokeWidth={2.4} />
        </View>
      </View>
      {art ? <ReportArt /> : null}
    </Pressable>
  );
}

/** 오른쪽 그림 묶음. 피그마 660×420 칸 좌표를 그대로 쓴다(작품 사진 두 장 → 표지 → 분홍 띠 순서로 겹친다). */
function ReportArt() {
  return (
    <View style={styles.artLayer} pointerEvents="none">
      <View style={styles.artBox}>
        <WorkPhoto uri={REPORT_ART.summer} style={styles.workLeft} rotate="-6deg" label="아이 작품 예시. 여름휴가" />
        <WorkPhoto uri={REPORT_ART.icecream} style={styles.workRight} rotate="6deg" label="아이 작품 예시. 아이스크림 가게" />
        <View style={styles.coverSlot}>
          <View style={styles.cover}>
            <Image source={{ uri: REPORT_ART.cover }} resizeMode="cover" style={styles.coverArt} accessibilityLabel="모험록 표지 예시. 큐돌이의 눈나라 모험" />
            <Image source={{ uri: REPORT_ART.qdori }} resizeMode="cover" style={styles.coverQdori} />
            <View style={styles.coverSpine} />
            <Text style={styles.coverTitle} dataSet={{ hand: 'true' }}>{'큐돌이의\n눈나라 모험'}</Text>
          </View>
        </View>
        <View style={styles.premiumBadge}>
          <Text style={styles.premiumBadgeText}>프리미엄 멤버십 실물책 증정</Text>
        </View>
      </View>
    </View>
  );
}

function WorkPhoto({ uri, style, rotate, label }: { uri: string; style: object; rotate: string; label: string }) {
  return (
    <View style={[styles.workSlot, style]}>
      <View style={[styles.workCard, { transform: [{ rotate }] }]}>
        <Image source={{ uri }} resizeMode="cover" style={styles.workImage} accessibilityLabel={label} />
      </View>
    </View>
  );
}

/**
 * 신청한 보호자에게 홈과 리포트 공통으로 보이는 배너(HOME-07B 3176:10725). 신청 전 홈 배너와 같은 틀에 문구와 링크만 바꾼다.
 * 날짜는 구매 견적(quote)의 판매 시작과 마감으로 쓴다. 견적을 못 읽으면 같은 날짜의 상수를 쓴다.
 */
function AppliedBanner({ cta, token, compact, onOpen }: { cta: Extract<WinterBannerCta, { kind: 'applied' }>; token: string | null; compact: boolean; onOpen: () => void }) {
  const [sale, setSale] = useState<{ opensAt: string; closesAt: string } | null>(null);
  useEffect(() => {
    if (!token) return undefined;
    let alive = true;
    fetchWinterOrderQuote(token)
      .then((quote) => alive && setSale({ opensAt: quote.opensAt, closesAt: quote.closesAt }))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [token]);
  const copy = winterAppliedBannerText(sale?.opensAt ?? WINTER_ORDER_OPENS_AT, sale?.closesAt ?? WINTER_ORDER_CLOSES_AT);
  return (
    <BannerFrame onOpen={onOpen} label={cta.label} style={[styles.winter, styles.winterHome, compact && styles.winterCompact]}>
      <View style={styles.winterText}>
        <View style={styles.winterCopy}>
          <View style={styles.appliedChip}>
            <Text style={styles.appliedChipText}>그림책 모험대 1기  ·  접수 완료</Text>
          </View>
          <Text style={[styles.winterTitle, compact && styles.winterTitleCompact]}>{copy.title}</Text>
          <Text style={[styles.winterBody, compact && styles.winterBodyCompact]}>{copy.body}</Text>
        </View>
        <ArrowLink label={cta.label} />
      </View>
      {compact ? null : <TiltedPhoto />}
    </BannerFrame>
  );
}

/** 배너 전체가 링크다. 오픈 전처럼 갈 곳이 없으면 그냥 띠로 둔다. */
function BannerFrame({ onOpen, label, style, children }: { onOpen: (() => void) | null; label?: string; style: object; children: ReactNode }) {
  if (!onOpen) return <View style={style}>{children}</View>;
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={label} onPress={onOpen} style={({ pressed }) => [style, pressed && styles.pressed]}>
      {children}
    </Pressable>
  );
}

function ArrowLink({ label }: { label: string }) {
  return (
    <View style={styles.link}>
      <Text style={styles.winterAccent}>{label}</Text>
      <Icon name="next" size={22} color={C.skyblue600} strokeWidth={2.4} />
    </View>
  );
}

/** 흰 테두리를 두르고 4도 기울인 그림책 사진. 위에 노란 테이프를 -3도로 붙인다. */
function TiltedPhoto() {
  return (
    <View style={styles.photoBox}>
      <View style={styles.photo}>
        <Image source={{ uri: PHOTO }} resizeMode="cover" style={styles.photoImage} accessibilityLabel={PHOTO_LABEL} />
        <View style={styles.tape} />
      </View>
    </View>
  );
}

/** 서재에 쌓이는 모험록 표지 예시(3208:20953). 뒤표지 · 속지 · 앞표지 · 표지 그림 · 책등을 겹친다. */
function AdventureBookCover() {
  return (
    <View style={styles.book}>
      <View style={styles.bookBack} />
      <View style={styles.bookPage} />
      <View style={styles.bookFront} />
      <Image source={{ uri: PHOTO }} resizeMode="cover" style={styles.bookArt} accessibilityLabel={`모험록 표지 예시. ${PHOTO_LABEL}`} />
      <View style={styles.bookSpine} />
    </View>
  );
}

function webOnly<T extends object>(style: T): object {
  return Platform.OS === 'web' ? style : {};
}

/** 보호자 대시보드 글자 단계(parent-dashboard-kit dashText)와 같은 값. 위젯을 feature에서 쓸 수 없어 필요한 것만 옮겼다. */
const text = {
  h3: { fontSize: 32, lineHeight: 42, fontWeight: '800' as const },
  bodyMRegular: { fontSize: 20, lineHeight: 30, fontWeight: '400' as const },
  bodyM: { fontSize: 20, lineHeight: 30, fontWeight: '700' as const },
  bodyS: { fontSize: 17, lineHeight: 26, fontWeight: '700' as const },
  bodySRegular: { fontSize: 17, lineHeight: 26, fontWeight: '400' as const },
};

// 피그마 purple/800, purple/900. webColors에 없는 단계라 여기만 쓴다.
const COVER_PURPLE_800 = '#40278a';
const COVER_PURPLE_900 = '#302068';

const shadow = webOnly({ filter: 'drop-shadow(0px 12px 14px rgba(48, 33, 105, 0.18))' });

const styles = StyleSheet.create({
  // 시안 겨울방학 모험대 안내 - 반지름 32, 왼쪽 44 · 오른쪽 36 · 위아래 44, 문구와 그림 사이 40.
  winter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 40,
    paddingLeft: 44,
    paddingRight: 36,
    paddingVertical: 44,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: C.purple200,
    backgroundColor: C.skyblue100,
    ...webOnly({ backgroundImage: `linear-gradient(155deg, ${C.skyblue50} 8%, ${C.skyblue200} 92%)` }),
  },
  // 홈 배너(HOME-00B · 07B)는 하늘 100 단색이다. 리포트 배너는 그라데이션을 그대로 둔다.
  winterHome: { ...webOnly({ backgroundImage: 'none' }) },
  winterCompact: { paddingLeft: 20, paddingRight: 20, paddingVertical: 24, borderRadius: 24 },
  winterText: { flex: 1, minWidth: 0, gap: 24, alignItems: 'flex-start' },
  winterCopy: { gap: 14, alignItems: 'flex-start', alignSelf: 'stretch' },
  winterChip: { height: 34, paddingHorizontal: 24, borderRadius: 16, backgroundColor: C.skyblue500, alignItems: 'center', justifyContent: 'center' },
  winterChipText: { ...text.bodyS, color: C.white },
  winterTitle: { ...text.h3, color: C.neutral900 },
  winterTitleCompact: { fontSize: 24, lineHeight: 34 },
  winterBody: { ...text.bodyMRegular, color: C.neutral700 },
  winterBodyCompact: { ...text.bodySRegular },
  // 리포트 배너(A-04)는 제목 Bold · 본문 Medium, 자간 -2%.
  reportTitle: { fontWeight: '700', letterSpacing: -0.64 },
  reportBodyOld: { fontWeight: '500', letterSpacing: -0.4 },

  // RPT-13 리포트 배너. 글 묶음 gap 32, 문구 gap 20, 칩은 하늘 700, 설명 22/32, 버튼은 보라 500 높이 56.
  // RPT-13 시안 배경은 하늘 100 단색이다. 홈 배너의 그라데이션은 그대로 둔다.
  reportFlat: webOnly({ backgroundImage: 'none' }),
  reportWide: { minHeight: 497, paddingRight: 0 },
  reportText: { flex: 1, minWidth: 0, gap: 32, alignItems: 'flex-start' },
  reportTextWide: { maxWidth: 520 },
  reportCopy: { gap: 20, alignItems: 'flex-start', alignSelf: 'stretch' },
  reportChip: { backgroundColor: C.skyblue700 },
  reportBody: { fontSize: 22, lineHeight: 32, fontWeight: '400', color: C.neutral700 },
  reportButton: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 56, paddingHorizontal: 28, borderRadius: 999, backgroundColor: C.purple500 },
  reportButtonText: { ...text.bodyS, color: C.neutral50 },
  artLayer: { position: 'absolute', top: 0, bottom: 0, right: 13, width: 660, justifyContent: 'center' },
  artBox: { width: 660, height: 420 },
  workSlot: { position: 'absolute', width: 266.4, height: 195.2, alignItems: 'center', justifyContent: 'center' },
  workLeft: { left: 6.8, top: 27.4 },
  workRight: { left: 376.8, top: 177.4 },
  workCard: { width: 250, height: 170, padding: 10, borderRadius: 12, backgroundColor: C.white, ...webOnly({ filter: 'drop-shadow(0px 8px 10px rgba(48, 33, 105, 0.16))' }) },
  workImage: { width: 230, height: 150, borderRadius: 6 },
  coverSlot: { position: 'absolute', left: 193, top: 13.4, width: 286, height: 342.6, alignItems: 'center', justifyContent: 'center' },
  cover: {
    width: 264,
    height: 325,
    overflow: 'hidden',
    borderTopLeftRadius: 10,
    borderBottomLeftRadius: 10,
    borderTopRightRadius: 24,
    borderBottomRightRadius: 24,
    backgroundColor: COVER_PURPLE_800,
    transform: [{ rotate: '4deg' }],
    ...webOnly({ boxShadow: '0px 12px 28px rgba(48, 33, 105, 0.22)' }),
  },
  coverArt: { position: 'absolute', left: 0, top: -3, width: 264, height: 330 },
  coverQdori: { position: 'absolute', left: 48, top: 149, width: 169, height: 169, ...webOnly({ mixBlendMode: 'multiply' }) },
  coverSpine: { position: 'absolute', left: 0, top: 0, width: 10, height: 325, opacity: 0.45, backgroundColor: COVER_PURPLE_900 },
  // 피그마 손글씨체(Ownglyph ryurue) 45, 줄 높이 1.25. data-hand 범위가 글꼴을 바꾼다(global.css).
  coverTitle: { position: 'absolute', left: 56.8, top: 25.3, fontSize: 45, lineHeight: 56.25, fontWeight: '400', color: C.white },
  premiumBadge: { position: 'absolute', left: 192.8, top: 344, paddingHorizontal: 18, paddingVertical: 6, borderRadius: 16, backgroundColor: C.pink500 },
  premiumBadgeText: { fontSize: 20, lineHeight: 30, fontWeight: '800', color: C.white },
  winterAccent: { ...text.bodyM, color: C.skyblue600 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pressed: { opacity: 0.85 },

  // 신청 후 배너(HOME-07B) 칩 - 하늘 500, 높이 28, 좌우 14, 14/21.4 Bold.
  appliedChip: { height: 28, paddingHorizontal: 14, borderRadius: 999, backgroundColor: C.skyblue500, alignItems: 'center', justifyContent: 'center' },
  appliedChipText: { fontSize: 14, lineHeight: 21.4, fontWeight: '700', color: C.white },

  // 사진은 흰 테두리 14, 반지름 20, 4도 기울임. 위에 노란 테이프를 -3도로 붙인다.
  photoBox: { width: 448, height: 329, alignItems: 'center', justifyContent: 'center' },
  photo: { padding: 14, borderRadius: 20, backgroundColor: C.neutral50, transform: [{ rotate: '4deg' }], ...shadow },
  photoImage: { width: 372, height: 240, borderRadius: 20 },
  tape: { position: 'absolute', top: -16, left: 114, width: 171, height: 32, backgroundColor: C.yellow300, transform: [{ rotate: '-3deg' }] },

  // 모험록 표지 예시 292×199.
  book: { width: 292, height: 199 },
  bookBack: { position: 'absolute', left: 7.8, top: 7.8, width: 284.2, height: 190.8, borderRadius: 11.7, backgroundColor: C.purple600 },
  bookPage: { position: 'absolute', left: 7.8, top: 5.8, width: 276.4, height: 184.9, borderRadius: 7.8, backgroundColor: C.white },
  bookFront: { position: 'absolute', left: 0, top: 0, width: 276.4, height: 183, borderRadius: 11.7, backgroundColor: C.purple500 },
  bookArt: { position: 'absolute', left: 31.2, top: 19.5, width: 225.8, height: 144, borderRadius: 11.7 },
  bookSpine: { position: 'absolute', left: 0, top: 0, width: 13.6, height: 183, borderTopLeftRadius: 11.7, borderBottomLeftRadius: 11.7, backgroundColor: C.purple600 },
});
