import { useId, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import type { StyleProp, TextInputProps, TextStyle } from 'react-native';

import { FieldDescription, FieldError, FieldLabel, fieldBackgroundColor, fieldBorderColor, fieldFocusRing, fieldTextColor, FIELD_RING_DATASET } from './field-primitives';
import { storybookTheme } from './theme';

type TextFieldProps = TextInputProps & {
  label: string;
  description?: string;
  errorText?: string;
  /** 큰 입력칸(역할 단계 화면 등)에서 오류 글자 크기를 칸에 맞출 때. */
  errorStyle?: StyleProp<TextStyle>;
};

/** 라벨/설명/에러 텍스트가 딸린 한 줄 입력 필드. */
export function TextField({ label, description, errorText, errorStyle, style, editable, accessibilityLabel, onFocus, onBlur, ...rest }: TextFieldProps) {
  const fieldId = useId();
  const descriptionId = `${fieldId}-description`;
  const errorId = `${fieldId}-error`;
  const describedBy = [rest['aria-describedby'], description ? descriptionId : null, errorText ? errorId : null].filter(Boolean).join(' ') || undefined;
  const [isFocused, setIsFocused] = useState(false);
  const isDisabled = editable === false;
  const state = isDisabled ? 'disabled' : errorText ? 'error' : 'default';
  return (
    <View style={styles.container}>
      {/* 문항 칸처럼 위에 질문이 따로 있으면 label을 비워 두 번 쓰지 않는다(accessibilityLabel은 따로 넘긴다). */}
      {label ? <FieldLabel disabled={isDisabled}>{label}</FieldLabel> : null}
      {description ? <FieldDescription nativeID={descriptionId} disabled={isDisabled}>{description}</FieldDescription> : null}
      <TextInput
        // global.css outline 대신 컴포넌트 포커스 링(fieldFocusRing)을 쓴다.
        dataSet={FIELD_RING_DATASET}
        style={[
          styles.input,
          { borderColor: fieldBorderColor(state, isFocused), backgroundColor: fieldBackgroundColor(state), color: fieldTextColor(state) },
          isFocused && state === 'default' && fieldFocusRing,
          style,
        ]}
        placeholderTextColor={isDisabled ? storybookTheme.color.disabledText : storybookTheme.color.onLightMuted}
        autoCapitalize="none"
        autoCorrect={false}
        editable={editable}
        accessibilityLabel={accessibilityLabel ?? label}
        {...rest}
        aria-invalid={Boolean(errorText) || rest['aria-invalid']}
        aria-describedby={describedBy}
        onFocus={(event) => {
          setIsFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setIsFocused(false);
          onBlur?.(event);
        }}
      />
      {errorText ? <FieldError nativeID={errorId} style={errorStyle}>{errorText}</FieldError> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  input: {
    minHeight: 52,
    borderRadius: storybookTheme.radius.input,
    borderWidth: 1,
    paddingHorizontal: storybookTheme.spacing.ml,
    /** md(16)로 반올림 - 15px 미만 입력창은 모바일 사파리에서 포커스 시 자동 확대(zoom)를 유발한다. */
    fontSize: storybookTheme.type.md,
  },
});
