import { Capacitor } from '@capacitor/core';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions } from 'react-native';

import { useQaSession } from '@/shared/qa';
import { Modal, storybookTheme } from '@/shared/ui';

import { readPhoneNoticeDismissed, savePhoneNoticeDismissed, shouldShowPhoneNotice } from '../model/phone-screen';

/**
 * 동화·모험 플레이어 위에 얹는 휴대폰 안내(model/phone-screen 참고).
 * 플레이어는 뒤에서 그대로 열려 있고, 버튼을 누르면 닫히고 이 창에서는 다시 뜨지 않는다.
 * 처음 연 화면 크기로 한 번만 정한다. 읽는 중에 폰을 돌려도 다시 뜨지 않는다.
 */
export function PhoneScreenNotice() {
  // QA 작업 공간은 일부러 좁은 폭으로 띄워 보므로 안내를 뺀다.
  const qa = useQaSession();
  const { width, height } = useWindowDimensions();
  const [visible, setVisible] = useState(() =>
    shouldShowPhoneNotice({
      width,
      height,
      isNativePlatform: Capacitor.isNativePlatform(),
      dismissed: readPhoneNoticeDismissed(),
    }),
  );
  const close = useCallback(() => {
    savePhoneNoticeDismissed();
    setVisible(false);
  }, []);

  return (
    <Modal
      visible={visible && !qa}
      title="패드에서 보면 더 좋아요"
      accessibilityLabel="휴대폰 화면 안내"
      positiveAction={{ label: '휴대폰으로 계속 볼게요', onPress: close }}
    >
      <Text style={styles.body}>
        {'그림책 장면이 큰 화면에 맞춰 그려져 있어요.\n휴대폰에서는 그림과 글씨가 작게 보여요.\n태블릿이나 노트북에서 더 편하게 볼 수 있어요.'}
      </Text>
    </Modal>
  );
}

const styles = StyleSheet.create({
  body: {
    fontSize: storybookTheme.type.sm,
    lineHeight: storybookTheme.type.sm * 1.6,
    color: storybookTheme.color.onCardBody,
    textAlign: 'center',
  },
});
