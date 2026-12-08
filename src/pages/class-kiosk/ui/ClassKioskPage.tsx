import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useNavigate, useParams } from 'react-router-dom';

import {
  Checkbox,
  ErrorState,
  LoadingState,
  Modal,
  ModalBody,
  SafeAreaView,
  TextField,
  borderWidth,
  radius,
  semanticColors,
  space,
  textStylesFor,
} from '@/shared/ui';
import { messageForError } from '@/shared/api';
import {
  TUTOR_PATHS,
  addClassStudent,
  reportPrintPath,
  fetchClass,
  listClassStudents,
  useAuth,
  type ClassResponse,
  type ClassStudentResponse,
} from '@/entities/auth';
import { listStories, type StoryCatalogEntry } from '@/entities/story';
import { storyPlayPath } from '@/features/story-library';
import { ClassLinkButton, ClassLinkCard, ClassLinkStage } from '@/widgets/class-link';

import { duplicateNames, guardianPhoneDigits, pickKioskStory, sortKioskStudents } from '../model/kiosk';

const L = semanticColors.light;

type LoadState =
  | { requestKey: string; status: 'loading' }
  | {
      requestKey: string;
      status: 'ready';
      classGroup: ClassResponse;
      students: ClassStudentResponse[];
      stories: StoryCatalogEntry[];
    }
  | { requestKey: string; status: 'error'; message: string };

/**
 * 체험 모드(도서관 행사 등) - 선생님이 태블릿마다 이 화면을 띄워 두면 아이가 자기 이름을 눌러 이야기를 시작한다.
 * 재생은 수업 없이 tutorStudentId만 실어 그 아이 한 명의 기록으로 남고, 보호자가 이어져 있으면 바로 리포트가 간다.
 * 미리 가입하지 않은 아이는 "처음 왔어요"로 이름만 올리고, 다 읽은 뒤 화면의 QR로 보호자가 가입하면 오늘 기록이 보인다.
 * 그때 보호자 휴대폰 번호를 같이 받을 수 있다(선택). 체험이 끝나면 운영진이 그 번호로 연결 링크 문자를 보낸다.
 */
