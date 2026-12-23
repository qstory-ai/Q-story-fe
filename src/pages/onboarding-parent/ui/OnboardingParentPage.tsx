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
import { qaSetupPreview } from '@/shared/qa';
import { loadTrials, rememberTrialChild } from '@/entities/trial-session';
import { afterOnboardingPath, trialChildNameForSignup } from '../model/after-onboarding';
import {
  CONSENT_VERSION,
  hasCompletedOnboarding,
  homePathFor,
  markOnboardingDone,
  recordConsents,
  useAuth,
} from '@/entities/auth';
import { ageYearsFromBirthYear, clearDiscardedChildName, grantVoiceResearchAccountConsent, trackBetaEvent } from '@/entities/analytics';
import {
  ageBandFromBirthYear,
  BirthWheelSelect,
  birthMonthWheelOptions,
  birthYearWheelOptions,
  defaultBirthYearForBand,
  findChildAvatar,
  SELECTABLE_CHILD_AVATARS,
  useChildren,
  type ChildAvatarKey,
  type Child,
} from '@/entities/child';


/** PSU-08 가입 완료 화면. 따로 갈 곳(next)이 없을 때 온보딩을 마치면 여기서 홈으로 넘어간다. */
export { ONBOARDING_PARENT_DONE_PATH } from '../model/after-onboarding';

/** 온보딩을 마친 뒤 갈 앱 내부 경로 - 반 코드로 가입했으면 그 반에 아이를 연결하는 화면(/join?code=). */
function readNext(state: unknown): string | null {
  const next = (state as { next?: unknown } | null)?.next;
  return typeof next === 'string' && /^\/(?![/\\])[^\\\s]*$/.test(next) ? next : null;
}

const REPORT_CONSENT_DETAIL =
  '완주 리포트는 보호자(그리고 아이가 속한 반의 담임 선생님과 관리자)에게만 노출돼요. 리포트에는 아이가 한 말이 그대로 보이고, 전화번호·이메일 같은 연락처만 가려요. 외부 공유는 별도 동의 없이는 하지 않아요.';
const VOICE_CONSENT_DETAIL =
  '아이의 질문 음성 원본을 음성 인식 개선과 연구를 위해 1년간 비공개로 보관해요. 체크하지 않아도 질문은 문장으로 바뀌어 그대로 이용할 수 있어요. 마이페이지에서 언제든 끌 수 있어요.';

/**
 * IA "보호자 온보딩" - 회원가입 성공 직후 자동 진입. 웹사이트 개편 시안 PAR-01(1783:707) "아이 프로필을 만들어 주세요."
 * 왼쪽에 이름·출생 연도·출생 월, 오른쪽에 아바타와 아이 관련 동의를 한 카드에 둔다. 마치면 가입 완료 화면(PSU-08)을 거쳐 홈으로,
 * 반 코드 등 갈 곳(next)이 있으면 곧장 그리로 보낸다. 2026-12-21 시안 개정으로 연도·월은 드롭다운이 됐다. 아이 등록은 "나중에" 할 수 있지만 동의는 그때도 받는다. 마친 계정이 다시 들어오면 홈으로 보낸다.
 * 사진은 시안대로 나중에 마이페이지에서 넣는다.
 */
