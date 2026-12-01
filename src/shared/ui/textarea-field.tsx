import { useId, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import type { TextInputProps } from 'react-native';

import { FieldDescription, FieldError, FieldLabel, fieldBackgroundColor, fieldBorderColor, fieldFocusRing, fieldTextColor, FIELD_RING_DATASET } from './field-primitives';
import { storybookTheme } from './theme';

type TextareaFieldProps = TextInputProps & {
  label: string;
  description?: string;
  errorText?: string;
};

/** 여러 줄 입력 - Figma "Textarea Field". TextField와 상태/토큰을 공유한다. */
export function TextareaField({ label, description, errorText, style, editable, accessibilityLabel, onFocus, onBlur, ...rest }: TextareaFieldProps) {
  const fieldId = useId();
  const descriptionId = `${fieldId}-description`;
  const errorId = `${fieldId}-error`;
  const describedBy = [rest['aria-describedby'], description ? descriptionId : null, errorText ? errorId : null].filter(Boolean).join(' ') || undefined;
  const [isFocused, setIsFocused] = useState(false);
  const isDisabled = editable === false;
  const state = isDisabled ? 'disabled' : errorText ? 'error' : 'default';
  return (
    <View style={styles.container}>
      <FieldLabel disabled={isDisabled}>{label}</FieldLabel>
      {description ? <FieldDescription nativeID={descriptionId} disabled={isDisabled}>{description}</FieldDescription> : null}
      <TextInput
        // global.css outline 대신 컴포넌트 포커스 링(fieldFocusRing)을 쓴다.
        dataSet={FIELD_RING_DATASET}
        multiline
        textAlignVertical="top"
        style={[
          styles.textarea,
          { borderColor: fieldBorderColor(state, isFocused), backgroundColor: fieldBackgroundColor(state), color: fieldTextColor(state) },
          isFocused && state === 'default' && fieldFocusRing,
          style,
        ]}
        placeholderTextColor={isDisabled ? storybookTheme.color.disabledText : storybookTheme.color.onLightMuted}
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
      {errorText ? <FieldError nativeID={errorId}>{errorText}</FieldError> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 6 },
  textarea: {
    minHeight: 96,
    borderRadius: storybookTheme.radius.card,
    borderWidth: 1,
    paddingHorizontal: storybookTheme.spacing.md,
    paddingVertical: storybookTheme.spacing.ms,
    fontSize: storybookTheme.type.md,
  },
});
