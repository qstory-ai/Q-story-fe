import { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { ErrorState, KidBookMockup, KidCtaButton, KidScope, LoadingState, Modal, ModalBody, kidAsset, kidColor, kidWebColor, useKidScale, webColors } from '@/shared/ui';
import { fetchStoryChapters, fetchStoryEntry, hasPreReading, loadStoryPackage, orderedChapters, type StoryCatalogEntry } from '@/entities/story';
import { messageForError } from '@/shared/api';
import { useBackOr, withParticle, primeResponseAudio } from '@/shared/lib';
import { libraryPathFor, useAuth } from '@/entities/auth';
import { loadLocalStoryProgress, progressForSelectedChild } from '@/entities/analytics';
import { useChildren } from '@/entities/child';
import { chapterPosition, readingProgressFor, useChildReadingProgress } from '@/entities/reading-progress';
import { ChildPickerModal } from '@/features/child-selector';
import { ClassLessonStartModal } from '@/features/class-lesson-start';
import { chapterNavigationFor, chapterReturnNavigation, storyPlayPath } from '@/features/story-library';

import {
  canPickChapter,
  chapterRows,
  detailChips,
  keywordChips,
  pickedSceneId,
  readingStage,
  resumeLabel,
  splitColumns,
  startPath,
  type ChapterRow,
  type DetailChip,
} from '../model/chapter-status';

type LoadState =
  | { requestKey: string; status: 'loading' }
  | { requestKey: string; status: 'ready'; story: StoryCatalogEntry }
  | { requestKey: string; status: 'error'; message: string };

type DetailTab = 'info' | 'chapters';
/** 시작 버튼이 고른 출발점. 아이·반을 고르는 창을 거쳐도 같은 곳에서 시작하도록 들고 있는다. */
type StartChoice = { sceneId: string | null; resume: boolean; restart?: boolean };
type Scenes = ReadonlyArray<{ id: string; title: string; number?: number }>;

// 회색 단계는 새 스타일 팔레트(webColors)를 그대로 쓴다. 예전에는 이 파일에 색 값을 직접 적었다.
const NEUTRAL_100 = webColors.neutral100;
const NEUTRAL_300 = webColors.neutral300;

/** 기본 정보 탭 맨 위 칩 색(시안 BOOK-01 무료 · 12장, BOOK-03 읽는 중). */
const CHIP_TONE: Record<DetailChip['tone'], { bg: string; text: string }> = {
  free: { bg: kidColor.purple50, text: kidWebColor.purple600 },
  count: { bg: kidWebColor.neutral100, text: kidWebColor.neutral600 },
  reading: { bg: kidColor.orange50, text: kidWebColor.orange600 },
};

/**
 * 책 상세(피그마 12-21 개편 BOOK-01 기본 정보 · BOOK-02 챕터 보기 · BOOK-03 읽는 중).
 * 표지를 흐리게 깐 바탕 위에 탭 달린 흰 카드 하나와 시작 버튼이 있다. 리뷰 탭은 시안에서 빠졌다.
 * 처음 읽는 책은 [이야기 시작하기] 하나, 읽는 중인 책은 [처음부터]와 [N장부터 이어 읽기] 두 개다.
 * 챕터 보기 탭은 이어 읽을 장이 미리 골라져 있어서 버튼이 늘 보인다. 다른 장을 누르면 그 장으로 바뀐다.
 * GET /v1/stories/{storyId}가 익명도 받으므로 로그인을 강제하지 않는다.
 * 시작하면 독서 전 활동(/stories/:id/before)을 거쳐 플레이어로 간다. 서버가 이 이야기에 독서 전 활동이 없다고 하면 바로 플레이어로 간다.
 */
export function StoryDetailPage() {
  const { storyId } = useParams<{ storyId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const chapterNavigation = chapterNavigationFor(location.state, storyId);
  const { state } = useAuth();
  const goBack = useBackOr(state.status === 'authenticated' ? libraryPathFor(state.user) : '/');
  const { k, border } = useKidScale();
  const { width, height } = useWindowDimensions();
  const t = (px: number) => Math.max(13, k(px));
  const { children, selectedChild } = useChildren();
  const [attempt, setAttempt] = useState(0);
  const requestKey = `${storyId ?? ''}:${attempt}`;
  const [load, setLoad] = useState<LoadState>({ requestKey, status: 'loading' });
  const tab: DetailTab = searchParams.get('tab') === 'chapters' ? 'chapters' : 'info';
  // 챕터 보기에서 고른 장. 탭을 옮기면 푼다.
  const [pickedChapterId, setPickedChapterId] = useState<string | null>(null);
  const selectTab = useCallback((next: DetailTab) => {
    setSearchParams((current) => {
      const params = new URLSearchParams(current);
      if (next === 'chapters') params.set('tab', 'chapters');
      else params.delete('tab');
      return params;
    }, { replace: true, state: location.state });
    setPickedChapterId(null);
  }, [location.state, setSearchParams]);
  const [scenes, setScenes] = useState<{ storyId: string; list: Scenes } | null>(null);
  const [childPickerOpen, setChildPickerOpen] = useState(false);
  const [classPickerOpen, setClassPickerOpen] = useState(false);
  const [rewindSceneId, setRewindSceneId] = useState<string | null>(null);
  const [pendingStart, setPendingStart] = useState<StartChoice>({ sceneId: null, resume: false });
  const continueFromChapters = useCallback((sceneId: string | null) => {
    if (!chapterNavigation) return;
    const target = chapterReturnNavigation(chapterNavigation, sceneId);
    navigate(target.to, { replace: true, state: target.state });
  }, [chapterNavigation, navigate]);

  const isAuthenticated = state.status === 'authenticated';
  const isTutor = isAuthenticated && state.user.role === 'TUTOR';
  const isParent = isAuthenticated && state.user.role === 'PARENT';
  const tutorToken = isTutor ? state.token : null;
  const tutorId = isTutor ? state.user.id : null;

  const authReady = state.status !== 'loading';
  useEffect(() => {
    // 로그인 확인이 끝난 뒤에 불러온다. 확인 중에 익명으로 먼저 불러 이용권 이야기가 막히지 않게(Q-33).
    if (!storyId || !authReady) return;
    let cancelled = false;
    fetchStoryEntry(storyId)
      .then((story) => {
        if (!cancelled) setLoad({ requestKey, status: 'ready', story });
      })
      .catch((failure: unknown) => {
        if (cancelled) return;
        setLoad({
          requestKey,
          status: 'error',
          message: messageForError(failure, '이야기를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'),
        });
      });
    return () => {
      cancelled = true;
    };
  }, [storyId, requestKey, authReady]);

  // 이 기기에 남은 진행이 이 이야기 것이면 장 목록에 어디까지 읽었는지 표시한다.
  const localPosition = useMemo(() => {
    const saved = isParent
      ? progressForSelectedChild(loadLocalStoryProgress(), children.map((child) => child.id), selectedChild?.id)
      : null;
    if (!saved || saved.storyId !== storyId) return null;
    if (saved.state.status === 'complete') return 'complete';
    return 'sceneId' in saved.state ? String(saved.state.sceneId) : null;
  }, [isParent, children, selectedChild?.id, storyId]);
  // 고른 아이의 서버 진행이 있으면 그걸 먼저 쓴다. 못 받으면 null이라 기기 기록 그대로다.
  const serverProgress = useChildReadingProgress(isParent ? state.token : null, isParent ? (selectedChild?.id ?? null) : null);
  const position = chapterNavigation?.position ?? chapterPosition(readingProgressFor(serverProgress, storyId), localPosition);
  const stage = readingStage(position);
  // 읽는 중이면 기본 정보 탭에서도 장 목록을 받는다. 이어 읽기 버튼에 몇 장인지 적어야 해서다.
  const wantsChapters = tab === 'chapters' || stage === 'reading';

  // 장 목록은 챕터 보기 탭을 열거나 읽는 중인 책일 때 가져온다. 가벼운 장 목록 API를 먼저 부른다.
  // 서버에 아직 없거나 비어 있으면 예전처럼 이야기 본문에서 꺼낸다(플레이어와 같은 캐시를 쓴다).
  useEffect(() => {
    if (!wantsChapters || !storyId || !authReady) return;
    let cancelled = false;
    fetchStoryChapters(storyId)
      .then((chapters): Scenes => {
        const list = orderedChapters(chapters).map((chapter) => ({ id: chapter.sceneId, title: chapter.title, number: chapter.number }));
        if (list.length === 0) throw new Error('장 목록이 비어 있다');
        return list;
      })
      .catch(
        (): Promise<Scenes> =>
          loadStoryPackage(storyId).then((pack) => pack.presentation.scenes.map((scene) => ({ id: scene.id, title: scene.title }))),
      )
      .then((list) => {
        if (!cancelled) setScenes({ storyId, list });
      })
      .catch(() => {
        if (!cancelled) setScenes({ storyId, list: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [wantsChapters, storyId, authReady]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  /**
   * 부모: 아이가 한 명이 아니면 누구와 읽을지 먼저 고른다.
   * 선생님: 반을 고르고 수업 정보를 유지한 채 독서 전 활동부터 시작한다.
   */
  const preReading = hasPreReading(load.requestKey === requestKey && load.status === 'ready' ? load.story : null);
  const startPlay = useCallback(
    (targetStoryId: string, sceneId: string | null, resume = false, restart = false) => {
      // 시작을 누르는 순간 소리를 준비한다(iOS 자동재생 제한).
      primeResponseAudio();
      setPendingStart({ sceneId, resume, restart });
      if (chapterNavigation) {
        if (sceneId && (chapterNavigation.discardedQuestionsByScene?.[sceneId] ?? 0) > 0) setRewindSceneId(sceneId);
        else continueFromChapters(sceneId);
        return;
      }
      if (isParent && children.length !== 1) {
        setChildPickerOpen(true);
        return;
      }
      if (isTutor) {
        setClassPickerOpen(true);
        return;
      }
      // 첫 장은 독서 전 활동을 거치고, 2장 이후를 골랐으면 바로 그 장으로 간다(startPath).
      navigate(startPath(storyPlayPath(targetStoryId, { childId: isParent ? children[0]?.id : null, sceneId, resume, restart }), preReading));
    },
    [isParent, isTutor, children, navigate, preReading, chapterNavigation, continueFromChapters],
  );


  const effectiveLoad: LoadState = load.requestKey === requestKey ? load : { requestKey, status: 'loading' };
  const story = effectiveLoad.status === 'ready' ? effectiveLoad.story : null;
  const sceneList = scenes && scenes.storyId === storyId ? scenes.list : null;
  const rows = useMemo(() => (sceneList ? chapterRows(sceneList, position) : null), [sceneList, position]);
  // 아무것도 안 골랐으면 이어 읽을 장이 골라진 것으로 본다(시안 BOOK-02는 1장이 미리 골라져 있다).
  const pickedRow =
    tab === 'chapters' && rows
      ? (rows.find((row) => row.id === pickedChapterId && canPickChapter(row)) ?? rows.find((row) => row.status === 'current') ?? null)
      : null;
  const startSceneId = pickedRow && rows ? (chapterNavigation ? pickedRow.id : pickedSceneId(rows, pickedRow.id)) : null;
  const keywords = story ? keywordChips(story) : [];
  const chips = story ? detailChips(story, stage, sceneList ? sceneList.length : null) : [];
  // 읽는 중인 책은 기본 정보 탭에서 [처음부터]와 [N장부터 이어 읽기]를 같이 보여 준다(시안 BOOK-03).
  // 플레이어에서 챕터를 고르러 온 경우는 예전처럼 버튼 하나로 돌아간다.
  const resumeSceneId = stage === 'reading' && !chapterNavigation ? position : null;

  const cardWidth = Math.min(k(1194), width - 32);
  const stacked = cardWidth < 560;
  // 탭을 바꿔도 카드와 버튼 자리가 움직이지 않게 높이를 고정한다(시안 660). 화면이 낮으면 줄이고 안에서 스크롤한다.
  const cardHeight = stacked
    ? Math.max(160, height - k(184) - Math.max(44, k(78)) - 80)
    : Math.max(180, Math.min(k(660), height - k(262) - k(110)));

  return (
    <KidScope style={styles.root}>
      {story?.coverImageUrl ? (
        <Image
          source={{ uri: story.coverImageUrl }}
          resizeMode="cover"
          style={styles.backdrop}
          accessibilityElementsHidden
          aria-hidden
        />
      ) : null}
      <View style={styles.veil} pointerEvents="none" />

      <View style={[styles.head, { height: k(184) }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="뒤로 가기"
          hitSlop={12}
          onPress={() => { primeResponseAudio(); goBack(); }}
          style={({ pressed }) => [{ position: 'absolute', left: k(92.4), top: k(93.24) }, pressed && styles.pressed]}
        >
          <Image source={{ uri: kidAsset('library/back.svg') }} style={{ width: k(57.77), height: k(49.95) }} resizeMode="contain" />
        </Pressable>
        {story ? (
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            style={[styles.title, { top: k(90), left: k(170), right: k(170), fontSize: t(36), lineHeight: t(44) }]}
          >
            {story.title}
          </Text>
        ) : null}
      </View>

      {effectiveLoad.status === 'loading' && <LoadingState label="이야기를 불러오는 중이에요…" />}
      {effectiveLoad.status === 'error' && <ErrorState message={effectiveLoad.message} onRetry={retry} />}

      {story ? (
        <View style={styles.body}>
          <View style={{ width: cardWidth }}>
            <View accessibilityRole="tablist" style={[styles.tabRow, { gap: k(24), paddingRight: k(62), marginBottom: -border(2) }]}>
              <CardTab label="기본 정보" selected={tab === 'info'} onPress={() => selectTab('info')} />
              <CardTab label="챕터 보기" selected={tab === 'chapters'} onPress={() => selectTab('chapters')} />
            </View>
            <View style={[styles.card, { borderRadius: k(48), borderWidth: border(2), height: cardHeight }]}>
              <ScrollView contentContainerStyle={{ paddingHorizontal: k(61), paddingTop: k(53), paddingBottom: k(64) }}>
                {tab === 'info' ? (
                  <View style={[styles.info, { gap: stacked ? k(40) : k(150), paddingLeft: stacked ? 0 : k(16) }, stacked && styles.infoStacked]}>
                    <KidBookMockup uri={story.coverImageUrl} label={`${story.title} 표지 그림`} width={k(381)} />
                    <View style={[styles.infoText, { gap: k(32) }]}>
                      {/* 예전의 「수업에서 만난 동화 · 집에서도 무료로 읽어요」 줄은 무료 칩으로 바뀌었다. */}
                      {chips.length > 0 ? (
                        <View style={[styles.chips, { gap: k(8) }]}>
                          {chips.map((chip) => (
                            <View
                              key={chip.label}
                              style={[styles.statusChip, { paddingHorizontal: k(18), paddingVertical: k(6), backgroundColor: CHIP_TONE[chip.tone].bg }]}
                            >
                              <Text style={{ fontSize: t(20), lineHeight: t(30), fontWeight: '700', color: CHIP_TONE[chip.tone].text }}>{chip.label}</Text>
                            </View>
                          ))}
                        </View>
                      ) : null}
                      {story.description ? (
                        <View style={{ gap: k(6) }}>
                          <Text style={[styles.sectionTitle, { fontSize: t(35), lineHeight: t(35) * 1.7 }]}>어떤 이야기일까?</Text>
                          <Text style={[styles.sectionBody, { fontSize: t(30), lineHeight: t(30) * 1.5 }]}>{story.description}</Text>
                        </View>
                      ) : null}
                      {keywords.length > 0 ? (
                        <View style={{ gap: k(6) }}>
                          <Text style={[styles.sectionTitle, { fontSize: t(35), lineHeight: t(35) * 1.7 }]}>키워드</Text>
                          <View style={[styles.chips, { gap: k(20) }]}>
                            {keywords.map((keyword) => (
                              <View key={keyword} style={[styles.chip, { minHeight: k(50), paddingHorizontal: k(24) }]}>
                                <Text style={[styles.chipText, { fontSize: t(25), lineHeight: t(25) * 1.2 }]}>#{keyword}</Text>
                              </View>
                            ))}
                          </View>
                        </View>
                      ) : null}
                    </View>
                  </View>
                ) : rows === null ? (
                  <LoadingState label="이야기를 불러오는 중이에요…" />
                ) : (
                  <ChapterList
                    rows={rows}
                    stacked={stacked}
                    pickedId={pickedRow?.id ?? null}
                    onPick={setPickedChapterId}
                  />
                )}
              </ScrollView>
            </View>
            {/* 챕터 보기에서는 장 목록을 받은 뒤에 버튼이 뜬다. 카드 높이가 고정이라 버튼이 생겨도 위쪽은 움직이지 않는다. */}
            {tab === 'info' && resumeSceneId ? (
              <View style={[styles.cta, styles.ctaRow, { marginTop: -k(20), gap: k(16) }]}>
                <RestartButton onPress={() => startPlay(story.storyId, null, false, true)} />
                <KidCtaButton label={resumeLabel(rows)} onPress={() => startPlay(story.storyId, resumeSceneId, true)} />
              </View>
            ) : tab === 'info' || pickedRow ? (
              <View style={[styles.cta, { marginTop: -k(20) }]}>
                <KidCtaButton label="이야기 시작하기" onPress={() => startPlay(story.storyId, startSceneId)} />
              </View>
            ) : null}
          </View>
        </View>
      ) : null}

      <Modal
        visible={rewindSceneId !== null}
        eyebrow="자리 옮기기"
        title="여기부터 다시 들을까요?"
        accessibilityLabel="챕터 이동 확인"
        positiveAction={{ label: '여기부터 듣기', onPress: () => { primeResponseAudio(); continueFromChapters(rewindSceneId); } }}
        negativeAction={{ label: '취소', onPress: () => setRewindSceneId(null) }}
      >
        <ModalBody>
          {`옮긴 자리 뒤에서 한 질문 ${rewindSceneId ? (chapterNavigation?.discardedQuestionsByScene?.[rewindSceneId] ?? 0) : 0}개의 기록은 사라지고, 다시 들으면서 새로 쌓여요.`}
        </ModalBody>
      </Modal>

      {story && isParent ? (
        <ChildPickerModal
          visible={childPickerOpen}
          subtitle={`${withParticle(story.title, '을/를')} 어떤 아이와 함께 볼까요?`}
          onClose={() => setChildPickerOpen(false)}
          onSelected={(child) => {
            setChildPickerOpen(false);
            navigate(startPath(storyPlayPath(story.storyId, { childId: child.id, sceneId: pendingStart.sceneId, resume: pendingStart.resume, restart: pendingStart.restart }), preReading));
          }}
        />
      ) : null}

      {story && tutorToken && tutorId ? (
        <ClassLessonStartModal
          visible={classPickerOpen}
          token={tutorToken}
          tutorId={tutorId}
          storyId={story.storyId}
          storyTitle={story.title}
          sceneId={pendingStart.sceneId}
          onStarted={(playPath) => {
            setClassPickerOpen(false);
            navigate(startPath(playPath, preReading));
          }}
          onClose={() => setClassPickerOpen(false)}
        />
      ) : null}
    </KidScope>
  );
}

/**
 * 카드 위 탭(263 너비). 고른 탭은 흰 바탕에 보라 테두리로 카드와 이어지고 아래에 보라 막대(213×10)가 붙는다.
 * 고른 탭 글은 24 굵게 보라, 안 고른 탭은 22 보통 회색이다(시안 BOOK-01).
 */
function CardTab({ label, selected, onPress }: { label: string; selected: boolean; onPress?: () => void }) {
  const { k, border } = useKidScale();
  const t = (px: number) => Math.max(13, k(px));
  const text = (
    <Text
      style={{
        fontSize: t(selected ? 24 : 22),
        lineHeight: t(selected ? 24 : 22) * 1.5,
        fontWeight: selected ? '700' : '400',
        color: selected ? kidColor.purple500 : kidWebColor.neutral600,
      }}
    >
      {label}
    </Text>
  );
  const box = [
    styles.cardTab,
    {
      width: k(263),
      minWidth: 72,
      height: Math.max(44, selected ? k(78) : k(63)),
      borderTopLeftRadius: k(36),
      borderTopRightRadius: k(36),
    },
    selected
      ? { backgroundColor: kidColor.white, borderColor: kidColor.purple500, borderWidth: border(2), borderBottomWidth: 0, zIndex: 2 }
      : { backgroundColor: NEUTRAL_100, opacity: 0.9 },
  ];
  const bar = selected ? (
    <View style={{ position: 'absolute', bottom: k(1), width: k(213), height: k(10), borderRadius: k(24), backgroundColor: kidColor.purple500 }} />
  ) : null;
  if (!onPress) {
    return (
      <View style={box} accessibilityElementsHidden aria-hidden>
        {text}
      </View>
    );
  }
  return (
    <Pressable accessibilityRole="tab" accessibilityLabel={label} aria-selected={selected} onPress={onPress} style={box}>
      {text}
      {bar}
    </Pressable>
  );
}

/** 읽는 중인 책의 [처음부터](시안 BOOK-03). 흰 바탕에 연보라 테두리, 높이 88 · 글자 26. */
function RestartButton({ onPress }: { onPress: () => void }) {
  const { k, border } = useKidScale();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="처음부터"
      onPress={onPress}
      style={({ pressed }) => [
        styles.restart,
        { minHeight: Math.max(44, k(88)), paddingHorizontal: k(40), borderWidth: border(2) },
        pressed && styles.pressed,
      ]}
    >
      <Text style={{ fontSize: Math.max(16, k(26)), lineHeight: Math.max(22, k(36)), fontWeight: '800', color: kidWebColor.purple600 }}>처음부터</Text>
    </Pressable>
  );
}

function ChapterList({
  rows,
  stacked,
  pickedId,
  onPick,
}: {
  rows: ChapterRow[];
  stacked: boolean;
  pickedId: string | null;
  onPick: (id: string) => void;
}) {
  const { k } = useKidScale();
  const t = (px: number) => Math.max(13, k(px));
  if (rows.length === 0) {
    return (
      <Text style={{ fontSize: t(25), lineHeight: t(25) * 1.5, fontWeight: '700', color: kidColor.neutral700, textAlign: 'center' }}>
        장 목록을 불러오지 못했어요.
      </Text>
    );
  }
  const columns = stacked ? [rows] : splitColumns(rows);
  return (
    <View style={[styles.chapterColumns, { gap: k(40) }]}>
      {columns.map((column, index) => (
        <View key={index} style={[styles.chapterColumn, { gap: k(10) }]}>
          {column.map((row) => (
            <ChapterItem key={row.id} row={row} picked={row.id === pickedId} onPick={onPick} />
          ))}
        </View>
      ))}
    </View>
  );
}

const STATUS_LABEL = { done: '다 읽음', current: '이어 읽을 곳', locked: '아직 안 읽음' } as const;

/**
 * 장 한 줄(515×82, 테두리 2, radius 12). 체크는 다 읽은 장, 재생은 이어 읽을 장, 자물쇠는 아직 못 가는 장이다.
 * 다 읽은 장과 이어 읽을 장은 눌러서 고를 수 있고, 고른 줄은 연보라 바탕 · 보라 테두리 · 재생 아이콘이 된다.
 * 예전에는 이어 읽을 장도 고르기 전엔 자물쇠였다. 체험에서 바로 열리는 1장까지 잠긴 것처럼 보였다(QA 12-18).
 */
function ChapterItem({ row, picked, onPick }: { row: ChapterRow; picked: boolean; onPick: (id: string) => void }) {
  const { k, border } = useKidScale();
  const t = (px: number) => Math.max(13, k(px));
  const pickable = canPickChapter(row);
  const icon = k(38.3);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`제 ${row.number}장 ${row.title}, ${STATUS_LABEL[row.status]}`}
      aria-pressed={picked}
      aria-disabled={!pickable}
      disabled={!pickable}
      onPress={() => onPick(row.id)}
      style={({ pressed }) => [
        styles.chapterRow,
        {
          minHeight: Math.max(44, k(82)),
          borderRadius: k(12),
          borderWidth: border(2),
          paddingLeft: k(20),
          paddingRight: k(21),
          borderColor: picked ? kidColor.purple500 : NEUTRAL_300,
          backgroundColor: picked ? kidColor.purple100 : kidColor.white,
        },
        pressed && styles.pressed,
      ]}
    >
      <Text style={{ width: k(159), minWidth: 56, fontSize: t(22), lineHeight: t(32), fontWeight: '400', color: kidWebColor.neutral600 }}>
        제 {row.number}장
      </Text>
      <Text numberOfLines={1} style={{ flex: 1, fontSize: t(22), lineHeight: t(32), fontWeight: '700', color: kidColor.neutral800 }}>
        {row.title}
      </Text>
      <View style={{ width: icon, height: icon }}>
        {picked || row.status === 'current' ? (
          <Image source={{ uri: kidAsset('library/chapter-play.svg') }} style={styles.fill} />
        ) : row.status === 'done' ? (
          <Image source={{ uri: kidAsset('library/chapter-done.svg') }} style={styles.fill} />
        ) : (
          <>
            <Image source={{ uri: kidAsset('library/chapter-lock-ring.svg') }} style={styles.fill} />
            <Image
              source={{ uri: kidAsset('library/lock.png') }}
              style={{ position: 'absolute', left: k(6.02), top: k(5.87), width: k(26.266), height: k(26.266) }}
            />
          </>
        )}
      </View>
    </Pressable>
  );
}

const fill = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden', backgroundColor: '#f1f9ff' },
  // 흐림 가장자리가 비치지 않게 화면보다 조금 크게 깐다.
  backdrop: { position: 'absolute', top: -40, left: -40, right: -40, bottom: -40 },
  veil: { ...fill, backgroundColor: kidColor.white, opacity: 0.5 },
  fill: { width: '100%', height: '100%' },
  pressed: { opacity: 0.7 },
  head: { alignSelf: 'stretch' },
  title: { position: 'absolute', textAlign: 'center', fontWeight: '800', color: kidColor.neutral900 },
  body: { flex: 1, alignItems: 'center' },
  tabRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'flex-end' },
  cardTab: { alignItems: 'center', justifyContent: 'center' },
  card: { overflow: 'hidden', backgroundColor: kidColor.white, borderColor: kidColor.purple500, zIndex: 1 },
  info: { flexDirection: 'row', alignItems: 'flex-start' },
  infoStacked: { flexDirection: 'column', alignItems: 'center' },
  infoText: { flex: 1, minWidth: 0, alignSelf: 'stretch' },
  statusChip: { borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  sectionTitle: { fontWeight: '700', color: kidColor.neutral900 },
  sectionBody: { fontWeight: '400', color: kidColor.neutral700 },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: { alignItems: 'center', justifyContent: 'center', borderRadius: 999, backgroundColor: kidColor.purple50 },
  chipText: { fontWeight: '700', color: kidColor.purple500, textAlign: 'center' },
  chapterColumns: { flexDirection: 'row', alignItems: 'flex-start' },
  chapterColumn: { flex: 1 },
  chapterRow: { flexDirection: 'row', alignItems: 'center' },
  cta: { alignItems: 'center', zIndex: 3 },
  ctaRow: { flexDirection: 'row', justifyContent: 'center' },
  restart: { alignItems: 'center', justifyContent: 'center', borderRadius: 999, backgroundColor: kidColor.white, borderColor: kidColor.purple200 },
});