export function OnboardingParentPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { state } = useAuth();
  const { addChild, editChild, children, load } = useChildren();
  const [next] = useState(() => readNext(location.state) ?? readNext({ next: new URLSearchParams(location.search).get('next') }));
  const { s, text, narrow, phone } = useWebScale();

  // QA iframe에서는 미리보기로 연다. 칸을 예시 값으로 채우고, 버튼을 눌러도 아이·동의를 저장하지 않고 홈으로 넘어간다.
  const [preview] = useState(() => qaSetupPreview());
  const [name, setName] = useState(() => preview ? '김하늘' : trialChildNameForSignup());
  const [birthYear, setBirthYear] = useState<number | null>(preview ? 2020 : null);
  const [birthMonth, setBirthMonth] = useState<number | null>(preview ? 5 : null);
  const [avatarKey, setAvatarKey] = useState<ChildAvatarKey>(SELECTABLE_CHILD_AVATARS[0].key);
  const [createdChild, setCreatedChild] = useState<Child | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [consentAudio, setConsentAudio] = useState(false);
  const [consentReport, setConsentReport] = useState(preview);
  const [triedSubmit, setTriedSubmit] = useState(false);

  // QA iframe에서는 이미 마친 계정도 이 화면을 다시 볼 수 있다.
  useEffect(() => {
    if (state.status === 'loading') return;
    if (state.status !== 'authenticated' || state.user.role !== 'PARENT') {
      navigate('/', { replace: true });
    } else if (hasCompletedOnboarding('parent', state.user.id) && !preview) {
      navigate(next ?? homePathFor(state.user), { replace: true });
    }
  }, [state, navigate, next, preview]);

  // 이미 아이 프로필이 있는 계정이면 같은 아이를 또 만들지 않도록 아이 입력을 숨기고 동의만 받는다.
  // 프로필 수정(아바타 등)은 홈의 아이 관리에서 할 수 있다.
  // 미리보기는 테스트 계정에 아이가 있어도 처음 가입한 보호자처럼 입력 칸을 보여 준다.
  const childExists = !preview && load.status === 'ready' && children.length > 0 && !createdChild;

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
    if (preview) {
      navigate(afterOnboardingPath(next), { replace: true });
      return;
    }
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
    navigate(afterOnboardingPath(next), { replace: true });
  }

  async function submitChild() {
    setTriedSubmit(true);
    if (!canCreateChild || birthYear === null || birthMonth === null) return;
    if (preview) {
      if (state.status === 'authenticated') navigate(afterOnboardingPath(next), { replace: true });
      return;
    }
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
      clearDiscardedChildName();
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
    navigate(afterOnboardingPath(next), { replace: true });
  }

  if (state.status !== 'authenticated') return null;

  // 체험 후기(FB-05)에서 가입하면 next가 /reports라 반 연결 문구가 아니라 기본 문구를 쓴다.
  const finishLabel = next?.startsWith('/report-access?') ? '체험 리포트 연결하기'
    : next?.startsWith('/join') || next?.startsWith('/homeroom-invite') ? '반에 아이 연결하기' : '계속하기';
  const preset = findChildAvatar(avatarKey);
  const k = Math.max(s, 0.75);
  const yearInvalid = triedSubmit && birthYear === null;
  const monthInvalid = triedSubmit && birthMonth === null;

  const yearOptions = birthYearWheelOptions();
  const monthOptions = birthMonthWheelOptions();

  const consents = (
    <View style={[styles.consents, { gap: Math.round(20 * k) }]}>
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
    <ScrollView style={styles.page} contentContainerStyle={[styles.pageContent, { paddingHorizontal: phone ? 16 : Math.round(72 * s), paddingVertical: Math.round(72 * s) }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="이전 화면으로"
        onPress={() => navigate(-1)}
        style={[styles.back, { width: Math.round(64 * k), height: Math.round(64 * k), left: phone ? 16 : Math.round(72 * s), top: Math.round(72 * s) }]}
      >
        {/* 시안의 뒤로 가기는 꺾쇠(가입 화면 AuthRoundBack과 같은 그림)다. */}
        <Image source={{ uri: '/auth/back.svg' }} resizeMode="contain"
          style={{ width: Math.round(13 * k), height: Math.round(22 * k) }} />
      </Pressable>

      <View style={[styles.column, enterFadeUp, { gap: Math.round(40 * s) }, phone && { paddingTop: Math.round(64 * k) + 16 }]}>
        <View style={[styles.heading, { gap: Math.round(16 * s) }]}>
          <Text style={[text.h1, styles.title]} accessibilityRole="header">
            {childExists ? '아이 데이터를 안전하게 다뤄요.' : '아이 프로필을 만들어 주세요.'}
          </Text>
          <Text style={[text.h4, styles.subtitle]}>
            {childExists ? '아이의 음성과 리포트에 대한 처리 방식을 확인하고 동의해 주세요.' : '아이에게 맞는 이야기와 리포트를 준비할게요.'}
          </Text>
        </View>

        <View style={[styles.card, { padding: Math.round(56 * s), borderRadius: Math.round(40 * k), gap: Math.round(56 * s) }, !narrow && !childExists && styles.cardRow]}>
          {childExists ? consents : (
            <>
              <View style={[styles.left, { gap: Math.round(28 * k) }, !narrow && styles.leftWide]}>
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
                <View style={[styles.pair, { gap: Math.round(20 * k) }, phone && styles.pairStack]}>
                  {/* 시안 PAR-01(2573:6440): 연도·월은 직접 적지 않고 드롭다운 휠에서 고른다. */}
                  <Field text={text} k={k} label="출생 연도" required flex error={yearInvalid ? '출생 연도를 골라 주세요.' : undefined}>
                    <BirthWheelSelect k={k} options={yearOptions} value={birthYear} onChange={setBirthYear}
                      initialValue={defaultBirthYearForBand('6-7')} placeholder="연도 선택" accessibilityLabel="출생 연도" invalid={yearInvalid} />
                  </Field>
                  <Field text={text} k={k} label="출생 월" required flex error={monthInvalid ? '출생 월을 골라 주세요.' : undefined}>
                    <BirthWheelSelect k={k} options={monthOptions} loop value={birthMonth} onChange={setBirthMonth}
                      initialValue={1} placeholder="월 선택" accessibilityLabel="출생 월" invalid={monthInvalid} />
                  </Field>
                </View>
              </View>

              <View style={[styles.right, { gap: Math.round(12 * k) }]}>
                <Text style={[text.title, styles.label]}>
                  아바타 <Text style={[text.bodyM, styles.muted]}>(선택)</Text>
                </Text>
                {/* 시안: 동그라미 안에는 그림만, 이름은 동그라미 아래. */}
                <View accessibilityRole="radiogroup" style={[styles.avatarGrid, { columnGap: Math.round(16 * k), rowGap: Math.round(20 * k) }]}>
                  {SELECTABLE_CHILD_AVATARS.map((option) => {
                    const selected = option.key === avatarKey;
                    return (
                      <Pressable
                        key={option.key}
                        accessibilityRole="radio"
                        accessibilityLabel={option.label}
                        aria-checked={selected}
                        onPress={() => setAvatarKey(option.key)}
                        style={({ pressed }) => [styles.avatarItem, { gap: Math.round(4 * k) }, pressed && styles.pressed]}
                      >
                        <View
                          style={[
                            styles.avatarChoice,
                            {
                              width: Math.round(151.2 * k),
                              height: Math.round(106.56 * k),
                              backgroundColor: option.tint,
                              borderColor: selected ? webColors.purple500 : webColors.neutral200,
                            },
                          ]}
                        >
                          {option.image ? (
                            <Image source={{ uri: option.image }} resizeMode="contain" style={{ width: Math.round(96 * k), height: Math.round(90 * k) }} />
                          ) : null}
                        </View>
                        <Text style={[text.bodyM, selected ? styles.avatarLabelOn : styles.avatarLabel]}>{option.label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Text style={[text.bodyM, styles.muted, { marginBottom: Math.round(24 * k) }]}>실제 아이 사진은 나중에 마이페이지에서 등록할 수 있어요.</Text>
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
                <Text style={[text.bodyS, styles.laterText]}>아이 등록은 나중에 할게요</Text>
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

function Field({ text, k, label, required, flex, error, children }: {
  text: WebText;
  k: number;
  label: string;
  required?: boolean;
  flex?: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={[{ gap: Math.round(12 * k) }, flex && styles.fieldFlex]}>
      <Text style={[text.title, styles.label]}>
        {label}
        {required ? <Text style={styles.required}>*</Text> : null}
      </Text>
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
            <Text style={required ? styles.tagRequired : styles.tagOptional}>{tag}</Text> {label}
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
    borderWidth: 2,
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
  avatarItem: { alignItems: 'center' },
  avatarChoice: {
    borderRadius: 9999,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarLabel: { color: webColors.neutral700, fontWeight: '700' },
  avatarLabelOn: { color: webColors.purple600, fontWeight: '700' },
  pressed: { opacity: 0.85 },
  consents: { width: '100%' },
  consentRow: { flexDirection: 'row', alignItems: 'center' },
  consentHit: { flexDirection: 'row', alignItems: 'center', flex: 1, minWidth: 0 },
  checkbox: { borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  checkboxOn: { backgroundColor: webColors.purple500 },
  checkboxOff: { backgroundColor: webColors.neutral50, borderWidth: 3, borderColor: webColors.neutral300 },
  checkboxError: { borderColor: webColors.error },
  consentText: { flex: 1, color: webColors.neutral900 },
  tagRequired: { color: webColors.purple600, fontWeight: '700' },
  tagOptional: { color: webColors.neutral500, fontWeight: '700' },
  consentDetail: { color: webColors.neutral700 },
  actions: { alignItems: 'center' },
  later: { minHeight: 44, justifyContent: 'center' },
  laterText: { color: webColors.neutral700, textDecorationLine: 'underline' },
  errorText: { color: webColors.error, textAlign: 'center' },
});
