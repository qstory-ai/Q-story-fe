import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useLocation, useNavigate } from 'react-router-dom';

import { WebTopBar, webColors as C } from '@/shared/ui';
import { unsubscribeMail } from '@/entities/winter-prereg';

// 겨울 사전신청 카드 모양을 그대로 쓴다(같은 메일에서 넘어오는 화면이라 모양을 맞춘다).
import { CardButton, NoticeCard } from './winter-card';
import { WinterSize } from './winter-kit';
import { UNSUBSCRIBE_FAILED_COPY, readUnsubscribeToken, unsubscribeDoneCopy, type UnsubscribeCopy } from '../model/unsubscribe-copy';

/**
 * 메일 하단 수신 거부 링크가 여는 화면. /mail/unsubscribe?t=서명
 *
 * - 로그인 없이 연다. 열자마자 POST /v1/mail/unsubscribe { token }을 한 번 부른다.
 * - 서버가 서명을 확인하고 그 신청의 구매 안내 메일(winter-prereg) 또는 회원 마케팅 수신(marketing)을 끈다.
 * - 이미 꺼져 있어도 같은 완료 화면을 보인다. 서명이 틀리거나 지났으면 메일로 알려 달라고 안내한다.
 */
export function MailUnsubscribePage() {
  const navigate = useNavigate();
  const { search } = useLocation();
  const { width } = useWindowDimensions();
  const token = readUnsubscribeToken(search);
  const [copy, setCopy] = useState<UnsubscribeCopy | null>(token ? null : UNSUBSCRIBE_FAILED_COPY);
  // StrictMode에서 두 번 부르지 않게 한다. 서버는 여러 번 불러도 같은 결과지만 기록이 두 줄 남는다.
  const called = useRef<string | null>(null);

  useEffect(() => {
    if (!token || called.current === token) return;
    called.current = token;
    unsubscribeMail(token)
      .then((result) => setCopy(unsubscribeDoneCopy(result.kind)))
      .catch(() => setCopy(UNSUBSCRIBE_FAILED_COPY));
  }, [token]);

  return (
    <View style={styles.page}>
      <WebTopBar onLogo={() => navigate('/')} trailingLabel="메일 수신 거부" />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <WinterSize value={width >= 768 ? 'lg' : 'sm'}>
          <View style={styles.body}>
            {copy ? (
              <NoticeCard chip={{ label: copy.chip, tone: copy === UNSUBSCRIBE_FAILED_COPY ? 'pink' : 'sky' }} title={copy.title} body={copy.body}>
                <CardButton label="큐스토리로 가기" variant="outline" onPress={() => navigate('/')} />
              </NoticeCard>
            ) : (
              <View style={styles.loading} accessibilityLabel="수신 거부를 처리하고 있어요">
                <ActivityIndicator color={C.purple600} />
              </View>
            )}
          </View>
        </WinterSize>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, minHeight: '100%', backgroundColor: C.white },
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  body: { width: '100%', maxWidth: 768 + 48, alignSelf: 'center', paddingHorizontal: 20, paddingVertical: 40 },
  loading: { paddingVertical: 48, alignItems: 'center' },
});
