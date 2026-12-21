import { StyleSheet, Text, View } from 'react-native';
import { useLocation, useNavigate } from 'react-router-dom';

import { LEGAL_DOCS, LEGAL_EFFECTIVE_DATE, LegalDocumentBody, legalDocForPath, type LegalDocKind } from '@/entities/legal';
import { AuthLink, AuthPage, authColors, useAuthScale } from '@/shared/ui';

const OTHER_DOCS: Record<LegalDocKind, LegalDocKind[]> = {
  service: ['privacy', 'marketing'],
  privacy: ['service', 'marketing'],
  marketing: ['service', 'privacy'],
};

/**
 * /terms, /privacy, /marketing. 로그인 없이 누구나 볼 수 있다. 다시 동의 화면(ReconsentGate)도 이 주소는 막지 않는다.
 * 본문은 앱 안에 들어 있어서(entities/legal/content) 서버나 노션이 없어도 뜬다.
 */
export function LegalPage() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { px, font } = useAuthScale();
  const doc = legalDocForPath(pathname) ?? LEGAL_DOCS.service;

  return (
    <AuthPage topBar={{ onLogo: () => navigate('/') }}>
      <View style={[styles.content, { paddingTop: Math.max(24, px(56)), paddingBottom: Math.max(40, px(96)) }]}>
        <Text
          accessibilityRole="header"
          aria-level={1}
          style={[styles.title, { fontSize: font(44, 24), lineHeight: font(44, 24) * 1.3 }]}
        >
          {doc.title}
        </Text>
        <Text style={styles.meta}>시행일 {LEGAL_EFFECTIVE_DATE}</Text>
        <View style={styles.body}>
          <LegalDocumentBody doc={doc} />
        </View>
        <View style={styles.links}>
          {OTHER_DOCS[doc.kind].map((kind) => (
            <AuthLink key={kind} label={LEGAL_DOCS[kind].title} onPress={() => navigate(LEGAL_DOCS[kind].path)} />
          ))}
        </View>
      </View>
    </AuthPage>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: 20 },
  title: { color: authColors.text, fontWeight: '800' },
  meta: { marginTop: 8, color: authColors.textSecondary, fontSize: 14, lineHeight: 20 },
  body: { marginTop: 24 },
  links: { marginTop: 40, flexDirection: 'row', flexWrap: 'wrap', gap: 20 },
});
