import type { ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { Icon, WebCard, useWebScale, webColors } from '@/shared/ui';

import { OTHER_CHOICE } from '../model/use-completion-survey';

/**
 * 설문 문항 한 장 - 웹사이트 개편 시안 FB-02(1656:2801)의 흰 카드. 제목(H4) 아래에 답을 한 줄씩 쌓는다.
 * 번호 동그라미는 시안에 없어 화면에는 그리지 않고 스크린리더에만 "n번 문항"으로 읽어 준다.
 */
export function QuestionBlock({
  number,
  label,
  description,
  hint,
  errorText,
  children,
}: {
  number?: number;
  label: string;
  /** 제목 아래 설명(인터뷰 카드). */
  description?: string;
  /** 질문 아래 작은 안내(예: "모두 골라 주세요", "선택"). */
  hint?: string;
  errorText?: string;
  children: ReactNode;
}) {
  const { text, s } = useWebScale();
  return (
    <WebCard error={Boolean(errorText)} style={{ gap: Math.round(8 * Math.max(s, 0.8)) }}>
      <View accessibilityLabel={number ? `${number}번 문항` : undefined} style={styles.labelGroup}>
        <Text style={[text.h4, styles.label]} accessibilityRole="header">{label}</Text>
        {description ? <Text style={[text.bodyM, styles.description]}>{description}</Text> : null}
        {hint ? <Text style={[text.bodyS, styles.hint]}>{hint}</Text> : null}
      </View>
      {children}
      {errorText ? <Text style={[text.bodyS, styles.errorText]}>{errorText}</Text> : null}
    </WebCard>
  );
}

/** 고르는 한 줄 - 하나만 고르면 동그라미(radio-on/off), 여러 개면 네모 체크. */
export function OptionRow({
  label,
  selected,
  multiple = false,
  tinted = false,
  onPress,
}: {
  label: string;
  selected: boolean;
  multiple?: boolean;
  /** 아직 아무것도 안 고른 첫 질문(FB-01)은 줄 바탕을 옅은 보라로 둔다. */
  tinted?: boolean;
  onPress: () => void;
}) {
  const { text, s } = useWebScale();
  const k = Math.max(s, 0.8);
  const mark = Math.round(21.6 * k);
  return (
    <Pressable
      accessibilityRole={multiple ? 'checkbox' : 'radio'}
      aria-checked={selected}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.row,
        { paddingHorizontal: Math.round(16 * k), paddingVertical: Math.round(8 * k), minHeight: 44 },
        (tinted || hovered || pressed) && styles.rowTinted,
        selected && styles.rowActive,
      ]}
    >
      {multiple ? (
        <View style={[styles.checkbox, { width: mark, height: mark }, selected && styles.checkboxOn]}>
          {selected ? <Icon name="check" size={Math.round(16 * k)} color={webColors.white} strokeWidth={3} /> : null}
        </View>
      ) : (
        <Image source={{ uri: selected ? '/guardian/radio-on.svg' : '/guardian/radio-off.svg' }} style={{ width: mark, height: mark }} />
      )}
      <Text style={[text.bodyM, styles.rowText, selected && styles.rowTextActive]}>{label}</Text>
    </Pressable>
  );
}

function Options({
  options,
  isSelected,
  onPress,
  multiple,
}: {
  options: string[];
  isSelected: (option: string) => boolean;
  onPress: (option: string) => void;
  multiple: boolean;
}) {
  return (
    <View accessibilityRole={multiple ? undefined : 'radiogroup'} style={styles.rowList}>
      {options.map((option) => (
        <OptionRow key={option} label={option} selected={isSelected(option)} multiple={multiple} onPress={() => onPress(option)} />
      ))}
    </View>
  );
}

/** 시안 입력칸 - 한 줄(기타·전화번호)과 여러 줄(자유 서술) 둘 다. */
export function SurveyInput({ multiline = false, invalid = false, ...props }: TextInputProps & { invalid?: boolean }) {
  const { text, s } = useWebScale();
  const k = Math.max(s, 0.8);
  return (
    <TextInput
      {...props}
      multiline={multiline}
      placeholderTextColor={webColors.neutral500}
      style={[
        styles.input,
        text.bodyM,
        multiline
          ? { minHeight: Math.round(124.8 * k), padding: Math.round(20 * k), borderRadius: 16, textAlignVertical: 'top' }
          : { minHeight: 52, paddingHorizontal: Math.round(16 * k), borderRadius: 8 },
        invalid && styles.inputInvalid,
      ]}
    />
  );
}

type ChoiceProps = {
  number: number;
  label: string;
  options: string[];
  allowOther?: boolean;
  otherValue?: string;
  onOtherChange?: (value: string) => void;
  errorText?: string;
};

