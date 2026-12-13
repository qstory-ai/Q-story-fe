import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { borderWidth, radius, semanticColors, space, textStyles, webColors as W } from '@/shared/ui';
import { teacherTitle } from '@/shared/lib';
import type { ClassPreview } from '@/entities/auth';
import { InfoBox, InfoText, Seat, maskName, useClassLinkCompact } from '@/widgets/class-link';

import type { RosterSeat } from '../model/join-flow';

const L = semanticColors.light;

/** 시안의 알약 입력칸(반 코드·아이 이름). */
export function PillField({
  label,
  required = false,
  value,
  onChangeText,
  placeholder,
  invalid = false,
  autoCapitalize = 'none',
  onSubmitEditing,
}: {
  label: string;
  required?: boolean;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  invalid?: boolean;
  autoCapitalize?: 'none' | 'characters';
  onSubmitEditing?: () => void;
}) {
  const wide = !useClassLinkCompact();
  return (
    <View style={[styles.field, wide && wideStyles.field]}>
      <Text style={[styles.fieldLabel, wide && wideStyles.fieldLabel]}>
        {label}
        {required ? <Text style={[styles.required, wide && wideStyles.required]}> *</Text> : null}
      </Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
        onSubmitEditing={onSubmitEditing}
        style={[styles.input, wide && wideStyles.input, invalid && (wide ? wideStyles.inputInvalid : styles.inputInvalid)]}
      />
    </View>
  );
}

/** PJ-01 "이 반이 맞나요?" - 반 이름과 기관·선생님·아이 수. */
export function ClassPreviewBox({ preview }: { preview: ClassPreview }) {
  const meta = [
    preview.organizationName,
    preview.tutorDisplayName ? teacherTitle(preview.tutorDisplayName) : null,
    typeof preview.studentCount === 'number' ? `아이 ${preview.studentCount}명` : null,
  ].filter(Boolean);
  const wide = !useClassLinkCompact();
  return (
    <View style={[styles.previewBox, wide && wideStyles.previewBox]} accessibilityLiveRegion="polite">
      <Text style={[styles.previewEyebrow, wide && wideStyles.previewEyebrow]}>이 반이 맞나요?</Text>
      <Text style={[styles.previewTitle, wide && wideStyles.previewTitle]}>{preview.className}</Text>
      {meta.length > 0 ? <Text style={[styles.previewMeta, wide && wideStyles.body17]}>{meta.join(' · ')}</Text> : null}
    </View>
  );
}

/** PJ-03·E3 위쪽 - 고른 자리와 "햇살반 1번 김*연". */
export function PickedSeatRow({
  className,
  seat,
  caption,
  action,
}: {
  className: string;
  seat: RosterSeat;
  caption: string;
  action?: ReactNode;
}) {
  const masked = maskName(seat.name);
  const wide = !useClassLinkCompact();
  return (
    <View style={styles.pickedRow}>
      <Seat number={seat.number} name={masked} status="우리 아이" tone="selected" />
      <View style={styles.pickedText}>
        <Text style={[styles.pickedCaption, wide && wideStyles.pickedCaption]}>{caption}</Text>
        <Text style={[styles.pickedTitle, wide && wideStyles.pickedTitle]}>{`${className} ${seat.number}번 ${masked}`}</Text>
      </View>
      {action}
    </View>
  );
}

/** PJ-05 고르는 카드 - 같은 아이예요 / 다른 아이예요. */
export function ChoiceCard({
  title,
  body,
  selected,
  onPress,
}: {
  title: string;
  body: string;
  selected: boolean;
  onPress: () => void;
}) {
  const wide = !useClassLinkCompact();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      aria-checked={selected}
      onPress={onPress}
      style={({ pressed }) => [
        styles.choice,
        wide && wideStyles.choice,
        selected && (wide ? wideStyles.choiceSelected : styles.choiceSelected),
        pressed && styles.choicePressed,
      ]}
    >
      <Text
        style={[
          styles.choiceTitle,
          wide && wideStyles.choiceTitle,
          selected && (wide ? wideStyles.choiceTitleSelected : styles.choiceTitleSelected),
        ]}
      >
        {title}
      </Text>
      <Text style={[styles.choiceBody, wide && wideStyles.body17]}>{body}</Text>
    </Pressable>
  );
}

/** PJ-04 연결 결과 한 줄(반·선생님·받는 리포트). */
export function SummaryRow({ label, value }: { label: string; value: string }) {
  const wide = !useClassLinkCompact();
  return (
    <View style={[styles.summaryRow, wide && wideStyles.summaryRow]}>
      <Text style={[styles.summaryLabel, wide && wideStyles.summaryLabel]}>{label}</Text>
      <Text style={[styles.summaryValue, wide && wideStyles.summaryValue]}>{value}</Text>
    </View>
  );
}

export function RequestHint() {
  return (
    <InfoBox roomy>
      <InfoText title>보통 하루 안에 선생님이 확인해요.</InfoText>
      <InfoText>연결되면 알림으로 알려 드릴게요. 그동안 체험 동화는 계속 볼 수 있어요.</InfoText>
    </InfoBox>
  );
}

