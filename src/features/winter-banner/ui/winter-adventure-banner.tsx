import { Image, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigate } from 'react-router-dom';

import { WebPillButton, webColors as C } from '@/shared/ui';
import { useAuth } from '@/entities/auth';
import type { WinterEntryFrom } from '@/entities/analytics';
import { useWinterPreregSummary, winterBannerCta } from '@/entities/winter-prereg';

import { shouldShowWinterBanner, winterProgramMoreUrl } from '../model/winter-banner';

/**
 * 겨울방학 모험대 안내(HOME-00 2795:1491). 하늘색 그라데이션 띠, 문구, 기울인 그림책 사진.
 * 보호자 홈과 완독 리포트가 같이 쓴다. 로그인한 보호자에게만, 기간 안에만 보인다(shouldShowWinterBanner).
 * 버튼 문구와 주소는 사전신청 상태로 정한다(winterBannerCta). 열리면 앱 안 /winter로 간다.
 * from은 들어온 자리 통계용이다. 홈은 home_banner, 완독 리포트는 report.
 */
export function WinterAdventureBanner({ from, compact = false }: { from: WinterEntryFrom; compact?: boolean }) {
  const { state } = useAuth();
  const navigate = useNavigate();
  const token = state.status === 'authenticated' ? state.token : null;
  const role = state.status === 'authenticated' ? state.user.role : null;
  const visible = shouldShowWinterBanner(role);
  // 보이지 않을 때는 신청 내역을 묻지 않는다.
  const summary = useWinterPreregSummary(visible ? token : null);
  if (!visible) return null;
  const cta = winterBannerCta(summary.phase, summary.applied, from);
  const moreUrl = winterProgramMoreUrl(from);
  return (
    <View style={[styles.winter, compact && styles.winterCompact]}>
      <View style={styles.winterText}>
        <View style={styles.winterCopy}>
          <View style={styles.winterChip}>
            <Text style={styles.winterChipText}>그림책 모험대 1기</Text>
          </View>
          <Text style={[styles.winterTitle, compact && styles.winterTitleCompact]}>방학 내내 “오늘은 또 뭐 해 주지?”</Text>
          <Text style={[styles.winterBody, compact && styles.winterBodyCompact]}>
            {'1월 한 달, 책 고르기부터 독후놀이까지 준비해 드려요.\n아이는 큐돌이와 함께 매주 새 그림책을 읽고 자기만의 작품을 만들어요.'}
          </Text>
        </View>
        {cta.kind === 'teaser' ? (
          <Text style={styles.winterAccent}>12월 28일 사전 신청 시작</Text>
        ) : (
          <View style={styles.winterCtaBlock}>
            {cta.kind === 'apply' ? <Text style={styles.winterAccent}>지금 결제 0원 · 1월 4일부터 할인가로 구매</Text> : null}
            <WebPillButton label={cta.label} size="md" onPress={() => navigate(cta.path)} arrow />
          </View>
        )}
        <Pressable
          accessibilityRole="link"
          accessibilityHint="Q-Story 소개 페이지가 새 창으로 열려요"
          onPress={() => { void Linking.openURL(moreUrl).catch(() => undefined); }}
          hitSlop={8}
          style={({ pressed }) => [styles.winterMore, pressed && styles.pressed]}
        >
          <Image source={{ uri: '/guardian/expand-triangle.svg' }} style={styles.winterMoreIcon} accessibilityElementsHidden importantForAccessibility="no" />
          <Text style={styles.winterAccent}>한 주 동안 어떻게 놀아요?</Text>
        </Pressable>
      </View>
      {compact ? null : (
        <View style={styles.winterPhotoBox}>
          <View style={styles.winterPhoto}>
            <Image source={{ uri: '/guardian/winter-adventure.webp' }} resizeMode="cover" style={styles.winterPhotoImage} accessibilityLabel="눈 덮인 산에서 그림책을 들고 뛰는 큐돌이" />
            <View style={styles.winterTape} />
          </View>
        </View>
      )}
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

const styles = StyleSheet.create({
  // 시안 겨울방학 모험대 안내 - 반지름 32, 왼쪽 44 · 오른쪽 36 · 위아래 44, 문구와 사진 사이 40.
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
    ...webOnly({ backgroundImage: `linear-gradient(154deg, ${C.skyblue50} 8%, ${C.skyblue200} 92%)` }),
  },
  winterCompact: { paddingLeft: 20, paddingRight: 20, paddingVertical: 24, borderRadius: 24 },
  winterText: { flex: 1, minWidth: 0, gap: 24, alignItems: 'flex-start' },
  winterCopy: { gap: 14, alignItems: 'flex-start' },
  winterChip: { height: 34, paddingHorizontal: 24, borderRadius: 16, backgroundColor: C.skyblue500, alignItems: 'center', justifyContent: 'center' },
  winterChipText: { ...text.bodyS, color: C.white },
  winterTitle: { ...text.h3, color: C.neutral900 },
  winterTitleCompact: { fontSize: 24, lineHeight: 34 },
  winterBody: { ...text.bodyMRegular, color: C.neutral700 },
  winterBodyCompact: { ...text.bodySRegular },
  winterAccent: { ...text.bodyM, color: C.skyblue600 },
  winterCtaBlock: { gap: 12, alignItems: 'flex-start' },
  winterMore: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  winterMoreIcon: { width: 16, height: 16 },
  pressed: { opacity: 0.85 },
  // 사진은 흰 테두리 14, 반지름 20, 4도 기울임. 위에 노란 테이프를 -3도로 붙인다.
  winterPhotoBox: { width: 448, height: 332, alignItems: 'center', justifyContent: 'center' },
  winterPhoto: {
    padding: 14,
    borderRadius: 20,
    backgroundColor: C.white,
    transform: [{ rotate: '4deg' }],
    ...webOnly({ filter: 'drop-shadow(0px 12px 14px rgba(48, 33, 105, 0.18))' }),
  },
  winterPhotoImage: { width: 372, height: 240, borderRadius: 20 },
  winterTape: {
    position: 'absolute',
    top: -16,
    left: 114,
    width: 171,
    height: 32,
    backgroundColor: C.yellow300,
    transform: [{ rotate: '-3deg' }],
  },
});
