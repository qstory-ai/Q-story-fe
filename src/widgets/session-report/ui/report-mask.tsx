import type { ReactNode } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { RP, RT, webOnly } from './report-palette';

/**
 * 가입 전 체험 리포트의 가림막(12-23). label이 있으면 children을 흐리게 그리고 가운데에 작은 안내를 띄운다.
 * 무엇이 있는지는 보이게 두고 내용은 못 읽게 한다. 흐린 글은 화면 읽기와 선택·복사에서 뺀다.
 * label이 없으면 children을 그대로 돌려준다.
 */
export function ReportMask({ label, children }: { label?: string | null; children: ReactNode }) {
  if (!label) return <>{children}</>;
  return (
    <View style={s.root}>
      <View
        aria-hidden
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
        style={[s.content, Platform.OS === 'web' ? webOnly({ filter: 'blur(6px)', userSelect: 'none' }) : s.contentNative]}
      >
        {children}
      </View>
      <View style={s.overlay} pointerEvents="none">
        <View style={s.pill}>
          <Text style={s.pillText}>{label}</Text>
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { position: 'relative', overflow: 'hidden', borderRadius: 16 },
  content: { opacity: 0.85 },
  // 네이티브는 blur 스타일이 없어서 거의 투명하게 둔다.
  contentNative: { opacity: 0.12 },
  overlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center', padding: 12 },
  pill: { backgroundColor: RP.white, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8, borderWidth: 1, borderColor: RP.purple100 },
  pillText: { ...RT.bodySRegular, fontSize: 14, lineHeight: 20, fontWeight: '700', color: RP.purple600 },
});
