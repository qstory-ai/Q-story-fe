import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/entities/auth';
import { classInviteLink } from '@/features/invite-issue';
import { ActionButton, LoadingState, storybookTheme } from '@/shared/ui';

import { GuardianContactApiError, listGuardianContacts, markGuardianContactsSent } from '../api/guardian-contacts-api';
import {
  formatPhone,
  guardianContactsCsv,
  guardianLink,
  guardianMessage,
  type GuardianContact,
} from '../model/guardian-contacts';

const FORBIDDEN_COPY = '팀 계정으로 로그인해 주세요';

type Row = { contact: GuardianContact; link: string | null; message: string };
type Status = { kind: 'loading' } | { kind: 'ready' } | { kind: 'error'; message: string };

async function copyText(value: string) {
  if (typeof navigator === 'undefined' || !navigator.clipboard) return false;
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    return false;
  }
}

function downloadCsv(name: string, csv: string) {
  if (typeof document === 'undefined') return;
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function formatTime(value: string) {
  return new Date(value).toLocaleString('ko-KR', { dateStyle: 'short', timeStyle: 'short' });
}

/**
 * 체험 보호자 문자 목록(/internal/guardian-contacts). 메뉴에 걸지 않는다. 서버가 STAFF만 허용한다.
 * 도서관 체험에서 선생님이 아이를 올릴 때 받은 보호자 번호를 모아 보여 주고, 운영진이 문자를 손으로 보낸 뒤 보냄 표시를 한다.
 * 최근 30일만 보이고 그보다 오래된 번호는 서버가 지운다.
 */
export function InternalGuardianContactsPage() {
  const { state } = useAuth();
  const token = state.status === 'authenticated' && state.user.role === 'STAFF' ? state.token : null;
  const [contacts, setContacts] = useState<GuardianContact[]>([]);
  const [status, setStatus] = useState<Status>({ kind: 'loading' });
  const [showSent, setShowSent] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    listGuardianContacts(token)
      .then((found) => {
        if (cancelled) return;
        setContacts(found);
        setStatus({ kind: 'ready' });
      })
      .catch((failure: unknown) => {
        if (cancelled) return;
        const forbidden = failure instanceof GuardianContactApiError && (failure.status === 401 || failure.status === 403);
        setStatus({ kind: 'error', message: forbidden ? FORBIDDEN_COPY : '목록을 불러오지 못했어요.' });
      });
    return () => {
      cancelled = true;
    };
  }, [token, attempt]);

  const reload = () => {
    setStatus({ kind: 'loading' });
    setNotice(null);
    setAttempt((value) => value + 1);
  };

  const rows = useMemo<Row[]>(
    () =>
      contacts
        .filter((contact) => showSent || !contact.sentAt)
        .map((contact) => {
          const link = guardianLink(contact, classInviteLink);
          return { contact, link, message: guardianMessage(contact, link) };
        }),
    [contacts, showSent],
  );
  const unsentCount = contacts.filter((contact) => !contact.sentAt).length;

  const mark = async (ids: string[], sent: boolean) => {
    if (!token || ids.length === 0) return;
    setBusy(true);
    try {
      await markGuardianContactsSent(token, ids, sent);
      const now = new Date().toISOString();
      setContacts((prev) =>
        prev.map((contact) => (ids.includes(contact.id) ? { ...contact, sentAt: sent ? now : null } : contact)),
      );
      setNotice(sent ? `${ids.length}명을 보냄으로 표시했어요.` : '보냄 표시를 지웠어요.');
    } catch {
      setNotice('표시하지 못했어요. 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  };

  const copy = async (value: string, what: string) => {
    setNotice((await copyText(value)) ? `${what}를 복사했어요.` : '복사하지 못했어요. 직접 선택해 주세요.');
  };

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <View style={styles.panel}>
        <Text style={styles.eyebrow}>팀 내부</Text>
        <Text style={styles.title} accessibilityRole="header">
          체험 보호자 문자
        </Text>
        <Text style={styles.body}>
          현장에서 아이를 올릴 때 받은 보호자 번호예요. 문자를 보낸 뒤 보냄으로 표시해 주세요. 최근 30일만 보이고 그보다
          오래된 번호는 지워져요.
        </Text>
        <View style={styles.actions}>
          <ActionButton
            label={`안 보낸 ${unsentCount}명 CSV`}
            variant="primary"
            size="sm"
            disabled={unsentCount === 0}
            onPress={() => {
              const unsent = rows.filter((row) => !row.contact.sentAt);
              downloadCsv(`guardian-contacts-${new Date().toISOString().slice(0, 10)}.csv`, guardianContactsCsv(unsent));
            }}
          />
          <ActionButton
            label="안 보낸 번호 모두 보냄 표시"
            variant="outline"
            size="sm"
            disabled={unsentCount === 0 || busy}
            onPress={() => void mark(contacts.filter((contact) => !contact.sentAt).map((contact) => contact.id), true)}
          />
          <ActionButton
            label={showSent ? '보낸 번호 숨기기' : '보낸 번호도 보기'}
            variant="ghost"
            size="sm"
            onPress={() => setShowSent((value) => !value)}
          />
          <ActionButton label="새로고침" variant="ghost" size="sm" disabled={!token} onPress={reload} />
        </View>
        {notice ? <Text style={styles.body}>{notice}</Text> : null}
      </View>

      {state.status !== 'loading' && !token ? <Text style={styles.error}>{FORBIDDEN_COPY}</Text> : null}
      {token && status.kind === 'loading' ? <LoadingState label="목록을 불러오는 중이에요…" /> : null}
      {status.kind === 'error' ? <Text style={styles.error}>{status.message}</Text> : null}

      {status.kind === 'ready' ? (
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>{showSent ? `전체 ${rows.length}명` : `안 보낸 ${rows.length}명`}</Text>
          {rows.length === 0 ? <Text style={styles.body}>보낼 번호가 없어요.</Text> : null}
          {rows.map(({ contact, link, message }) => (
            <View key={contact.id} style={styles.row}>
              <Text style={styles.rowTitle}>
                {contact.childName} · {formatPhone(contact.phone)}
              </Text>
              <Text style={styles.rowMeta}>
                {[contact.organizationName, contact.className].filter(Boolean).join(' ')} · {formatTime(contact.createdAt)}
                {contact.linked ? ' · 보호자 연결됨' : ''}
                {contact.sentAt ? ` · ${formatTime(contact.sentAt)} 보냄` : ''}
              </Text>
              <Text style={styles.message} selectable>
                {message}
              </Text>
              <View style={styles.actions}>
                <ActionButton label="문자 복사" variant="outline" size="sm" onPress={() => void copy(message, '문자')} />
                <ActionButton
                  label="번호 복사"
                  variant="ghost"
                  size="sm"
                  onPress={() => void copy(contact.phone, '번호')}
                />
                {link ? (
                  <ActionButton label="링크 복사" variant="ghost" size="sm" onPress={() => void copy(link, '링크')} />
                ) : null}
                <ActionButton
                  label={contact.sentAt ? '보냄 취소' : '보냄 표시'}
                  variant={contact.sentAt ? 'ghost' : 'secondary'}
                  size="sm"
                  disabled={busy}
                  onPress={() => void mark([contact.id], !contact.sentAt)}
                />
              </View>
            </View>
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: storybookTheme.color.background },
  content: {
    width: '100%',
    maxWidth: 1100,
    alignSelf: 'center',
    gap: 16,
    paddingHorizontal: storybookTheme.spacing.ml,
    paddingVertical: storybookTheme.spacing.lg,
  },
  panel: {
    width: '100%',
    gap: 10,
    backgroundColor: storybookTheme.color.contentPanel,
    borderRadius: storybookTheme.radius.card,
    borderWidth: 1,
    borderColor: storybookTheme.color.contentPanelBorder,
    padding: 20,
  },
  eyebrow: { fontSize: storybookTheme.type.xs, fontWeight: '700', color: storybookTheme.color.error, letterSpacing: 0.4 },
  title: { fontSize: storybookTheme.type.lg, fontWeight: '900', color: storybookTheme.color.onContent },
  body: { fontSize: storybookTheme.type.sm, lineHeight: 21, color: storybookTheme.color.onContentMuted },
  error: { fontSize: storybookTheme.type.sm, color: storybookTheme.color.error, textAlign: 'center' },
  panelTitle: { fontSize: storybookTheme.type.md, fontWeight: '900', color: storybookTheme.color.onContent },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: {
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderTopWidth: 1,
    borderTopColor: storybookTheme.color.contentPanelBorder,
  },
  rowTitle: { fontSize: storybookTheme.type.sm, fontWeight: '700', color: storybookTheme.color.onContent },
  rowMeta: { fontSize: storybookTheme.type.xs, color: storybookTheme.color.onContentMuted },
  message: {
    fontSize: storybookTheme.type.xs,
    lineHeight: 18,
    color: storybookTheme.color.onContent,
    backgroundColor: storybookTheme.color.contentSurface,
    borderRadius: 8,
    padding: 10,
  },
});
