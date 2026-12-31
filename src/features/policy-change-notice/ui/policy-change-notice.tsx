import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocation, useNavigate } from 'react-router-dom';

import { useAuth } from '@/entities/auth';
import { LEGAL_DOCS, PRIVACY_EFFECTIVE_DATE } from '@/entities/legal';
import { ActionButton, storybookTheme } from '@/shared/ui';

import { POLICY_NOTICE_SEEN_KEY, shouldShowPolicyNotice } from '../model/policy-notice-logic';

function readSeen(): boolean {
  try {
    return window.localStorage.getItem(POLICY_NOTICE_SEEN_KEY) !== null;
  } catch {
    return false;
  }
}

/**
 * 개인정보 처리방침 변경 안내. 화면 위쪽에 뜨는 작은 카드다(라우터 안에 한 번).
 * 아래쪽은 홈 화면 설치 안내가 쓰므로 겹치지 않게 위에 둔다.
 * "확인"이나 "자세히 보기"를 누르면 이 기기에서는 다시 뜨지 않는다. 언제 뜨는지는 model/policy-notice-logic.ts가 정한다.
 */
export function PolicyChangeNotice() {
  const { state } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [seen, setSeen] = useState(readSeen);
  // 렌더 중에 시계를 읽지 않게 처음 그릴 때의 시각을 잡아 둔다.
  const [now] = useState(() => Date.now());

  const role = state.status === 'authenticated' ? state.user.role : null;
  const joinedAt = state.status === 'authenticated' ? state.user.joinedAt : null;
  if (!shouldShowPolicyNotice({ role, pathname, seen, now, joinedAt })) return null;

  const markSeen = () => {
    try {
      window.localStorage.setItem(POLICY_NOTICE_SEEN_KEY, String(Date.now()));
    } catch {
      // 저장소를 못 써도 이번 화면에서는 닫는다.
    }
    setSeen(true);
  };

  const openPrivacy = () => {
    markSeen();
    navigate(LEGAL_DOCS.privacy.path);
  };

  return (
    <View style={styles.anchor} pointerEvents="box-none">
      <View style={styles.card} accessibilityRole="alert" accessibilityLiveRegion="polite">
        <View style={styles.copy}>
          <Text style={styles.title}>개인정보 처리방침이 {PRIVACY_EFFECTIVE_DATE}부터 바뀌어요</Text>
          <Text style={styles.body}>
            활동 그림을 만드는 업체(Higgsfield, 미국)를 처리 위탁·국외 이전 업체에 추가했어요. 그림책 모험대 기록과 주문·배송 정보의 보관 기간도 적었어요.
          </Text>
        </View>
        <View style={styles.actions}>
          <ActionButton label="자세히 보기" variant="ghost" size="sm" onPress={openPrivacy} />
          <ActionButton label="확인" variant="primary" size="sm" onPress={markSeen} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  anchor: {
    position: 'fixed' as 'absolute',
    left: 0,
    right: 0,
    top: 0,
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 'calc(12px + env(safe-area-inset-top))' as unknown as number,
    zIndex: storybookTheme.zIndex.overlay,
  },
  card: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    width: '100%',
    maxWidth: 560,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: storybookTheme.radius.card,
    borderWidth: 1,
    borderColor: storybookTheme.color.surfaceCardBorder,
    backgroundColor: storybookTheme.color.surfaceCard,
    ...storybookTheme.elevation.high,
  },
  copy: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 220,
    gap: 2,
  },
  title: {
    fontSize: storybookTheme.type.sm,
    fontWeight: storybookTheme.type.weight.semibold,
    color: storybookTheme.color.onLightHeading,
  },
  body: {
    fontSize: storybookTheme.type.xs,
    color: storybookTheme.color.onLightBody,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginLeft: 'auto',
  },
});
