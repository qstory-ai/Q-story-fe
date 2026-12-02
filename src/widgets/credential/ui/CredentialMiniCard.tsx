import { StyleSheet, Text, View } from 'react-native';

import type { IssuedCredential } from '@/entities/credential';
import { KidIcon, kidColor } from '@/shared/ui';

import { CREDENTIAL_THEME } from './CredentialCard';

/**
 * 서재 자격증 모음에 놓는 작은 카드. 부모 화면이라 아이 화면 배율을 쓰지 않고 고정 px로 그린다.
 * 서버가 발급 때 채워 둔 rendered를 그대로 보여 준다. 템플릿이 나중에 바뀌어도 받은 카드는 그때 모습 그대로다.
 */
export function CredentialMiniCard({ credential }: { credential: IssuedCredential }) {
  const content = credential.rendered;
  const look = CREDENTIAL_THEME[content.theme];
  const issuedOn = formatIssuedAt(credential.issuedAt);
  return (
    <View
      accessibilityLabel={`${content.cardTitle}. ${content.fields.map((field) => `${field.label} ${field.value}`).join(', ')}${issuedOn ? `. ${issuedOn} 발급` : ''}`}
      style={[styles.card, { borderColor: look.main }]}
    >
      <View style={[styles.header, { backgroundColor: look.main }]}>
        <View style={styles.shrink}>
          {content.brand ? (
            <Text numberOfLines={1} style={[styles.brand, { color: look.brand }]}>
              {content.brand}
            </Text>
          ) : null}
          <Text numberOfLines={1} style={styles.title}>
            {content.cardTitle}
          </Text>
        </View>
        {content.icon ? <KidIcon name={content.icon} size={28} /> : null}
      </View>
      <View style={styles.body}>
        {content.fields.map((field, index) => (
          <View key={`${index}-${field.label}`}>
            <Text numberOfLines={1} style={styles.label}>
              {field.label}
            </Text>
            <Text numberOfLines={2} style={styles.value}>
              {field.value}
            </Text>
          </View>
        ))}
        <View style={styles.footer}>
          <Text style={styles.date}>{issuedOn ?? ''}</Text>
          {content.theme === 'license' && content.stamp ? (
            <View style={styles.stamp}>
              <Text style={styles.stampText}>{content.stamp}</Text>
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}

/** 2026-12-01T09:00:00Z → 2026. 12. 1. 날짜를 못 읽으면 비운다. */
export function formatIssuedAt(issuedAt: string | null): string | null {
  if (!issuedAt) return null;
  const date = new Date(issuedAt);
  if (Number.isNaN(date.getTime())) return null;
  return `${date.getFullYear()}. ${date.getMonth() + 1}. ${date.getDate()}.`;
}

const styles = StyleSheet.create({
  card: { width: 260, borderWidth: 3, borderRadius: 18, overflow: 'hidden', backgroundColor: kidColor.white },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 16, paddingVertical: 10 },
  shrink: { flexShrink: 1 },
  brand: { fontSize: 11, lineHeight: 16, fontWeight: '700' },
  title: { fontSize: 18, lineHeight: 26, fontWeight: '800', color: kidColor.white },
  body: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, gap: 8 },
  label: { fontSize: 12, lineHeight: 18, fontWeight: '700', color: kidColor.neutral500 },
  value: { fontSize: 15, lineHeight: 22, fontWeight: '800', color: kidColor.neutral900 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 36 },
  date: { fontSize: 12, lineHeight: 18, fontWeight: '400', color: kidColor.neutral500 },
  stamp: {
    borderWidth: 2,
    borderColor: '#ff6685',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    transform: [{ rotate: '-12deg' }],
  },
  stampText: { fontSize: 13, lineHeight: 18, fontWeight: '800', color: '#ff6685' },
});
