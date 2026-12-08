import { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { verifyTrialGuardianCode, type TrialStore } from '@/entities/trial-session';
import { KidPillButton, KidScope, kidColor, kidWebColor, useKidScale } from '@/shared/ui';

import { CODE_LENGTH, FINISH_COPY, KEYPAD_ROWS, keyFromKeyboard, pressKey, type KeypadKey } from '../model/finish-flow';

/**
 * 보호자 코드 입력(시안 TR-05, 틀렸을 때 TR-05 오류). 체험 시작 때 정한 6자리를 키패드나 키보드로 넣는다.
 * 코드는 서버에서만 비교한다. 맞으면 리포트로 가고, 틀리면 칸을 비우고 아래에 분홍 글로 알려 준다.
 */
export function GuardianCodeScreen({ trial, onBack, onVerified }: { trial: TrialStore; onBack: () => void; onVerified: () => void }) {
  const { k } = useKidScale();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  const press = useCallback((key: KeypadKey) => {
    setError('');
    setCode((current) => pressKey(current, key));
  }, []);

  const submit = async () => {
    if (checking) return;
    if (code.length < CODE_LENGTH) { setError(FINISH_COPY.incomplete); return; }
    setChecking(true);
    try {
      const result = await verifyTrialGuardianCode(trial, code);
      if (result.verified) { onVerified(); return; }
      setCode('');
      setError(result.locked ? FINISH_COPY.locked : FINISH_COPY.wrong);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : FINISH_COPY.wrong);
    } finally {
      setChecking(false);
    }
  };

  // 웹에서는 실제 키보드 숫자 · 지우기도 받는다.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (event: KeyboardEvent) => {
      const key = keyFromKeyboard(event.key);
      if (!key) return;
      event.preventDefault();
      press(key);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [press]);

  return (
    <KidScope style={styles.root}>
      <View style={[styles.column, { paddingTop: k(153.6), paddingBottom: k(68.7), paddingHorizontal: 16 }]}>
        <View style={[styles.chip, { paddingHorizontal: k(16), paddingVertical: k(4) }]}>
          <Text style={[styles.chipText, { fontSize: Math.max(12, k(20)), lineHeight: Math.max(18, k(30)) }]}>{FINISH_COPY.guardianOnly}</Text>
        </View>
        <Text accessibilityRole="header" style={[styles.title, { marginTop: k(32.4), fontSize: Math.max(24, k(52)), lineHeight: Math.max(32, k(64)) }]}>
          {FINISH_COPY.codeTitle}
        </Text>
        <Text style={[styles.subtitle, { marginTop: k(16.4), fontSize: Math.max(14, k(22)), lineHeight: Math.max(20, k(32)) }]}>
          {FINISH_COPY.codeSubtitle}
        </Text>

        <View style={[styles.content, { gap: k(72), rowGap: 24 }]}>
          <View
            accessibilityRole="text"
            accessibilityLabel={`보호자 코드 ${CODE_LENGTH}자리 중 ${code.length}자리 입력함`}
            style={[styles.row, { gap: k(20) }]}
          >
            {Array.from({ length: CODE_LENGTH }, (_, index) => (
              <View key={index} style={[styles.box, { width: k(93.6), height: k(115.2), borderRadius: k(31.5) }]}>
                {index < code.length ? <View style={[styles.dot, { width: k(25.2), height: k(25.2), borderRadius: k(12.6) }]} /> : null}
              </View>
            ))}
          </View>

          <View style={[styles.keypad, { padding: k(24), gap: k(16), borderRadius: k(32), borderWidth: Math.max(1, k(2)) }]}>
            {KEYPAD_ROWS.map((row) => (
              <View key={row.join('')} style={[styles.row, { gap: k(16) }]}>
                {row.map((key) => <KeypadButton key={key} value={key} onPress={() => press(key)} />)}
              </View>
            ))}
          </View>
        </View>

        <View style={styles.footer}>
          <KidPillButton label={FINISH_COPY.openReport} tone="purple" arrow disabled={checking} onPress={() => { void submit(); }} />
          {/* 오류 글은 버튼 아래에 붙는다. 자리를 미리 잡아 두어 글이 생겨도 버튼이 움직이지 않는다. */}
          <Text
            accessibilityLiveRegion="polite"
            role={error ? 'alert' : undefined}
            style={[styles.error, { marginTop: k(9.5), minHeight: Math.max(18, k(26)), fontSize: Math.max(12, k(17)), lineHeight: Math.max(18, k(26)) }]}
          >
            {error}
          </Text>
        </View>
      </View>

      <View style={[styles.back, { top: k(70), left: k(68) }]}>
        <KidPillButton label={FINISH_COPY.back} tone="white" size="xs" onPress={onBack} />
      </View>
    </KidScope>
  );
}

function KeypadButton({ value, onPress }: { value: KeypadKey; onPress: () => void }) {
  const { k } = useKidScale();
  const digit = value !== 'clear' && value !== 'back';
  const label = value === 'clear' ? FINISH_COPY.clear : value === 'back' ? FINISH_COPY.backspace : value;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value === 'back' ? '한 자리 지우기' : value === 'clear' ? '모두 지우기' : value}
      onPress={onPress}
      style={({ pressed }) => [
        styles.key,
        { width: Math.max(44, k(108)), height: Math.max(40, k(72)), borderRadius: k(32), backgroundColor: digit ? kidWebColor.neutral50 : kidWebColor.purple50 },
        pressed && styles.keyPressed,
      ]}
    >
      <Text
        style={digit
          ? [styles.digit, { fontSize: Math.max(18, k(32)), lineHeight: Math.max(24, k(42)) }]
          : [styles.action, { fontSize: Math.max(12, k(20)), lineHeight: Math.max(18, k(30)) }]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden', backgroundColor: kidColor.purple100 },
  column: { flex: 1, alignItems: 'center' },
  chip: { borderRadius: 999, backgroundColor: kidColor.purple500 },
  chipText: { fontWeight: '700', color: kidWebColor.neutral50 },
  title: { fontWeight: '700', textAlign: 'center', color: kidColor.neutral900 },
  subtitle: { fontWeight: '700', textAlign: 'center', color: kidColor.neutral700 },
  content: { flex: 1, minHeight: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row' },
  box: { alignItems: 'center', justifyContent: 'center', backgroundColor: kidColor.white, borderWidth: 1, borderColor: kidColor.neutral200 },
  dot: { backgroundColor: kidColor.neutral900 },
  keypad: { backgroundColor: kidColor.white, borderColor: kidColor.neutral200 },
  key: { alignItems: 'center', justifyContent: 'center' },
  keyPressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
  digit: { fontWeight: '800', color: kidColor.neutral900 },
  action: { fontWeight: '700', color: kidWebColor.purple600 },
  footer: { alignItems: 'center' },
  error: { textAlign: 'center', color: kidWebColor.pink600 },
  back: { position: 'absolute' },
});
