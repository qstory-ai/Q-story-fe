import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigate } from 'react-router-dom';

import { ActionButton, Modal, SwitchField, radius, semanticColors, shadow, storybookTheme } from '@/shared/ui';
import { messageForError } from '@/shared/api';
import { withParticle } from '@/shared/lib';
import { TUTOR_PATHS } from '@/entities/auth';
import { createLesson, listLessons, updateLesson, type Lesson } from '@/entities/lesson';
import { listTutorClasses, type TutorClass } from '@/entities/tutor';
import { LessonPlaySettingPicker, type PlaySetting } from '@/entities/play-session';
import { storyPlayPath } from '@/features/story-library';

type Props = {
  visible: boolean;
  token: string;
  /** 담임 반만 고르게 하려고 받는다 - listTutorClasses는 소속 기관의 다른 선생님 반도 돌려준다. */
  tutorId: string;
  storyId: string;
  storyTitle: string;
  /** 책 상세의 챕터 보기에서 고른 장면. 수업으로 시작해도 그 장부터 재생한다. */
  sceneId?: string | null;
  /** 수업 정보를 담은 재생 경로. 호출한 화면이 독서 전 활동을 거칠지 정한다. */
  onStarted: (playPath: string) => void;
  onClose: () => void;
};

type Load =
  | { status: 'loading' }
  | { status: 'ready'; classes: TutorClass[] }
  | { status: 'error' };

/**
 * 선생님의 "이야기 시작하기" - 어느 반과 읽을지 고르면 반 수업을 준비하고 다음 경로를 호출부에 넘긴다.
 *
 * <p>선생님은 반 단위로만 일한다(1:1 과외도 아이 한 명짜리 반). 학생을 고르는 대신 반을 고르고,
 * studentIds를 비워 보내 서버가 반 명단 전원을 참여 학생으로 채우게 한다. 플레이어에는 lessonId만
 * 넘겨 완주 기록이 이 수업(=반 수업 리포트)으로 묶이게 한다.
 */
