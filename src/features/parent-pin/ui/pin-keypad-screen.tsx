import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { KidPillButton, KidScope, kidColor, kidWebColor, useKidScale } from '@/shared/ui';

import { KEYPAD_ROWS, PIN_LENGTH, keyFromKeyboard, pressKey, pressKeyAfterWrong, type KeypadKey } from '@/shared/lib';

export type PinKeypadScreenProps = {
  chip: string;
  title: string;
  subtitle: string;
  submitLabel: string;
  /** 숫자를 읽어 줄 때 쓰는 이름. 예: 보호자 코드, 리포트 비밀번호 */
  fieldName: string;
  /** 6자리를 다 넣고 누르면 부른다. 오류 문구를 돌려주면 점은 채운 채 두고 글을 보여 준다. null이면 성공이다. */
  onSubmit: (code: string) => Promise<string | null>;
  back?: { label: string; onPress: () => void };
  /** 처음부터 보여 줄 안내(예: 두 번 입력이 달랐을 때). */
  initialError?: string;
  /** 오류 글 아래에 붙는 것(예: 비밀번호를 잊었어요 링크). */
  footer?: ReactNode;
  /** 숫자 칸 바로 아래 가운데에 붙는 것(시안 RPT-14: 비밀번호를 잊으셨나요?). 칸과 키패드 줄의 높이는 바꾸지 않는다. */
  codeFooter?: ReactNode;
};

/**
 * 숫자 6자리 입력 화면(시안 TR-05, 틀렸을 때 TR-05 오류). 키패드나 키보드로 넣는다.
 * 체험 보호자 코드와 계정 부모 리포트 비밀번호가 같은 화면을 쓴다. 비교는 서버에서만 한다.
 * 틀리면 시안처럼 점 여섯 개를 채운 채 오류 글을 보여 준다. 다음에 숫자를 누르면 처음부터 다시 넣고,
 * 지우기와 ⌫는 평소처럼 지운다. 어느 키든 누르면 오류 글은 사라진다.
 */
export function PinKeypadScreen({ chip, title, subtitle, submitLabel, fieldName, onSubmit, back, initialError = '', footer, codeFooter }: PinKeypadScreenProps) {
  const { k } = useKidScale();
  const [code, setCode] = useState('');
  const [error, setError] = useState(initialError);
  const [checking, setChecking] = useState(false);
  // 방금 틀린 코드가 칸에 남아 있는지. 남아 있으면 다음 숫자는 새 입력의 첫 자리가 된다.
  const wrongRef = useRef(false);

  const press = useCallback((key: KeypadKey) => {
    const afterWrong = wrongRef.current;
    wrongRef.current = false;
    setError('');
    setCode((current) => (afterWrong ? pressKeyAfterWrong(current, key) : pressKey(current, key)));
  }, []);

  const submit = async () => {
    if (checking) return;
    if (code.length < PIN_LENGTH) { setError(`${fieldName} ${PIN_LENGTH}자리를 모두 입력해 주세요.`); return; }
    setChecking(true);
    try {
      const failure = await onSubmit(code);
      if (failure !== null) { wrongRef.current = true; setError(failure); }
    } finally {
      setChecking(false);
    }
  };

  // 웹에서는 실제 키보드 숫자 · 지우기도 받는다. Enter는 확인 버튼과 같다.
  const submitRef = useRef(submit);
  useEffect(() => {
    submitRef.current = submit;
  });
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement) return;
      if (event.key === 'Enter') { event.preventDefault(); void submitRef.current(); return; }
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
      {/* 좁은 휴대폰에서는 k가 작아져 뒤로 버튼(높이 고정)이 배지를 덮는다. 버튼 아래로 칸을 내린다. */}
      <View style={[styles.column, { paddingTop: back ? Math.max(k(153.6), k(70) + 56) : k(153.6), paddingBottom: k(33.2), paddingHorizontal: 16 }]}>
        <View style={[styles.chip, { paddingHorizontal: k(16), paddingVertical: k(4) }]}>
          <Text style={[styles.chipText, { fontSize: Math.max(12, k(20)), lineHeight: Math.max(18, k(30)) }]}>{chip}</Text>
        </View>
        <Text accessibilityRole="header" style={[styles.title, { marginTop: k(22.4), fontSize: Math.max(24, k(52)), lineHeight: Math.max(32, k(64)) }]}>
          {title}
        </Text>
        <Text style={[styles.subtitle, { marginTop: k(16.4), fontSize: Math.max(14, k(22)), lineHeight: Math.max(20, k(32)) }]}>
          {subtitle}
        </Text>

        {/* 시안에서 숫자 칸과 키패드 줄의 가운데는 버튼 위 남는 자리보다 31.5 위에 있다. */}
        <View style={[styles.content, { gap: k(72), rowGap: 24, paddingBottom: k(31.5) }]}>
          <View>
            <View
              accessibilityRole="text"
              accessibilityLabel={`${fieldName} ${PIN_LENGTH}자리 중 ${code.length}자리 입력함`}
              style={[styles.row, { gap: k(20) }]}
            >
              {Array.from({ length: PIN_LENGTH }, (_, index) => (
                <View key={index} style={[styles.box, { width: k(93.6), height: k(115.2), borderRadius: k(31.5) }]}>
                  {index < code.length ? <View style={[styles.dot, { width: k(25.2), height: k(25.2), borderRadius: k(12.6) }]} /> : null}
                </View>
              ))}
            </View>
            {codeFooter ? <View style={[styles.codeFooter, { top: '100%', marginTop: k(35.8) }]}>{codeFooter}</View> : null}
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
          <KidPillButton label={submitLabel} tone="purple" arrow disabled={checking} onPress={() => { void submit(); }} />
          {/* 오류 글은 버튼 아래 9.5에 붙는다(시안 TR-05 보호자 코드 오류). 자리를 미리 잡아 두어 글이 생겨도 버튼이 움직이지 않는다. */}
          <Text
            accessibilityLiveRegion="polite"
            role={error ? 'alert' : undefined}
            style={[styles.error, { marginTop: k(9.5), minHeight: Math.max(18, k(26)), fontSize: Math.max(12, k(17)), lineHeight: Math.max(18, k(26)) }]}
          >
            {error}
          </Text>
          {footer}
        </View>
      </View>

      {back ? (
        <View style={[styles.back, { top: k(70), left: k(68) }]}>
          <KidPillButton label={back.label} tone="white" size="xs" onPress={back.onPress} />
        </View>
      ) : null}
    </KidScope>
  );
}

function KeypadButton({ value, onPress }: { value: KeypadKey; onPress: () => void }) {
  const { k } = useKidScale();
  const digit = value !== 'clear' && value !== 'back';
  const label = value === 'clear' ? '지우기' : value === 'back' ? '⌫' : value;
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
  chip: { borderRadius: 999, borderWidth: 1, borderColor: kidColor.purple500, backgroundColor: kidColor.purple500 },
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
  codeFooter: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  error: { fontWeight: '400', textAlign: 'center', color: kidWebColor.pink600 },
  back: { position: 'absolute' },
});
