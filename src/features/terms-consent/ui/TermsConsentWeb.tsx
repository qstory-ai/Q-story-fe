import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AuthCheck, semanticColors, useAuthScale } from '@/shared/ui';

import {
  GUARDIAN_CONSENT_LABEL,
  ORG_GUARDIAN_ACK_DESCRIPTION,
  ORG_GUARDIAN_ACK_LABEL,
  OVERSEAS_TRANSFER_DOMESTIC_NOTE,
  OVERSEAS_TRANSFER_LABEL,
  OVERSEAS_TRANSFER_RECIPIENTS,
  OVERSEAS_TRANSFER_REFUSAL,
  OVERSEAS_TRANSFER_SUMMARY,
  OVERSEAS_TRANSFER_TIMING,
} from '../model/overseas-transfer';
import { PRIVACY_CONSENT_DESCRIPTION, type TermsConsentRole, type TermsConsentState } from './TermsConsent';

const L = semanticColors.light;

/** "[필수] 이용약관" → { tone, text }. 시안은 [필수]를 보라 굵게, [선택]을 회색으로 따로 칠한다. */
function splitBadge(label: string): { badge?: { text: string; tone: 'required' | 'optional' }; text: string } {
  const match = /^\[(필수|선택)\]\s*(.*)$/.exec(label);
  if (!match) return { text: label };
  return { badge: { text: `[${match[1]}]`, tone: match[1] === '필수' ? 'required' : 'optional' }, text: match[2] };
}

/**
 * 기관 등록 확인 화면(ORG-S2)의 원아 보호자 동의 확인. 웹 가입 화면 동의 줄과 같은 크기(체크 36, 라벨 17)로 그린다.
 * 작은 화면용은 OrgGuardianAck.
 */
export function OrgGuardianAckWeb({ checked, onChange }: { checked: boolean; onChange: (next: boolean) => void }) {
  const { badge, text } = splitBadge(ORG_GUARDIAN_ACK_LABEL);
  return (
    <AuthCheck
      checked={checked}
      onChange={onChange}
      label={text}
      badge={badge}
      description={ORG_GUARDIAN_ACK_DESCRIPTION}
      boxPx={36}
      labelPx={20}
    />
  );
}

type Props = {
  value: TermsConsentState;
  onChange: (next: TermsConsentState) => void;
  role: TermsConsentRole;
  onOpenDoc?: (kind: 'service' | 'privacy' | 'marketing') => void;
  /** 보호자 가입의 선택 항목 "화면 녹화 허용". */
  recording?: { checked: boolean; onChange: (next: boolean) => void };
  /**
   * 기관 관리자 가입의 필수 확인 "원아의 보호자 동의를 받아 이용해요". 약관 동의가 아니라 기관의 확인이라
   * "전체 동의하기"에 묶지 않는다(예전 화면과 같다).
   */
  orgGuardianAck?: { checked: boolean; onChange: (next: boolean) => void };
};

/**
 * 웹사이트 개편 가입 화면(COM-06A·B·C)의 약관 동의 - 옅은 보라 "전체 동의하기" 줄 + 항목 줄(오른쪽 "보기").
 * 항목·필수 여부·동의 기록은 TermsConsent와 같다(같은 state, termsConsentIsValid). 시안에 없는 국외 이전·
 * 법정대리인·화면 녹화·원아 보호자 동의도 법적·운영상 필요해 같은 모양으로 이어 붙인다.
 */