export function ClassLessonStartModal({ visible, token, tutorId, storyId, storyTitle, sceneId, onStarted, onClose }: Props) {
  const navigate = useNavigate();
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [startingClassId, setStartingClassId] = useState<string | null>(null);
  const [startError, setStartError] = useState<string | null>(null);
  // 수업 진행 형태 - 고르지 않으면 전체 반(가장 흔한 형태).
  const [playSetting, setPlaySetting] = useState<PlaySetting>('WHOLE_CLASS');
  // 이 수업 화면 녹화 - 기관이 보호자 동의를 받은 경우에만 선생님이 켠다. 기본은 끔.
  const [recordLesson, setRecordLesson] = useState(false);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    listTutorClasses(token)
      .then((classes) => {
        if (!cancelled) setLoad({ status: 'ready', classes: classes.filter((classGroup) => classGroup.tutorId === tutorId) });
      })
      .catch(() => {
        if (!cancelled) setLoad({ status: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, [visible, token, tutorId]);

  async function startWith(classGroup: TutorClass) {
    setStartingClassId(classGroup.id);
    setStartError(null);
    try {
      // 플레이어에서 바로 나왔다가 다시 시작해도 수업이 하나씩 쌓이지 않게 - 오늘 같은 반·같은 이야기로 연
      // 수업을 잇는다. 그런 수업이 없고 오늘 이 반에 이야기를 아직 안 정한 예정 수업(정기 수업 회차 등)이
      // 있으면 거기에 이 이야기를 붙여 그 수업으로 연다 - 미리 만든 회차를 두고 새 수업이 또 생기지 않게.
      const todays = await findTodaysLessons(token, classGroup.id);
      const sameStory = todays.find((lesson) => lesson.storyIds.includes(storyId));
      const withoutStory = todays.find((lesson) => lesson.status === 'SCHEDULED' && lesson.storyIds.length === 0);
      const lesson = sameStory
        ?? (withoutStory ? await updateLesson(token, withoutStory.id, { storyIds: [storyId] }) : null)
        ?? await createLesson(token, {
        name: storyTitle,
        classGroupId: classGroup.id,
        storyIds: [storyId],
        studentIds: [],
        scheduledAt: new Date().toISOString(),
      });
      onStarted(storyPlayPath(storyId, { lessonId: lesson.id, setting: playSetting, recordLesson, sceneId }));
    } catch (failure: unknown) {
      setStartError(messageForError(failure, '수업을 시작하지 못했어요. 잠시 후 다시 시도해 주세요.'));
      setStartingClassId(null);
    }
  }

  return (
    <Modal
      visible={visible}
      eyebrow="반 선택"
      title="어느 반과 읽을까요?"
      accessibilityLabel="이야기 시작 전 반 선택"
      linkAction={{ label: '취소', onPress: onClose }}
    >
      <View style={styles.body}>
        <Text style={styles.subtitle}>{`${withParticle(storyTitle, '을/를')} 반 수업으로 시작해요.`}</Text>

        {load.status === 'loading' ? (
          <Text style={styles.helper}>반 목록을 불러오는 중이에요…</Text>
        ) : load.status === 'error' ? (
          <Text style={[styles.helper, styles.errorText]}>반 목록을 불러오지 못했어요.</Text>
        ) : load.classes.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>
              이야기는 반과 함께 시작해요. 1:1 과외도 아이 한 명짜리 반을 만들면 돼요.
            </Text>
            <ActionButton
              label="새 반 만들기"
              onPress={() => {
                onClose();
                navigate(TUTOR_PATHS.newClass);
              }}
            />
          </View>
        ) : (
          <View style={styles.list}>
            <LessonPlaySettingPicker value={playSetting} onChange={setPlaySetting} />
            <SwitchField
              label="기관에서 보호자 동의를 받았어요 - 이 수업 화면 녹화"
              description="켜면 이 수업 화면만 녹화해 서비스 개선에 써요(1년 보관, 입력한 글자는 가려요)."
              checked={recordLesson}
              onChange={setRecordLesson}
            />
            {load.classes.map((classGroup) => (
              <Pressable
                key={classGroup.id}
                accessibilityRole="button"
                accessibilityLabel={`${withParticle(classGroup.name, '과/와')} 시작`}
                onPress={() => startWith(classGroup)}
                disabled={startingClassId !== null}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              >
                <Text style={styles.rowName} numberOfLines={1}>{classGroup.name}</Text>
                <Text style={styles.rowMeta}>{startingClassId === classGroup.id ? '시작하는 중…' : '시작'}</Text>
              </Pressable>
            ))}
          </View>
        )}

        {startError ? <Text style={[styles.helper, styles.errorText]}>{startError}</Text> : null}
      </View>
    </Modal>
  );
}

/** 오늘(로컬 날짜) 이 반으로 잡힌 진행 중·예정 수업 - 진행 중이 먼저 온다. */
async function findTodaysLessons(token: string, classGroupId: string): Promise<Lesson[]> {
  const today = new Date().toDateString();
  const [inProgress, scheduled] = await Promise.all([
    listLessons(token, { status: 'IN_PROGRESS' }),
    listLessons(token, { status: 'SCHEDULED' }),
  ]);
  return [...inProgress, ...scheduled].filter(
    (lesson) =>
      lesson.classGroupId === classGroupId &&
      lesson.scheduledAt != null &&
      new Date(lesson.scheduledAt).toDateString() === today,
  );
}

const styles = StyleSheet.create({
  body: { gap: storybookTheme.spacing.ms },
  subtitle: {
    fontSize: storybookTheme.type.sm,
    color: storybookTheme.color.onCardBody,
    textAlign: 'center',
  },
  helper: {
    fontSize: storybookTheme.type.sm,
    color: storybookTheme.color.onCardMuted,
    textAlign: 'center',
    paddingVertical: storybookTheme.spacing.sm,
  },
  errorText: { color: storybookTheme.color.error },
  list: { gap: storybookTheme.spacing.sm },
  // 보호자 홈 행과 같은 흰 행(radius 16, 옅은 테두리·그림자, 16/14 여백).
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: storybookTheme.spacing.sm,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: radius[16],
    borderWidth: 1,
    borderColor: semanticColors.light.border.secondary,
    backgroundColor: semanticColors.light.bg.primary,
    ...shadow(1),
  },
  pressed: { opacity: 0.8 },
  rowName: {
    flex: 1,
    fontSize: storybookTheme.type.sm,
    fontWeight: storybookTheme.type.weight.bold,
    color: storybookTheme.color.onCardTitle,
  },
  rowMeta: {
    fontSize: storybookTheme.type.sm,
    fontWeight: storybookTheme.type.weight.bold,
    color: storybookTheme.color.primary,
  },
  emptyBox: {
    gap: storybookTheme.spacing.ms,
    paddingVertical: storybookTheme.spacing.ms,
    alignItems: 'stretch',
  },
  emptyText: {
    fontSize: storybookTheme.type.sm,
    lineHeight: storybookTheme.type.sm * storybookTheme.lineHeight.normal,
    color: storybookTheme.color.onCardBody,
    textAlign: 'center',
  },
});
