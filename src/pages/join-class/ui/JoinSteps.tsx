import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { borderWidth, radius, semanticColors, space, textStyles } from '@/shared/ui';
import { teacherTitle } from '@/shared/lib';
import type { ClassPreview } from '@/entities/auth';
import { InfoBox, InfoText, Seat, maskName } from '@/widgets/class-link';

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
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>
        {label}
        {required ? <Text style={styles.required}> *</Text> : null}
      </Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
        onSubmitEditing={onSubmitEditing}
        style={[styles.input, invalid && styles.inputInvalid]}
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
  return (
    <View style={styles.previewBox} accessibilityLiveRegion="polite">
      <Text style={styles.previewEyebrow}>이 반이 맞나요?</Text>
      <Text style={styles.previewTitle}>{preview.className}</Text>
      {meta.length > 0 ? <Text style={styles.previewMeta}>{meta.join(' · ')}</Text> : null}
    </View>
  );
}

/** PJ-04·E2·E3 위쪽 - 고른 자리와 "햇살반 1번 김*연". */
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
  return (
    <View style={styles.pickedRow}>
      <Seat number={seat.number} name={masked} status="우리 아이" tone="selected" />
      <View style={styles.pickedText}>
        <Text style={styles.pickedCaption}>{caption}</Text>
        <Text style={styles.pickedTitle}>{`${className} ${seat.number}번 ${masked}`}</Text>
      </View>
      {action}
    </View>
  );
}

/** PJ-03 고르는 카드 - 같은 아이예요 / 다른 아이예요. */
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
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      aria-checked={selected}
      onPress={onPress}
      style={({ pressed }) => [styles.choice, selected && styles.choiceSelected, pressed && styles.choicePressed]}
    >
      <Text style={[styles.choiceTitle, selected && styles.choiceTitleSelected]}>{title}</Text>
      <Text style={styles.choiceBody}>{body}</Text>
    </Pressable>
  );
}

/** PJ-05 연결 결과 한 줄(반·선생님·받는 리포트). */
export function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.summaryRow}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.summaryValue}>{value}</Text>
    </View>
  );
}

export function RequestHint() {
  return (
    <InfoBox>
      <InfoText strong>보통 하루 안에 선생님이 확인해요.</InfoText>
      <InfoText>연결되면 알림으로 알려 드릴게요. 그동안 체험 동화는 계속 볼 수 있어요.</InfoText>
    </InfoBox>
  );
}

export const joinStyles = StyleSheet.create({
  cardGap: { gap: space[24] },
  divider: { height: borderWidth[1], backgroundColor: L.border.secondary },
  note: { ...textStyles.desktop.bodySmall, color: L.text.tertiary },
  body: { ...textStyles.desktop.body, color: L.text.secondary },
  gridHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space[8] },
  gridTitle: { ...textStyles.desktop.bodyLarge, fontWeight: '700', color: L.text.primary },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: space[16] },
  /** 시안 PJ-02 아래 회색 알약 안내 - 출석표에서 무엇이 보이고 무엇이 안 보이는지. */
  notice: {
    paddingHorizontal: space[24],
    paddingVertical: space[16],
    borderRadius: radius.rounded,
    backgroundColor: L.bg.secondary,
  },
  noticeText: { ...textStyles.desktop.bodySmall, color: L.text.secondary },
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
  // 시안 PJ-03: 고른 카드는 굵은 보라 테두리(4), 안 고른 카드는 얇은 회색 테두리(1). 테두리 두께가 달라도 글자가
  // 흔들리지 않게 안쪽 여백을 두께만큼 줄인다.
  choice: {
    flex: 1,
    minWidth: 240,
    gap: space[8],
    padding: space[24],
    borderRadius: radius[32],
    borderWidth: borderWidth[1],
    borderColor: L.border.secondary,
    backgroundColor: L.bg.primary,
  },
  choiceSelected: {
    padding: space[24] - (borderWidth[4] - borderWidth[1]),
    borderWidth: borderWidth[4],
    borderColor: L.border.interactive.primary.default,
    backgroundColor: L.bg.brandSubtle,
  },
  choicePressed: { opacity: 0.85 },
  choiceTitle: { ...textStyles.desktop.bodyLarge, fontWeight: '700', color: L.text.primary },
  choiceTitleSelected: { color: L.text.interactive.selected },
  choiceBody: { ...textStyles.desktop.bodySmall, color: L.text.secondary },
  summaryRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space[16] },
  summaryLabel: { width: 160, ...textStyles.desktop.body, color: L.text.tertiary },
  summaryValue: { flex: 1, minWidth: 200, ...textStyles.desktop.body, fontWeight: '600', color: L.text.primary },
});
