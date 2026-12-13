import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocation, useNavigate } from 'react-router-dom';

import {
  Icon,
  StatusBanner,
  WebPillButton,
  enterFadeUp,
  useWebScale,
  webColors,
  type WebText,
} from '@/shared/ui';
import { messageForError } from '@/shared/api';
import { qaSandboxParam } from '@/shared/qa';
import { loadTrials, rememberTrialChild } from '@/entities/trial-session';
import {
  CONSENT_VERSION,
  hasCompletedOnboarding,
  homePathFor,
  markOnboardingDone,
  recordConsents,
  useAuth,
} from '@/entities/auth';
import { ageYearsFromBirthYear, grantVoiceResearchAccountConsent, trackBetaEvent } from '@/entities/analytics';
import {
  ageBandFromBirthYear,
  findChildAvatar,
  SELECTABLE_CHILD_AVATARS,
  useChildren,
  type ChildAvatarKey,
  type Child,
} from '@/entities/child';

import { ScrollPickerField } from './scroll-picker-field';

/** 온보딩을 마친 뒤 갈 앱 내부 경로 - 반 코드로 가입했으면 그 반에 아이를 연결하는 화면(/join?code=). */
function readNext(state: unknown): string | null {
  const next = (state as { next?: unknown } | null)?.next;
  return typeof next === 'string' && /^\/(?![/\\])[^\\\s]*$/.test(next) ? next : null;
}

const REPORT_CONSENT_DETAIL =
  '완주 리포트는 보호자(그리고 아이가 속한 반의 담임 선생님과 관리자)에게만 노출돼요. 리포트에는 아이가 한 말이 그대로 보이고, 전화번호·이메일 같은 연락처만 가려요. 외부 공유는 별도 동의 없이는 하지 않아요.';
/** 출생 연도 휠 - 올해 기준 2~14세(예전 직접 입력과 같은 범위), 위에서부터 오래된 해. */
function birthYearChoices(now = new Date()): number[] {
  const year = now.getFullYear();
  const years: number[] = [];
  for (let y = year - 14; y <= year - 2; y += 1) years.push(y);
  return years;
}
const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;
const formatYear = (year: number) => `${year}년`;
const formatMonth = (month: number) => `${month}월`;

const VOICE_CONSENT_DETAIL =
  '아이의 질문 음성 원본을 음성 인식 개선과 연구를 위해 1년간 비공개로 보관해요. 체크하지 않아도 질문은 문장으로 바뀌어 그대로 이용할 수 있어요. 마이페이지에서 언제든 끌 수 있어요.';

/**
 * IA "보호자 온보딩" - 회원가입 성공 직후 자동 진입. 웹사이트 개편 시안 PAR-01(1783:707) "아이 프로필을 만들어 주세요."
 * 왼쪽에 이름·출생 연도·출생 월, 오른쪽에 아바타와 아이 관련 동의를 한 카드에 두고 완료 화면 없이 곧장 홈(또는 반 연결 화면)으로
 * 보낸다. 아이 등록은 "나중에" 할 수 있지만 동의는 그때도 받는다. 마친 계정이 다시 들어오면 홈으로 보낸다.
 * 사진은 시안대로 나중에 마이페이지에서 넣는다.
 */
