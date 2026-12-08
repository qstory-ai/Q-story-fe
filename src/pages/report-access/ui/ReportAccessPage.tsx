import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { useAuth, reportDetailPath, homePathFor } from '@/entities/auth';
import { BirthYearChips, listChildren, useChildren, type Child } from '@/entities/child';
import { claimPrintedReport, previewPrintedReport, printedReportPath, validPrintedReportToken, type PrintedReportPreview } from '@/entities/story-completion';
import { messageForError } from '@/shared/api';
import { ActionButton, ErrorState, LoadingState, RadioGroup, SafeAreaView, StatusBanner, TextField, webColors } from '@/shared/ui';

export function ReportAccessPage() {
  const [params] = useSearchParams();
  const linkToken = params.get('token');
  const { state, logout } = useAuth();
  const navigate = useNavigate();
  let body;
  if (!validPrintedReportToken(linkToken)) {
    body = <ErrorState message="리포트 QR 주소가 올바르지 않아요. 인쇄물의 QR을 다시 찍어 주세요." />;
  } else if (state.status === 'loading') {
    body = <LoadingState label="로그인 상태를 확인하고 있어요…" />;
  } else if (state.status === 'anonymous') {
    const next = encodeURIComponent(printedReportPath(linkToken));
    body = <View style={styles.card}>
      <Text style={styles.cardTitle}>우리 아이의 체험 이야기를 만나보세요</Text>
      <Text style={styles.body}>가입하거나 로그인하면 아이가 나눈 대화와 활동 리포트를 확인할 수 있어요. 아이를 연결하면 수업에서 읽은 동화를 집에서도 무료로 함께 즐길 수 있어요.</Text>
      <ActionButton variant="gold" label="회원가입하고 리포트 확인하기" onPress={() => navigate(`/?flow=sign-up&role=parent&next=${next}`)} />
      <ActionButton variant="secondaryFull" label="이미 계정이 있어요 · 로그인하기" onPress={() => navigate(`/?flow=sign-in&next=${next}`)} />
    </View>;
  } else if (state.user.role !== 'PARENT') {
    body = <View style={styles.card}>
      <Text style={styles.cardTitle}>보호자 계정으로 확인해 주세요</Text>
      <Text style={styles.body}>지금은 보호자가 아닌 계정으로 로그인되어 있어요. 로그아웃한 뒤 보호자 계정으로 다시 로그인해 주세요.</Text>
      <ActionButton variant="gold" label="로그아웃하고 계속하기" onPress={logout} />
      <ActionButton variant="secondaryFull" label="내 홈으로" onPress={() => navigate(homePathFor(state.user))} />
    </View>;
  } else {
    body = <ConnectReport key={`${state.user.id}:${linkToken}`} token={state.token} linkToken={linkToken} />;
  }
  return <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.eyebrow}>큐스토리 · 체험 리포트</Text>
      <Text style={styles.title} accessibilityRole="header">우리 아이 리포트 확인하기</Text>
      {body}
    </ScrollView>
  </SafeAreaView>;
}

type Load = { status: 'loading' } | { status: 'error'; message: string } |
  { status: 'ready'; preview: PrintedReportPreview; children: Child[] };