/** 단일 선택 질문 - "기타"를 허용하면 선택 시 바로 아래에 자유 입력란을 보여준다. */
export function SingleChoiceQuestion({
  number,
  label,
  options,
  value,
  onChange,
  allowOther,
  otherValue,
  onOtherChange,
  errorText,
}: ChoiceProps & { value: string; onChange: (value: string) => void }) {
  const all = allowOther ? [...options, OTHER_CHOICE] : options;
  return (
    <QuestionBlock number={number} label={label} errorText={errorText}>
      <Options options={all} isSelected={(option) => value === option} onPress={onChange} multiple={false} />
      {allowOther && value === OTHER_CHOICE ? (
        <SurveyInput accessibilityLabel={`${label} 직접 입력`} value={otherValue ?? ''} onChangeText={onOtherChange} placeholder="자유롭게 적어주세요" />
      ) : null}
    </QuestionBlock>
  );
}

/** 다중 선택(체크박스) 질문 - "기타"를 허용하면 선택 시 바로 아래에 자유 입력란을 보여준다. */
export function MultiChoiceQuestion({
  number,
  label,
  options,
  values,
  onToggle,
  allowOther,
  otherValue,
  onOtherChange,
  errorText,
}: ChoiceProps & { values: string[]; onToggle: (option: string) => void }) {
  const all = allowOther ? [...options, OTHER_CHOICE] : options;
  return (
    <QuestionBlock number={number} label={label} hint="해당하는 것을 모두 골라 주세요" errorText={errorText}>
      <Options options={all} isSelected={(option) => values.includes(option)} onPress={onToggle} multiple />
      {allowOther && values.includes(OTHER_CHOICE) ? (
        <SurveyInput accessibilityLabel={`${label} 직접 입력`} value={otherValue ?? ''} onChangeText={onOtherChange} placeholder="자유롭게 적어주세요" />
      ) : null}
    </QuestionBlock>
  );
}

/** 1~5점 척도 질문 - 양 끝에만 라벨을 붙인다(Google Form의 Linear Scale과 동일). */
export function ScaleQuestion({
  number,
  label,
  minLabel,
  maxLabel,
  value,
  onChange,
  errorText,
}: {
  number: number;
  label: string;
  minLabel: string;
  maxLabel: string;
  value: number | null;
  onChange: (value: number) => void;
  errorText?: string;
}) {
  const { text } = useWebScale();
  return (
    <QuestionBlock number={number} label={label} errorText={errorText}>
      <View accessibilityRole="radiogroup" style={styles.scaleRow}>
        {[1, 2, 3, 4, 5].map((score) => (
          <Pressable
            key={score}
            accessibilityRole="radio"
            aria-checked={value === score}
            accessibilityLabel={`${score}점`}
            onPress={() => onChange(score)}
            style={[styles.scaleDot, value === score && styles.rowActive]}
          >
            <Text style={[text.bodyMBold, styles.scaleText, value === score && styles.rowTextActive]}>{score}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.scaleCaptionRow}>
        <Text style={[text.bodyS, styles.hint]}>{minLabel}</Text>
        <Text style={[text.bodyS, styles.hint, styles.scaleCaptionEnd]}>{maxLabel}</Text>
      </View>
    </QuestionBlock>
  );
}

/** 글로 적는 질문(모두 선택 항목). */
export function TextQuestion({
  number,
  label,
  value,
  onChange,
  placeholder,
}: {
  number: number;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <QuestionBlock number={number} label={label} hint="선택">
      <SurveyInput multiline accessibilityLabel={label} value={value} onChangeText={onChange} placeholder={placeholder} />
    </QuestionBlock>
  );
}

const styles = StyleSheet.create({
  labelGroup: { gap: 4, marginBottom: 4 },
  label: { color: webColors.neutral900 },
  description: { color: webColors.neutral700 },
  hint: { color: webColors.neutral500 },
  errorText: { color: webColors.error },
  rowList: { gap: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: webColors.neutral200,
    backgroundColor: webColors.white,
  },
  rowTinted: { backgroundColor: webColors.purple50 },
  rowActive: { backgroundColor: webColors.purple50, borderColor: webColors.purple300 },
  rowText: { flex: 1, color: webColors.neutral900 },
  rowTextActive: { color: webColors.purple600 },
  checkbox: {
    borderRadius: 4,
    borderWidth: 1,
    borderColor: webColors.neutral200,
    backgroundColor: webColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxOn: { backgroundColor: webColors.purple500, borderColor: webColors.purple500 },
  input: {
    backgroundColor: webColors.neutral50,
    borderWidth: 1,
    borderColor: webColors.neutral200,
    color: webColors.neutral900,
  },
  inputInvalid: { borderColor: webColors.error },
  scaleRow: { flexDirection: 'row', gap: 8 },
  scaleDot: {
    flex: 1,
    minHeight: 48,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: webColors.neutral200,
    backgroundColor: webColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scaleText: { color: webColors.neutral900 },
  scaleCaptionRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  scaleCaptionEnd: { textAlign: 'right' },
});
