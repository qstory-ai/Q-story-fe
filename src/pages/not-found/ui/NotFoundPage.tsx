import { Image, StyleSheet, Text, View } from 'react-native';
import { useNavigate } from 'react-router-dom';

import { AuthButton, AuthPage, authColors, enterFadeUp, useAuthScale } from '@/shared/ui';

/**
 * 매칭되지 않는 모든 경로에 대한 캐치올 - 이게 없으면 오타가 있거나 오래된 링크는 그냥 빈 페이지를 렌더링하게 된다.
 * 화면은 웹사이트 개편 시안 10의 오류 화면(손 흔드는 큐도리 + "404" 칩)을 따른다.
 */
export function NotFoundPage() {
  const navigate = useNavigate();
  const { px, font } = useAuthScale();
  const toHome = () => navigate('/');
  const illust = Math.max(160, px(288));

  return (
    <AuthPage topBar={{ onLogo: toHome, onBrowse: toHome }}>
      <View style={[styles.content, { paddingTop: px(110), paddingBottom: px(72), gap: px(24) }]}>
        {/* 장식 그림 - 화면 읽기는 제목으로 충분하다. */}
        <Image
          source={{ uri: '/auth/qdori.webp' }}
          resizeMode="contain"
          style={{ width: illust, height: illust * (196 / 192) }}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          aria-hidden
        />
        <View style={[styles.chip, { paddingHorizontal: px(22), paddingVertical: px(8), borderRadius: px(30) }]}>
          <Text style={[styles.chipText, { fontSize: font(30, 18) }]}>404</Text>
        </View>
        <Text accessibilityRole="header" aria-level={1} style={[styles.title, { fontSize: font(52, 26) }]}>
          이 페이지를 찾을 수 없어요
        </Text>
        <Text style={[styles.body, { fontSize: font(22, 15) }]}>주소가 바뀌었거나 잘못 입력된 것 같아요.</Text>
        <View style={{ marginTop: px(12) }}>
          <AuthButton label="처음 화면으로" arrow labelPx={24} heightPx={78} onPress={toHome} />
        </View>
      </View>
    </AuthPage>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', alignItems: 'center', paddingHorizontal: 16, ...enterFadeUp },
  chip: { backgroundColor: authColors.brandPage },
  chipText: { color: authColors.link, fontWeight: '800' },
  title: { color: authColors.text, fontWeight: '700', textAlign: 'center' },
  body: { color: authColors.textSecondary, textAlign: 'center' },
});