function ConnectReport({ token, linkToken }: { token: string; linkToken: string }) {
  const navigate = useNavigate();
  const { logout, refresh } = useAuth();
  const { reload } = useChildren();
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState('new');
  const [name, setName] = useState('');
  const [birthYear, setBirthYear] = useState(new Date().getFullYear() - 6);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      const preview = await previewPrintedReport(token, linkToken, { signal: controller.signal });
      if (controller.signal.aborted) return;
      if (preview.linked) {
        navigate(reportDetailPath(preview.completionId), { replace: true });
        return;
      }
      const children = await listChildren(token, { signal: controller.signal });
      if (controller.signal.aborted) return;
      setName(preview.studentName);
      setSelected(children.length === 0 ? 'new' : children.length === 1 ? children[0].id : '');
      setLoad({ status: 'ready', preview, children });
    })().catch((failure: unknown) => {
      if (!controller.signal.aborted) setLoad({ status: 'error', message: messageForError(failure, '리포트를 확인하지 못했어요.') });
    });
    return () => controller.abort();
  }, [token, linkToken, attempt, navigate]);

  if (load.status === 'loading') return <LoadingState label="체험 리포트를 확인하고 있어요…" />;
  if (load.status === 'error') return <View style={styles.card}>
    <ErrorState message={load.message} onRetry={() => { setLoad({ status: 'loading' }); setAttempt((value) => value + 1); }} />
    <ActionButton variant="secondaryFull" label="다른 보호자 계정으로 로그인" onPress={logout} />
  </View>;

  const { preview, children } = load;
  const isNew = selected === 'new';
  const childName = isNew ? name.trim() : children.find((child) => child.id === selected)?.name;
  const date = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', dateStyle: 'long' }).format(new Date(preview.completedAt));
  async function connect() {
    if (busy || !childName) return;
    setBusy(true);
    setError(null);
    try {
      const result = await claimPrintedReport(token, linkToken, isNew ? { childName, childBirthYear: birthYear } : { childId: selected });
      await Promise.allSettled([reload(), refresh()]);
      navigate(reportDetailPath(result.completionId), { replace: true });
    } catch (failure: unknown) {
      setError(messageForError(failure, '리포트를 연결하지 못했어요. 다시 시도해 주세요.'));
      setBusy(false);
    }
  }
  return <View style={styles.card}>
    <Text style={styles.cardTitle}>{preview.studentName}의 체험 리포트</Text>
    <Text style={styles.body}>{date}{preview.className ? ` · ${preview.className}` : ''}</Text>
    <Text style={styles.body}>인쇄물의 이름과 날짜를 확인해 주세요. 우리 아이가 맞다면 아래 프로필에 체험 기록을 연결할게요.</Text>
    <RadioGroup accessibilityLabel="체험 기록을 연결할 아이" value={selected} onChange={setSelected} options={[
      ...children.map((child) => ({ value: child.id, label: child.name, description: child.birthYear ? `${child.birthYear}년생` : undefined })),
      { value: 'new', label: '새 아이로 등록하기' },
    ]} />
    {isNew && <>
      <TextField label="아이 이름 또는 별명" value={name} onChangeText={setName} maxLength={40} />
      <BirthYearChips value={birthYear} onChange={setBirthYear} />
    </>}
    <Text style={styles.body}>연결한 기록은 수업 리포트에 남아요. 이 동화는 별도 결제 없이 집에서도 아이와 함께 읽을 수 있어요.</Text>
    {error && <StatusBanner variant="warning" label={error} />}
    <ActionButton variant="gold" label={busy ? '연결하고 있어요…' : `${childName || '아이'}에게 연결하고 리포트 보기`}
      disabled={busy || !childName} loading={busy} onPress={() => { void connect(); }} />
  </View>;
}

// 새 스타일(연한 neutral50 바탕 위 흰 둥근 카드, 보라 강조) - 웹 공통 팔레트(webColors)를 쓴다.
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: webColors.neutral50 },
  content: { width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 40, gap: 16 },
  eyebrow: {
    alignSelf: 'flex-start',
    overflow: 'hidden',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '700',
    color: webColors.purple500,
    backgroundColor: webColors.purple50,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 5,
  },
  title: { fontSize: 28, lineHeight: 38, fontWeight: '800', color: webColors.neutral900, marginBottom: 4 },
  card: {
    gap: 18,
    padding: 28,
    backgroundColor: webColors.white,
    borderRadius: 32,
    borderWidth: 2,
    borderColor: webColors.neutral100,
  },
  cardTitle: { fontSize: 22, lineHeight: 32, fontWeight: '800', color: webColors.neutral900 },
  body: { fontSize: 16, lineHeight: 25, color: webColors.neutral700 },
});