export const joinStyles = StyleSheet.create({
  cardGap: { gap: space[24] },
  divider: { height: borderWidth[1], backgroundColor: L.border.secondary },
  // 넓은 화면(시안 1920 프레임) 값.
  dividerWide: { height: 1.2, backgroundColor: W.neutral200 },
  noteWide: { fontSize: 17, lineHeight: 26, color: W.neutral500 },
  gridTitleWide: { fontSize: 20, lineHeight: 30, color: W.neutral900 },
  choicesWide: { flexWrap: 'nowrap', gap: 20 },
  avatarBoxWide: { paddingHorizontal: 28, paddingVertical: 24, borderRadius: 32, backgroundColor: W.purple50 },
  avatarTitleWide: { fontSize: 20, lineHeight: 30, color: W.neutral900 },
  avatarBodyWide: { fontSize: 17, lineHeight: 26, color: W.neutral700 },
  // PJ-02 출석표는 한 줄 7자리(144×7 + 간격 20×6).
  gridWide: { maxWidth: 1128 },
  privacyWide: { paddingHorizontal: 24, paddingVertical: 16, borderRadius: 32, backgroundColor: W.neutral50 },
  note: { ...textStyles.desktop.bodySmall, color: L.text.tertiary },
  body: { ...textStyles.desktop.body, color: L.text.secondary },
  gridHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space[8] },
  gridTitle: { ...textStyles.desktop.bodyLarge, fontWeight: '700', color: L.text.primary },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: space[16] },
  avatarBox: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[16],
    padding: space[24],
    borderRadius: radius[24],
    backgroundColor: L.bg.brandSubtle,
  },
  avatarText: { flex: 1, minWidth: 220, gap: space[4] },
  avatarTitle: { ...textStyles.desktop.body, fontWeight: '700', color: L.text.primary },
  avatarBody: { ...textStyles.desktop.bodySmall, color: L.text.secondary },
});

const styles = StyleSheet.create({
  field: { gap: space[12] },
  fieldLabel: { ...textStyles.desktop.body, fontWeight: '700', color: L.text.primary },
  required: { color: L.text.error },
  input: {
    height: space[64],
    paddingHorizontal: space[24],
    borderRadius: radius.rounded,
    borderWidth: borderWidth[2],
    borderColor: L.border.interactive.primary.default,
    backgroundColor: L.bg.secondary,
    ...textStyles.desktop.bodyLarge,
    color: L.text.primary,
  },
  inputInvalid: { borderColor: L.border.error, color: L.text.error },
  previewBox: { gap: space[4], padding: space[24], borderRadius: radius[24], backgroundColor: L.bg.brandSubtle },
  previewEyebrow: { ...textStyles.desktop.bodySmall, fontWeight: '600', color: L.text.interactive.selected },
  previewTitle: { ...textStyles.desktop.heading4, fontWeight: '700', color: L.text.primary },
  previewMeta: { ...textStyles.desktop.bodySmall, color: L.text.secondary },
  pickedRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[20] },
  pickedText: { flex: 1, minWidth: 160, gap: space[4] },
  pickedCaption: { ...textStyles.desktop.caption, color: L.text.tertiary },
  pickedTitle: { ...textStyles.desktop.bodyLarge, fontWeight: '700', color: L.text.primary },
  choice: {
    flex: 1,
    minWidth: 240,
    gap: space[8],
    padding: space[24],
    borderRadius: radius[24],
    borderWidth: borderWidth[2],
    borderColor: L.border.secondary,
    backgroundColor: L.bg.primary,
  },
  choiceSelected: { borderColor: L.border.interactive.primary.default, backgroundColor: L.bg.brandSubtle },
  choicePressed: { opacity: 0.85 },
  choiceTitle: { ...textStyles.desktop.bodyLarge, fontWeight: '700', color: L.text.primary },
  choiceTitleSelected: { color: L.text.interactive.selected },
  choiceBody: { ...textStyles.desktop.bodySmall, color: L.text.secondary },
  summaryRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space[16] },
  summaryLabel: { width: 160, ...textStyles.desktop.body, color: L.text.tertiary },
  summaryValue: { flex: 1, minWidth: 200, ...textStyles.desktop.body, fontWeight: '600', color: L.text.primary },
});

// 넓은 화면(시안 PJ-01~05, E1~E3 1920 프레임) 값.
const wideStyles = StyleSheet.create({
  field: { gap: 8 },
  fieldLabel: { fontSize: 20, lineHeight: 30, fontWeight: '700', color: W.neutral900 },
  required: { color: W.orange700 },
  input: {
    height: 64.8,
    paddingHorizontal: 20,
    borderRadius: 32,
    borderColor: W.purple500,
    backgroundColor: W.neutral50,
    fontSize: 20,
    lineHeight: 30,
    fontWeight: '400',
    color: W.neutral900,
  },
  inputInvalid: { borderColor: W.orange700, color: W.orange700 },
  previewBox: { paddingHorizontal: 28, paddingVertical: 24, borderRadius: 32, backgroundColor: W.purple50 },
  previewEyebrow: { fontSize: 17, lineHeight: 26, fontWeight: '700', color: W.purple600 },
  previewTitle: { fontSize: 24, lineHeight: 34, fontWeight: '700', color: W.neutral900 },
  body17: { fontSize: 17, lineHeight: 26, fontWeight: '400', color: W.neutral700 },
  pickedCaption: { fontSize: 17, lineHeight: 26, fontWeight: '700', color: W.neutral500 },
  pickedTitle: { fontSize: 24, lineHeight: 34, fontWeight: '700', color: W.neutral900 },
  choice: { padding: 28, borderRadius: 32, borderWidth: 1, borderColor: W.neutral200, backgroundColor: W.white, gap: 8 },
  choiceSelected: { borderWidth: 4, borderColor: W.purple500, backgroundColor: W.purple50 },
  choiceTitle: { fontSize: 24, lineHeight: 34, fontWeight: '700', color: W.neutral900 },
  choiceTitleSelected: { color: W.purple600 },
  summaryRow: { gap: 20 },
  summaryLabel: { width: 168, fontSize: 20, lineHeight: 30, fontWeight: '700', color: W.neutral500 },
  summaryValue: { fontSize: 20, lineHeight: 30, fontWeight: '700', color: W.neutral900 },
});