export function TermsConsentWeb({ value, onChange, role, onOpenDoc, recording, orgGuardianAck }: Props) {
  const { px, font } = useAuthScale();
  const [tableOpen, setTableOpen] = useState(false);
  const showGuardian = role === 'PARENT';
  const allChecked =
    value.service &&
    value.privacy &&
    value.marketing &&
    value.overseas &&
    (showGuardian ? value.guardian : true) &&
    (recording ? recording.checked : true);

  function toggleAll(next: boolean) {
    onChange({ service: next, privacy: next, marketing: next, overseas: next, guardian: showGuardian ? next : false });
    recording?.onChange(next);
  }

  const row = (
    label: string,
    checked: boolean,
    set: (next: boolean) => void,
    options: { description?: string; view?: { label: string; onPress: () => void; expanded?: boolean } } = {},
  ) => {
    const { badge, text } = splitBadge(label);
    return (
      <View style={[styles.row, { gap: px(12) }]}>
        <View style={styles.rowMain}>
          <AuthCheck checked={checked} onChange={set} label={text} badge={badge} description={options.description} boxPx={36} labelPx={17} />
        </View>
        {options.view ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${text} ${options.view.label}`}
            aria-expanded={options.view.expanded}
            hitSlop={8}
            onPress={options.view.onPress}
            style={styles.viewLink}
          >
            <Text style={[styles.viewLinkText, { fontSize: font(17, 13) }]}>{options.view.label}</Text>
          </Pressable>
        ) : null}
      </View>
    );
  };

  return (
    <View style={{ gap: px(10) }}>
      <View style={[styles.allRow, { borderRadius: px(34), paddingHorizontal: px(20), paddingVertical: px(6) }]}>
        <AuthCheck checked={allChecked} onChange={toggleAll} label="전체 동의하기" boxPx={36} labelPx={22} />
      </View>
      {row('[필수] 이용약관 동의', value.service, (next) => onChange({ ...value, service: next }), {
        view: { label: '보기', onPress: () => onOpenDoc?.('service') },
      })}
      {row('[필수] 개인정보 수집·이용 동의', value.privacy, (next) => onChange({ ...value, privacy: next }), {
        description: PRIVACY_CONSENT_DESCRIPTION,
        view: { label: '보기', onPress: () => onOpenDoc?.('privacy') },
      })}
      {row(OVERSEAS_TRANSFER_LABEL, value.overseas, (next) => onChange({ ...value, overseas: next }), {
        description: OVERSEAS_TRANSFER_SUMMARY,
        view: { label: tableOpen ? '접기' : '표 보기', onPress: () => setTableOpen((open) => !open), expanded: tableOpen },
      })}
      {tableOpen ? (
        <View style={[styles.table, { padding: px(16), borderRadius: px(20), gap: px(10) }]}>
          {OVERSEAS_TRANSFER_RECIPIENTS.map((recipient) => (
            <View key={recipient.recipient} style={styles.tableRow}>
              <Text style={[styles.tableTitle, { fontSize: font(16, 13) }]}>
                {recipient.recipient} · {recipient.country}
              </Text>
              <Text style={[styles.tableText, { fontSize: font(15, 12) }]}>보내는 정보: {recipient.items}</Text>
              <Text style={[styles.tableText, { fontSize: font(15, 12) }]}>목적: {recipient.purpose}</Text>
              <Text style={[styles.tableText, { fontSize: font(15, 12) }]}>보관: {recipient.retention}</Text>
              {recipient.optional ? (
                <Text style={[styles.tableText, { fontSize: font(15, 12) }]}>끄는 방법: {recipient.optional}</Text>
              ) : null}
            </View>
          ))}
          <Text style={[styles.tableText, { fontSize: font(15, 12) }]}>시기·방법: {OVERSEAS_TRANSFER_TIMING}</Text>
          <Text style={[styles.tableText, { fontSize: font(15, 12) }]}>{OVERSEAS_TRANSFER_DOMESTIC_NOTE}</Text>
          <Text style={[styles.tableText, { fontSize: font(15, 12) }]}>{OVERSEAS_TRANSFER_REFUSAL}</Text>
        </View>
      ) : null}
      {showGuardian
        ? row(GUARDIAN_CONSENT_LABEL, value.guardian, (next) => onChange({ ...value, guardian: next }), {
            description:
              '아이는 직접 가입하지 않고 보호자 계정에서 이용해요. 아이 이름·출생연도와 이야기 중 질문 문장은 보호자 동의로 처리해요.',
          })
        : null}
      {orgGuardianAck
        ? row(ORG_GUARDIAN_ACK_LABEL, orgGuardianAck.checked, orgGuardianAck.onChange, {
            description: ORG_GUARDIAN_ACK_DESCRIPTION,
          })
        : null}
      {row('[선택] 마케팅 정보 수신 동의', value.marketing, (next) => onChange({ ...value, marketing: next }), {
        view: { label: '보기', onPress: () => onOpenDoc?.('marketing') },
      })}
      {recording
        ? row('[선택] 화면 녹화 허용', recording.checked, recording.onChange, {
            description: '서비스 개선용, 1년 보관. 입력한 글자는 가려요. 허용하지 않아도 똑같이 이용할 수 있어요.',
          })
        : null}
      <Text style={[styles.note, { fontSize: font(17, 13) }]}>선택 항목은 동의하지 않아도 가입할 수 있어요.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  allRow: { backgroundColor: L.bg.brandSubtle },
  row: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  rowMain: { flex: 1, minWidth: 0 },
  viewLink: { minHeight: 44, justifyContent: 'center' },
  viewLinkText: { color: L.text.tertiary, fontWeight: '400', textDecorationLine: 'underline' },
  table: { borderWidth: 1, borderColor: L.border.secondary, backgroundColor: L.bg.secondary },
  tableRow: { gap: 2 },
  tableTitle: { color: L.text.primary, fontWeight: '700' },
  tableText: { color: L.text.secondary, lineHeight: 20 },
  note: { color: L.text.tertiary },
});
