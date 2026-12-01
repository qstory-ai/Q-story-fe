import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { readingCopy, useActivityContent } from '@/entities/story-activity';
import { KidIcon, kidColor, useKidScale } from '@/shared/ui';

import type { UseDialogue } from '../model/use-dialogue';

/** 알림이 떠 있는 시간. */
const TOAST_MS = 4000;

/**
 * 대화 기록 알림(피그마 「2차 수정안」 독서 중09 1333:4112, 알림/대화 기록 1333:4120).
 * 아이가 한마디라도 한 대화가 닫히면 화면 위쪽(1920 기준 위에서 210)에 잠깐 떴다가 사라진다.
 * 대화가 열려 있는 동안 아이 말이 있었는지 기억해 두고, 열림에서 닫힘으로 바뀌는 렌더에서 알림을 켠다.
 * 문구는 활동 문구 DB(READING.savedToast)에서 이야기마다 받는다. 받기 전이나 실패하면 기본 문구다.
 */
export function ConversationSavedToast({ dialogue, storyId }: { dialogue: UseDialogue; storyId: string }) {
  const { k, border } = useKidScale();
  const copy = readingCopy(useActivityContent(storyId));
  const { open } = dialogue;
  const childSpoke = open && dialogue.turns.some((turn) => turn.role === 'CHILD');

  const [prevOpen, setPrevOpen] = useState(open);
  const [spokeThisTime, setSpokeThisTime] = useState(false);
  const [visible, setVisible] = useState(false);

  if (childSpoke && !spokeThisTime) setSpokeThisTime(true);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setSpokeThisTime(false);
      setVisible(false);
    } else if (spokeThisTime) {
      setSpokeThisTime(false);
      setVisible(true);
    }
  }

  useEffect(() => {
    if (!visible) return undefined;
    const timer = setTimeout(() => setVisible(false), TOAST_MS);
    return () => clearTimeout(timer);
  }, [visible]);

  if (!visible || open) return null;

  const icon = k(44);
  return (
    <View style={[styles.layer, { top: k(210) }]} pointerEvents="none">
      <View
        style={[styles.pill, { gap: k(14), paddingLeft: k(16), paddingRight: k(28), paddingVertical: k(14), borderWidth: border(3) }]}
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
      >
        <View style={[styles.icon, { width: icon, height: icon, borderRadius: icon / 2 }]}>
          <KidIcon name="toast-check" size={k(26)} />
        </View>
        <Text style={[styles.text, { fontSize: k(26), lineHeight: k(37.7), letterSpacing: k(-0.52) }]}>{copy.savedToast}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 16, right: 16, alignItems: 'center', zIndex: 45 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: '100%',
    borderRadius: 999,
    borderColor: kidColor.purple200,
    backgroundColor: kidColor.white,
  },
  icon: { alignItems: 'center', justifyContent: 'center', backgroundColor: kidColor.purple500 },
  text: { flexShrink: 1, fontWeight: '700', color: kidColor.neutral900 },
});
