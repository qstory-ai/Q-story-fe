import type { ReactNode } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigate } from 'react-router-dom';

import { Icon, webColors as C } from '@/shared/ui';
import { useAuth } from '@/entities/auth';
import type { WinterEntryFrom } from '@/entities/analytics';
import { useWinterPreregSummary, winterBannerCta, type WinterBannerCta } from '@/entities/winter-prereg';

import { shouldShowWinterBanner, winterReportTitle } from '../model/winter-banner';

const PHOTO = '/guardian/winter-adventure.webp';
const PHOTO_LABEL = '눈 덮인 산에서 그림책을 들고 뛰는 큐돌이';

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
  if (cta.kind === 'applied') return <AppliedBanner cta={cta} compact={compact} onOpen={() => navigate(cta.path)} />;

  const report = from === 'report';
  const onOpen = cta.kind === 'teaser' ? null : () => navigate(cta.path);
  return (
    <BannerFrame onOpen={onOpen} label={cta.kind === 'teaser' ? undefined : cta.label} style={[styles.winter, compact && styles.winterCompact]}>
      <View style={styles.winterText}>
        <View style={styles.winterCopy}>
          <View style={styles.winterChip}>
            <Text style={styles.winterChipText}>그림책 모험대 1기</Text>
          </View>
          {report ? (
            <>
              <Text style={[styles.winterTitle, styles.reportTitle, compact && styles.winterTitleCompact]}>{winterReportTitle(childName)}</Text>
              <Text style={[styles.winterBody, styles.reportBody, compact && styles.winterBodyCompact]}>
                {'매주 그림책 속 친구와 이야기하고, 나만의 작품을 만들어요.\n질문과 작품은 서재의 디지털 모험록에 남아요.\n프리미엄은 아이 한 명의 모험책 한 권을 집으로 보내 드려요.'}
              </Text>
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
        {cta.kind === 'teaser' ? <Text style={styles.winterAccent}>12월 28일 사전 신청 시작</Text> : null}
        {cta.kind === 'apply' && !report ? <Text style={styles.winterAccent}>1월 11일까지 사전 신청</Text> : null}
        {cta.kind === 'teaser' ? null : <ArrowLink label={cta.label} />}
      </View>
      {compact ? null : report ? <AdventureBookCover /> : <TiltedPhoto />}
    </BannerFrame>
  );
}

/** 신청한 보호자에게 홈과 리포트 공통으로 보이는 배너(A-05 3208:20965). 신청 버튼 대신 내역 확인으로 보낸다. */
function AppliedBanner({ cta, compact, onOpen }: { cta: Extract<WinterBannerCta, { kind: 'applied' }>; compact: boolean; onOpen: () => void }) {
  return (
    <BannerFrame onOpen={onOpen} label={cta.label} style={[styles.applied, compact && styles.appliedCompact]}>
      <View style={styles.appliedText}>
        <View style={styles.appliedChip}>
          <Text style={styles.appliedChipText}>겨울방학 그림책 모험대 1기</Text>
        </View>
        <Text style={[styles.appliedTitle, compact && styles.winterTitleCompact]}>그림책 모험대 사전신청 완료!</Text>
        <Text style={[styles.appliedBody, compact && styles.winterBodyCompact]}>1월 4일부터 사전신청 혜택으로 구매할 수 있어요.</Text>
        <View style={styles.appliedLink}>
          <Text style={styles.appliedLinkText}>{cta.label}</Text>
          <Icon name="next" size={24} color={C.purple600} strokeWidth={2.4} />
        </View>
      </View>
      {compact ? null : <TiltedPhoto small />}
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

/** 흰 테두리를 두르고 4도 기울인 그림책 사진. 위에 노란 테이프를 -3도로 붙인다. 신청 후 배너는 조금 작게 쓴다. */
function TiltedPhoto({ small = false }: { small?: boolean }) {
  return (
    <View style={small ? styles.photoBoxSmall : styles.photoBox}>
      <View style={[styles.photo, small && styles.photoSmall]}>
        <Image source={{ uri: PHOTO }} resizeMode="cover" style={small ? styles.photoImageSmall : styles.photoImage} accessibilityLabel={PHOTO_LABEL} />
        <View style={small ? styles.tapeSmall : styles.tape} />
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
  reportBody: { fontWeight: '500', letterSpacing: -0.4 },
  winterAccent: { ...text.bodyM, color: C.skyblue600 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pressed: { opacity: 0.85 },

  // 신청 후 배너(A-05) - 하늘색 50 바탕, 테두리 없음, 좌우 48 · 위아래 32, 문구와 사진 사이 32.
  applied: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 32,
    paddingHorizontal: 48,
    paddingVertical: 32,
    borderRadius: 32,
    backgroundColor: C.skyblue50,
  },
  appliedCompact: { paddingHorizontal: 20, paddingVertical: 24, borderRadius: 24 },
  appliedText: { flex: 1, minWidth: 0, maxWidth: 710, gap: 18, alignItems: 'flex-start' },
  appliedChip: { paddingHorizontal: 18, paddingVertical: 7, borderRadius: 100, backgroundColor: C.green100 },
  appliedChipText: { fontSize: 19, lineHeight: 29, fontWeight: '700', letterSpacing: -0.38, color: C.green800 },
  appliedTitle: { fontSize: 34, lineHeight: 51, fontWeight: '700', letterSpacing: -0.68, color: C.neutral900 },
  appliedBody: { fontSize: 21, lineHeight: 32, fontWeight: '500', letterSpacing: -0.42, color: C.neutral700 },
  appliedLink: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  appliedLinkText: { fontSize: 22, lineHeight: 33, fontWeight: '700', letterSpacing: -0.44, color: C.purple600 },

  // 사진은 흰 테두리 14, 반지름 20, 4도 기울임. 위에 노란 테이프를 -3도로 붙인다.
  photoBox: { width: 448, height: 329, alignItems: 'center', justifyContent: 'center' },
  photo: { padding: 14, borderRadius: 20, backgroundColor: C.neutral50, transform: [{ rotate: '4deg' }], ...shadow },
  photoImage: { width: 372, height: 240, borderRadius: 20 },
  tape: { position: 'absolute', top: -16, left: 114, width: 171, height: 32, backgroundColor: C.yellow300, transform: [{ rotate: '-3deg' }] },
  // 신청 후 배너는 같은 사진을 0.77배로 쓴다(테두리 10.8, 사진 287×186).
  photoBoxSmall: { width: 340, height: 248, alignItems: 'center', justifyContent: 'center' },
  photoSmall: { padding: 11, borderRadius: 15.5, backgroundColor: C.white },
  photoImageSmall: { width: 287, height: 186, borderRadius: 15.5 },
  tapeSmall: { position: 'absolute', top: -12, left: 101, width: 153, height: 25, backgroundColor: C.yellow300, transform: [{ rotate: '-3deg' }] },

  // 모험록 표지 예시 292×199.
  book: { width: 292, height: 199 },
  bookBack: { position: 'absolute', left: 7.8, top: 7.8, width: 284.2, height: 190.8, borderRadius: 11.7, backgroundColor: C.purple600 },
  bookPage: { position: 'absolute', left: 7.8, top: 5.8, width: 276.4, height: 184.9, borderRadius: 7.8, backgroundColor: C.white },
  bookFront: { position: 'absolute', left: 0, top: 0, width: 276.4, height: 183, borderRadius: 11.7, backgroundColor: C.purple500 },
  bookArt: { position: 'absolute', left: 31.2, top: 19.5, width: 225.8, height: 144, borderRadius: 11.7 },
  bookSpine: { position: 'absolute', left: 0, top: 0, width: 13.6, height: 183, borderTopLeftRadius: 11.7, borderBottomLeftRadius: 11.7, backgroundColor: C.purple600 },
});