export function OnboardingParentPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { state } = useAuth();
  const { addChild, editChild, children, load } = useChildren();
  const [next] = useState(() => readNext(location.state) ?? readNext({ next: new URLSearchParams(location.search).get('next') }));
  const { s, text, narrow, phone } = useWebScale();

  const [name, setName] = useState('');
  const [birthYear, setBirthYear] = useState<number | null>(null);
  const [birthMonth, setBirthMonth] = useState<number | null>(null);
  const [openPicker, setOpenPicker] = useState<'year' | 'month' | null>(null);
  const [yearOptions] = useState(() => birthYearChoices());
  const [avatarKey, setAvatarKey] = useState<ChildAvatarKey>(SELECTABLE_CHILD_AVATARS[0].key);
  const [createdChild, setCreatedChild] = useState<Child | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [consentAudio, setConsentAudio] = useState(false);
  const [consentReport, setConsentReport] = useState(false);
  const [triedSubmit, setTriedSubmit] = useState(false);

  // QA iframe에서 ?qaPreview=1로 열면 이미 마친 계정도 이 화면을 다시 볼 수 있다.
  useEffect(() => {
    if (state.status === 'loading') return;
    if (state.status !== 'authenticated' || state.user.role !== 'PARENT') {
      navigate('/', { replace: true });
    } else if (hasCompletedOnboarding('parent', state.user.id) && qaSandboxParam('qaPreview') !== '1') {
      navigate(next ?? homePathFor(state.user), { replace: true });
    }
  }, [state, navigate, next]);

  // 이미 아이 프로필이 있는 계정이면 같은 아이를 또 만들지 않도록 아이 입력을 숨기고 동의만 받는다.
  // 프로필 수정(아바타 등)은 홈의 아이 관리에서 할 수 있다.
  const childExists = load.status === 'ready' && children.length > 0 && !createdChild;

  // 리포트 표시 범위만 필수다. 음성 원본 보관은 선택이라 체크하지 않아도 다음으로 넘어간다.
  const consented = consentReport;
  const childValid = name.trim().length > 0 && birthYear !== null && birthMonth !== null;
  const canCreateChild = childValid && consented && !submitting;

  /** 동의 이력을 서버에 남긴다. 하나라도 실패하면 던져서 다음 단계로 넘어가지 않게 한다. */
  async function saveConsents() {
    if (state.status !== 'authenticated') throw new Error('not authenticated');
    await recordConsents(state.token, {
      source: 'ONBOARDING',
      items: [{ type: 'CHILD_REPORT_SCOPE', agreed: true, version: CONSENT_VERSION }],
    });
    if (consentAudio) await grantVoiceResearchAccountConsent(state.token, 'ONBOARDING');
    void trackBetaEvent('consent_saved', { voice_research: consentAudio, report_scope: true });
  }

  async function finish() {
    if (state.status !== 'authenticated' || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await saveConsents();
    } catch (failure: unknown) {
      setError(messageForError(failure, '동의 내용을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.'));
      setSubmitting(false);
      return;
    }
    markOnboardingDone('parent', state.user.id);
    navigate(next ?? homePathFor(state.user), { replace: true });
  }

  async function submitChild() {
    setTriedSubmit(true);
    if (!canCreateChild || birthYear === null || birthMonth === null) return;
    setSubmitting(true);
    setError(null);
    try {
      await saveConsents();
    } catch (failure: unknown) {
      setError(messageForError(failure, '동의 내용을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.'));
      setSubmitting(false);
      return;
    }
    try {
      const ageBand = ageBandFromBirthYear(birthYear);
      // birthMonth는 be 143부터 저장된다. 그 전 서버는 모르는 필드라 무시하고 나머지로 프로필을 만든다.
      const input = { name: name.trim(), birthYear, birthMonth, ageBand, avatarKey };
      const created = createdChild ? await editChild(createdChild.id, input) : await addChild(input);
      setCreatedChild(created);
      // 로그인 전에 한 체험 기록이 있으면 방금 만든 아이 기록으로 옮기라고 남긴다(sync-demo-completion이 읽는다).
      if (loadTrials().length) rememberTrialChild(created.id);
      if (!createdChild) void trackBetaEvent('child_registered', { age_years: ageYearsFromBirthYear(birthYear), age_band: ageBand });
    } catch (failure: unknown) {
      setError(messageForError(failure, '아이 프로필을 만들지 못했어요. 잠시 후 다시 시도해 주세요.'));
      setSubmitting(false);
      return;
    }
    if (state.status !== 'authenticated') return;
    markOnboardingDone('parent', state.user.id);
    navigate(next ?? homePathFor(state.user), { replace: true });
  }

  if (state.status !== 'authenticated') return null;

  // 체험 후기(FB-05)에서 가입하면 next가 /reports라 반 연결 문구가 아니라 기본 문구를 쓴다.
  const finishLabel = next?.startsWith('/report-access?') ? '체험 리포트 연결하기'
    : next?.startsWith('/join') || next?.startsWith('/homeroom-invite') ? '반에 아이 연결하기' : '계속하기';
  const preset = findChildAvatar(avatarKey);
  const k = Math.max(s, 0.75);
  const yearInvalid = triedSubmit && birthYear === null;
  const monthInvalid = triedSubmit && birthMonth === null;
  const closePicker = () => setOpenPicker(null);

  const consents = (
    <View style={[styles.consents, { gap: Math.round(23 * k) }]}>
      <ConsentRow
        text={text}
        k={k}
        tag="[필수]"
        required
        label="아동 개인정보 처리에 대한 법정대리인 동의"
        detail={REPORT_CONSENT_DETAIL}
        checked={consentReport}
        onChange={setConsentReport}
        showError={triedSubmit && !consentReport}
      />
      <ConsentRow
        text={text}
        k={k}
        tag="[선택]"
        label="음성 원본 추가 보관 · 연구용 활용 동의"
        detail={VOICE_CONSENT_DETAIL}
        checked={consentAudio}
        onChange={setConsentAudio}
      />
    </View>
  );

  return (
    <ScrollView style={styles.page} contentContainerStyle={[styles.pageContent, { paddingHorizontal: phone ? 16 : Math.round(72 * s), paddingTop: Math.round(84 * s), paddingBottom: Math.round(72 * s) }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="이전 화면으로"
        onPress={() => navigate(-1)}
        style={[styles.back, { width: Math.round(95 * k), height: Math.round(95 * k), left: phone ? 16 : Math.round(72 * s), top: Math.round(72 * s) }]}
      >
        <Image source={{ uri: '/auth/back.svg' }} resizeMode="contain" style={{ width: Math.round(19.44 * k), height: Math.round(32.4 * k) }} />
      </Pressable>

      <View style={[styles.column, enterFadeUp, { gap: Math.round(24 * s) }, phone && { paddingTop: Math.round(95 * k) + 16 }]}>
        <View style={[styles.heading, { gap: Math.round(8 * s), marginBottom: Math.round(36 * s) }]}>
          <Text style={[text.h1, styles.title]} accessibilityRole="header">
            {childExists ? '아이 데이터를 안전하게 다뤄요.' : '아이 프로필을 만들어 주세요.'}
          </Text>
          <Text style={[text.h4, styles.subtitle]}>
            {childExists ? '아이의 음성과 리포트에 대한 처리 방식을 확인하고 동의해 주세요.' : '아이에게 맞는 이야기와 리포트를 준비할게요.'}
          </Text>
        </View>

        <View style={[styles.card, { padding: Math.round(56 * s), borderRadius: Math.round(48 * k), gap: Math.round(56 * s) }, !narrow && !childExists && styles.cardRow, openPicker && styles.raised]}>
          {childExists ? consents : (
            <>
              <View style={[styles.left, { gap: Math.round(28 * k) }, !narrow && styles.leftWide, openPicker && styles.raised]}>
                <View style={[styles.preview, { width: Math.round(162 * k), height: Math.round(162 * k), backgroundColor: preset.tint ?? webColors.orange100 }]}>
                  {preset.image ? (
                    <Image source={{ uri: preset.image }} resizeMode="contain" accessibilityLabel={`${preset.label} 아바타`}
                      style={{ width: Math.round(150 * k), height: Math.round(150 * k) }} />
                  ) : null}
                </View>
                <Field text={text} k={k} label="아이 이름 또는 별명" required>
                  <WebInput k={k} text={text} value={name} onChangeText={setName} placeholder="예) 민준" maxLength={40}
                    accessibilityLabel="아이 이름 또는 별명" invalid={triedSubmit && name.trim().length === 0} />
                </Field>
                <View style={[styles.pair, { gap: Math.round(16 * k) }, phone && styles.pairStack, openPicker && styles.raised]}>
                  <Field text={text} k={k} label="출생 연도" required flex raised={openPicker === 'year'} error={yearInvalid ? '출생 연도를 골라 주세요.' : undefined}>
                    <ScrollPickerField k={k} text={text} label="출생 연도" options={yearOptions} value={birthYear}
                      defaultValue={new Date().getFullYear() - 6} format={formatYear} placeholder="연도 선택"
                      open={openPicker === 'year'} onOpen={() => setOpenPicker('year')} onClose={closePicker}
                      onChange={setBirthYear} invalid={yearInvalid} />
                  </Field>
                  <Field text={text} k={k} label="출생 월" required flex raised={openPicker === 'month'} error={monthInvalid ? '출생 월을 골라 주세요.' : undefined}>
                    <ScrollPickerField k={k} text={text} label="출생 월" options={MONTHS} value={birthMonth}
                      defaultValue={1} format={formatMonth} placeholder="월 선택"
                      open={openPicker === 'month'} onOpen={() => setOpenPicker('month')} onClose={closePicker}
                      onChange={setBirthMonth} invalid={monthInvalid} />
                  </Field>
                </View>
              </View>

              <View style={styles.right}>
                <View style={[styles.labelRow, { gap: Math.round(12 * k), marginBottom: Math.round(12 * k) }]}>
                  <Text style={[text.title, styles.label]}>아바타</Text>
                  <Text style={[text.bodyM, styles.muted]}>(선택)</Text>
                </View>
                <View accessibilityRole="radiogroup" style={[styles.avatarGrid, { columnGap: Math.round(16 * k), rowGap: Math.round(22 * k) }]}>
                  {SELECTABLE_CHILD_AVATARS.map((option) => {
                    const selected = option.key === avatarKey;
                    return (
                      <Pressable
                        key={option.key}
                        accessibilityRole="radio"
                        accessibilityLabel={option.label}
                        aria-checked={selected}
                        onPress={() => setAvatarKey(option.key)}
                        style={({ pressed }) => [styles.avatarChoice, { gap: Math.round(4 * k) }, pressed && styles.pressed]}
                      >
                        <View
                          style={[
                            styles.avatarCircle,
                            {
                              width: Math.round(151 * k),
                              height: Math.round(106 * k),
                              backgroundColor: option.tint,
                              borderColor: selected ? webColors.purple500 : webColors.neutral200,
                            },
                          ]}
                        >
                          {option.image ? (
                            <Image source={{ uri: option.image }} resizeMode="contain" style={{ width: Math.round(94 * k), height: Math.round(94 * k) }} />
                          ) : null}
                        </View>
                        <Text style={[text.bodyMBold, selected ? styles.avatarLabelOn : styles.avatarLabel]}>{option.label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Text style={[text.bodyM, styles.muted, { marginTop: Math.round(8 * k), marginBottom: Math.round(40 * k) }]}>
                  실제 아이 사진은 나중에 마이페이지에서 등록할 수 있어요.
                </Text>
                {consents}
              </View>
            </>
          )}
        </View>

        {error ? <StatusBanner variant="warning" label={error} /> : null}

        <View style={[styles.actions, { gap: Math.round(16 * s) }]}>
          {childExists ? (
            <WebPillButton size="lg" arrow label={`동의하고 ${finishLabel}`} onPress={() => { setTriedSubmit(true); if (consented) void finish(); }} loading={submitting} />
          ) : (
            <>
              <WebPillButton size="lg" arrow label={`등록하고 ${finishLabel}`} onPress={() => { void submitChild(); }} loading={submitting} />
              {/* 아이 등록만 미룬다 - 동의는 그때도 필요하다(아이를 나중에 등록해도 같은 처리 방식이 적용된다). */}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="아이 등록 나중에 하기"
                onPress={() => { setTriedSubmit(true); if (consented) void finish(); }}
                disabled={submitting}
                hitSlop={8}
                style={styles.later}
              >
                <Text style={[text.bodyM, styles.laterText]}>아이 등록은 나중에 할게요</Text>
              </Pressable>
            </>
          )}
          {triedSubmit && !consented ? (
            <Text style={[text.bodyS, styles.errorText]}>[필수] 법정대리인 동의를 체크해 주세요.</Text>
          ) : null}
        </View>
      </View>
    </ScrollView>
  );
}

/* -------------------------------------------------------------- helpers */

function Field({ text, k, label, required, flex, raised, error, children }: {
  text: WebText;
  k: number;
  label: string;
  required?: boolean;
  flex?: boolean;
  /** 이 칸의 선택 휠이 열려 있으면 옆 칸 위로 올린다. */
  raised?: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={[{ gap: Math.round(12 * k) }, flex && styles.fieldFlex, raised && styles.raised]}>
      <View style={[styles.labelRow, { gap: 4 }]}>
        <Text style={[text.title, styles.label]}>{label}</Text>
        {required ? <Text style={[text.title, styles.required]}>*</Text> : null}
      </View>
      {children}
      {error ? <Text style={[text.bodyS, styles.errorText]}>{error}</Text> : null}
    </View>
  );
}

function WebInput({ k, text, invalid, ...props }: React.ComponentProps<typeof TextInput> & { k: number; text: WebText; invalid?: boolean }) {
  return (
    <TextInput
      {...props}
      placeholderTextColor={webColors.neutral500}
      style={[
        styles.input,
        text.bodyL,
        { height: Math.round(77.76 * k), paddingHorizontal: Math.round(24 * k), borderRadius: Math.round(32 * k) },
        invalid && styles.inputInvalid,
      ]}
    />
  );
}

function ConsentRow({ text, k, tag, required = false, label, detail, checked, onChange, showError = false }: {
  text: WebText;
  k: number;
  tag: string;
  required?: boolean;
  label: string;
  detail: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  showError?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const box = Math.round(43.2 * k);
  return (
    <View style={{ gap: 8 }}>
      <View style={[styles.consentRow, { gap: Math.round(12 * k) }]}>
        <Pressable
          accessibilityRole="checkbox"
          aria-checked={checked}
          accessibilityLabel={`${tag} ${label}`}
          onPress={() => onChange(!checked)}
          style={[styles.consentHit, { gap: Math.round(12 * k) }]}
        >
          <View style={[styles.checkbox, { width: box, height: box }, checked ? styles.checkboxOn : styles.checkboxOff, showError && styles.checkboxError]}>
            {checked ? <Icon name="check" size={Math.round(26 * k)} color={webColors.white} strokeWidth={3} /> : null}
          </View>
          <Text style={[text.bodyM, styles.consentText]}>
            <Text style={required ? styles.tagRequired : styles.tagOptional}>{tag}</Text>{'  '}{label}
          </Text>
        </Pressable>
        <Pressable accessibilityRole="button" aria-expanded={open} accessibilityLabel={`${label} 내용 보기`} onPress={() => setOpen(!open)} hitSlop={8}>
          <Text style={[text.bodyM, styles.muted]}>보기</Text>
        </Pressable>
      </View>
      {open ? <Text style={[text.bodyS, styles.consentDetail, { marginLeft: box + Math.round(12 * k) }]}>{detail}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: webColors.purple100 },
  pageContent: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  back: {
    position: 'absolute',
    zIndex: 1,
    borderRadius: 9999,
    backgroundColor: webColors.purple500,
    alignItems: 'center',
    justifyContent: 'center',
  },
  column: { width: '100%', maxWidth: 1728, alignItems: 'center' },
  heading: { alignItems: 'center', maxWidth: '100%' },
  title: { color: webColors.neutral900, textAlign: 'center' },
  subtitle: { color: webColors.neutral700, textAlign: 'center' },
  card: {
    width: '100%',
    backgroundColor: webColors.white,
    borderWidth: 3,
    borderColor: webColors.purple500,
  },
  cardRow: { flexDirection: 'row', alignItems: 'flex-start' },
  left: { alignItems: 'stretch' },
  leftWide: { flexBasis: 775, flexShrink: 1, flexGrow: 0 },
  right: { flex: 1, minWidth: 0 },
  preview: { alignSelf: 'center', borderRadius: 9999, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  pair: { flexDirection: 'row' },
  pairStack: { flexDirection: 'column' },
  fieldFlex: { flex: 1, minWidth: 0 },
  label: { color: webColors.neutral900 },
  required: { color: webColors.orange700 },
  muted: { color: webColors.neutral500, fontWeight: '400' },
  input: {
    backgroundColor: webColors.neutral50,
    borderWidth: 1,
    borderColor: webColors.neutral200,
    color: webColors.neutral900,
    outlineColor: webColors.purple500,
  } as object,
  inputInvalid: { borderColor: webColors.error },
  avatarGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  avatarChoice: { alignItems: 'center' },
  avatarCircle: {
    borderRadius: 9999,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarLabel: { color: webColors.neutral700 },
  avatarLabelOn: { color: webColors.purple600, fontWeight: '700' },
  pressed: { opacity: 0.85 },
  labelRow: { flexDirection: 'row', alignItems: 'baseline' },
  raised: { zIndex: 20 },
  consents: { width: '100%' },
  consentRow: { flexDirection: 'row', alignItems: 'center' },
  consentHit: { flexDirection: 'row', alignItems: 'center', flex: 1, minWidth: 0 },
  checkbox: { borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  checkboxOn: { backgroundColor: webColors.purple500 },
  checkboxOff: { backgroundColor: webColors.neutral50, borderWidth: 3, borderColor: webColors.neutral300 },
  checkboxError: { borderColor: webColors.error },
  consentText: { flex: 1, color: webColors.neutral900 },
  tagRequired: { color: webColors.purple600, fontWeight: '700' },
  tagOptional: { color: webColors.neutral500 },
  consentDetail: { color: webColors.neutral700 },
  actions: { alignItems: 'center' },
  later: { minHeight: 44, justifyContent: 'center' },
  laterText: { color: webColors.neutral700, textDecorationLine: 'underline' },
  errorText: { color: webColors.error, textAlign: 'center' },
});