export function ClassKioskPage() {
  const { classId } = useParams<{ classId: string }>();
  const navigate = useNavigate();
  const { state } = useAuth();
  const token = state.status === 'authenticated' ? state.token : null;
  const isTutor = state.status === 'authenticated' && state.user.role === 'TUTOR';
  const [attempt, setAttempt] = useState(0);
  const requestKey = `${classId ?? ''}:${attempt}`;
  const [load, setLoad] = useState<LoadState>({ requestKey, status: 'loading' });
  const [storyId, setStoryId] = useState<string | null>(null);
  const [picked, setPicked] = useState<ClassStudentResponse | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [guardianConsent, setGuardianConsent] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [exitOpen, setExitOpen] = useState(false);
  const { width } = useWindowDimensions();
  const text = textStylesFor(width);

  useEffect(() => {
    if (state.status === 'loading') return;
    if (!isTutor) navigate('/', { replace: true });
  }, [state.status, isTutor, navigate]);

  useEffect(() => {
    if (!token || !classId) return;
    let cancelled = false;
    Promise.all([fetchClass(token, classId), listClassStudents(token, classId), listStories()])
      .then(([classGroup, students, stories]) => {
        if (!cancelled) setLoad({ requestKey, status: 'ready', classGroup, students, stories });
      })
      .catch((error: unknown) => {
        if (!cancelled) setLoad({ requestKey, status: 'error', message: messageForError(error, '반 정보를 불러오지 못했어요.') });
      });
    return () => {
      cancelled = true;
    };
  }, [token, classId, requestKey]);

  const ready = load.requestKey === requestKey && load.status === 'ready' ? load : null;
  const effective: LoadState = load.requestKey === requestKey ? load : { requestKey, status: 'loading' };
  const students = useMemo(() => (ready ? sortKioskStudents(ready.students) : []), [ready]);
  const dupNames = useMemo(() => duplicateNames(students), [students]);
  const openStories = useMemo(() => (ready ? ready.stories.filter((story) => !story.requiresEntitlement) : []), [ready]);
  const defaultStory = useMemo(() => (ready ? pickKioskStory(ready.stories) : null), [ready]);
  const story = openStories.find((entry) => entry.storyId === storyId) ?? defaultStory;

  const start = (student: ClassStudentResponse) => {
    if (!story || !classId) return;
    setPicked(null);
    navigate(storyPlayPath(story.storyId, { tutorStudentId: student.id, kioskClassId: classId }), {
      state: { kioskChildName: student.name },
    });
  };

  const submitNewName = async () => {
    if (!token || !classId) return;
    const name = newName.trim();
    if (!name) {
      setAddError('이름을 적어 주세요.');
      return;
    }
    const phone = guardianPhoneDigits(guardianPhone);
    if (phone.error) {
      setPhoneError(phone.error);
      return;
    }
    if (phone.digits && !guardianConsent) {
      setPhoneError('보호자 동의를 받았는지 체크해 주세요.');
      return;
    }
    setAdding(true);
    setAddError(null);
    setPhoneError(null);
    try {
      const created = await addClassStudent(
        token,
        classId,
        name,
        phone.digits ? { phone: phone.digits, consent: guardianConsent } : null,
      );
      setAddOpen(false);
      setNewName('');
      setGuardianPhone('');
      setGuardianConsent(false);
      // 명단에도 바로 보이게 넣고, 이 아이로 곧장 시작할지 묻는다.
      setLoad((prev) => (prev.status === 'ready' ? { ...prev, students: [...prev.students, created] } : prev));
      setPicked(created);
    } catch (error) {
      setAddError(messageForError(error, '이름을 올리지 못했어요.'));
    } finally {
      setAdding(false);
    }
  };

  if (effective.status !== 'ready') {
    return (
      <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={styles.screen}>
        <ClassLinkStage title="체험 모드" maxWidth={1200}>
          <ClassLinkCard>
            {effective.status === 'error' ? (
              <ErrorState message={effective.message} onRetry={() => setAttempt((value) => value + 1)} />
            ) : (
              <LoadingState label="체험 모드를 준비하는 중이에요…" />
            )}
          </ClassLinkCard>
        </ClassLinkStage>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={styles.screen}>
      {/* 선생님 메뉴는 아이 눈에 덜 띄게 맨 위 오른쪽 작은 알약으로 둔다(시안 CLS-05 틀 위). */}
      <View style={styles.topBar}>
        <Pressable
          onPress={() => setExitOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="체험 모드 끝내기"
          style={({ pressed }) => [styles.exit, pressed && styles.exitPressed]}
        >
          <Text style={[text.bodySmall, styles.exitLabel]}>선생님 메뉴</Text>
        </Pressable>
      </View>
      <ClassLinkStage
        title="내 이름을 눌러 주세요"
        subtitle={`${effective.classGroup.name} 체험`}
        maxWidth={1200}
      >
        {openStories.length > 1 || story ? (
          <ClassLinkCard style={styles.storyCard}>
            {openStories.length > 1 ? (
              <View style={styles.storyRow} accessibilityRole="radiogroup" accessibilityLabel="오늘 읽을 이야기">
                {openStories.map((entry) => {
                  const selected = entry.storyId === story?.storyId;
                  return (
                    <Pressable
                      key={entry.storyId}
                      onPress={() => setStoryId(entry.storyId)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      style={({ pressed }) => [styles.storyChip, selected && styles.storyChipSelected, pressed && styles.pressed]}
                    >
                      <Text style={[text.bodyLarge, styles.storyChipLabel, selected && styles.storyChipLabelSelected]}>{entry.title}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : story ? (
              <Text style={[text.heading4, styles.subtitle]}>오늘 읽을 이야기: {story.title}</Text>
            ) : null}
          </ClassLinkCard>
        ) : null}

        {!story ? (
          <ClassLinkCard style={styles.storyCard}>
            <Text style={[text.heading4, styles.subtitle]}>지금 열 수 있는 이야기가 없어요. 선생님께 알려 주세요.</Text>
          </ClassLinkCard>
        ) : null}

        <View style={styles.grid}>
          {students.map((student) => (
            <Pressable
              key={student.id}
              onPress={() => setPicked(student)}
              disabled={!story}
              accessibilityRole="button"
              accessibilityLabel={`${student.name} 시작하기`}
              style={({ pressed }) => [styles.nameButton, pressed && styles.nameButtonPressed, !story && styles.nameButtonDisabled]}
            >
              <Text style={[text.heading2, styles.nameLabel]} numberOfLines={1}>
                {student.name}
              </Text>
              {dupNames.has(student.name) ? (
                <Text style={[text.body, styles.nameHint]} numberOfLines={1}>
                  {student.parentDisplayName ? `${student.parentDisplayName} 보호자` : student.ageBand}
                </Text>
              ) : null}
            </Pressable>
          ))}
          <Pressable
            onPress={() => {
              setAddError(null);
              setPhoneError(null);
              setAddOpen(true);
            }}
            disabled={!story}
            accessibilityRole="button"
            style={({ pressed }) => [styles.nameButton, styles.newButton, pressed && styles.nameButtonPressed, !story && styles.nameButtonDisabled]}
          >
            <Text style={[text.heading3, styles.newLabel]}>처음 왔어요</Text>
            <Text style={[text.body, styles.nameHint]}>이름을 적고 시작해요</Text>
          </Pressable>
        </View>
      </ClassLinkStage>

      <Modal
        visible={picked !== null}
        title={picked ? `${picked.name} 친구 맞아요?` : undefined}
        accessibilityLabel="이름 확인"
        positiveAction={{ label: '맞아요, 시작할게요', onPress: () => picked && start(picked) }}
        negativeAction={{ label: '아니에요', onPress: () => setPicked(null) }}
      >
        {story ? <ModalBody>{story.title} 이야기를 시작해요.</ModalBody> : null}
      </Modal>

      <Modal
        visible={addOpen}
        title="이름을 적어 주세요"
        accessibilityLabel="처음 온 친구 이름 적기"
        positiveAction={{ label: '다음', onPress: () => void submitNewName(), loading: adding, disabled: adding }}
        negativeAction={{ label: '닫기', onPress: () => setAddOpen(false) }}
      >
        <TextField
          label="이름"
          value={newName}
          onChangeText={setNewName}
          maxLength={20}
          autoFocus
          onSubmitEditing={() => void submitNewName()}
          errorText={addError ?? undefined}
          placeholder="예: 김하늘"
        />
        <View style={styles.guardianFields}>
          <TextField
            label="보호자 휴대폰 (선택)"
            value={guardianPhone}
            onChangeText={(value) => {
              setGuardianPhone(value);
              setPhoneError(null);
            }}
            keyboardType="phone-pad"
            maxLength={13}
            placeholder="010-0000-0000"
            description="체험이 끝나면 집에서 이어 볼 수 있는 링크를 문자로 보내 드려요."
            errorText={phoneError ?? undefined}
          />
          {guardianPhone.trim() ? (
            <Checkbox
              checked={guardianConsent}
              onChange={(checked) => {
                setGuardianConsent(checked);
                setPhoneError(null);
              }}
              label="보호자께 문자 수신과 번호 수집 동의를 받았어요"
              description="번호는 이 문자에만 쓰고 30일 뒤 지워요."
            />
          ) : null}
        </View>
      </Modal>

      <Modal
        visible={exitOpen}
        title="체험 모드를 끝낼까요?"
        accessibilityLabel="체험 모드 끝내기"
        positiveAction={{
          label: '끝내기',
          onPress: () => navigate(classId ? TUTOR_PATHS.classDetail(classId) : TUTOR_PATHS.classes, { replace: true }),
        }}
        negativeAction={{ label: '계속하기', onPress: () => setExitOpen(false) }}
      >
        <ModalBody>반 화면으로 돌아가요. 아이들이 읽은 기록은 그대로 남아요.</ModalBody>
        {classId ? (
          <View style={styles.printRow}>
            <ClassLinkButton
              variant="secondary"
              grow
              label="오늘 읽은 아이 리포트 일괄 인쇄"
              onPress={() => navigate(reportPrintPath({ classId, today: true }))}
            />
          </View>
        ) : null}
      </Modal>
    </SafeAreaView>
  );
}

/** 다 읽은 뒤 화면 등 체험 모드 다른 화면에서도 같은 바탕을 쓴다(CLS-05 의 옅은 보라 바탕). */
export const kioskStyles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: L.bg.interactive.secondary.hover },
});

const styles = StyleSheet.create({
  screen: kioskStyles.screen,
  topBar: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: space[24], paddingTop: space[16] },
  exit: {
    minHeight: 44,
    paddingHorizontal: space[20],
    justifyContent: 'center',
    borderRadius: radius.rounded,
    borderWidth: borderWidth[1],
    borderColor: L.border.secondary,
    backgroundColor: L.bg.primary,
  },
  exitPressed: { backgroundColor: L.bg.secondary },
  exitLabel: { color: L.text.secondary },
  storyCard: { alignItems: 'center' },
  subtitle: { color: L.text.secondary, textAlign: 'center' },
  storyRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space[12] },
  storyChip: {
    minHeight: 56,
    paddingHorizontal: space[24],
    justifyContent: 'center',
    borderRadius: radius.rounded,
    borderWidth: borderWidth[2],
    borderColor: L.border.secondary,
    backgroundColor: L.bg.primary,
  },
  storyChipSelected: { borderColor: L.border.interactive.primary.default, backgroundColor: L.bg.interactive.secondary.default },
  storyChipLabel: { color: L.text.secondary },
  storyChipLabelSelected: { color: L.text.interactive.selected, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space[16] },
  guardianFields: { marginTop: space[16], gap: space[8] },
  // 아이가 손가락으로 누르는 칸 - 예전 크기(높이 112, 기준 폭 180)보다 작아지지 않게 둔다.
  nameButton: {
    flexGrow: 1,
    flexBasis: 200,
    minHeight: 128,
    paddingHorizontal: space[16],
    paddingVertical: space[16],
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[4],
    borderRadius: radius[32],
    borderWidth: borderWidth[2],
    borderColor: L.border.interactive.primary.default,
    backgroundColor: L.bg.primary,
  },
  nameButtonPressed: { backgroundColor: L.bg.interactive.secondary.default },
  nameButtonDisabled: { opacity: 0.5 },
  nameLabel: { fontWeight: '700', color: L.text.primary },
  nameHint: { color: L.text.tertiary },
  newButton: { borderStyle: 'dashed', backgroundColor: L.bg.interactive.secondary.default },
  newLabel: { fontWeight: '700', color: L.text.interactive.selected },
  printRow: { flexDirection: 'row', marginTop: space[8] },
  pressed: { opacity: 0.9 },
});
