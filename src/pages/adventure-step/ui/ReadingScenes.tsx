import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSearchParams } from 'react-router-dom';

import { loadTextScale, nextTextScale, saveTextScale, textScaleFactor, textScaleLabel, type ReaderTextScaleKey } from '@/shared/lib';
import { KidCircleButton, KidIcon, KidProgressBar, KidTopBar, kidAsset, kidColor, modalBackdropStyle, useKidScale } from '@/shared/ui';
import { useAuth } from '@/entities/auth';
import { loadStoryPackage, narrationUtteranceSlug, type StoryRuntimePackage } from '@/entities/story';
import {
  loadNarrationSpeed,
  narrationSpeedGlyph,
  narrationSpeedLabel,
  narrationSpeedRate,
  nextNarrationSpeed,
  saveNarrationSpeed,
  type NarrationSpeedKey,
} from '@/features/narrate-story';

import { buildReadingLines, lineDuration, READING_CHAPTERS, readingQuestion, withAnswer, type QuestionScreen, type ReadingLine, type ReadingScreen } from '../model/reading';
import { GlowBuddy, QuestionCard, ReadingProgress, RecordNotice, SpeakerSubtitle, SubtitleShade } from './reading-kit';
import { Dim, familiarName, type SceneApi } from './scene-kit';
import { A, Abs, adv, Bubble, CenterRow, MicPrompt, PauseOverlay, PrimaryCta, SecondaryButton, TopBar, usePx } from './stage';

/** 시안이 그린 동화(1주차 눈사람은 여름에 뭘 할까?). 독서 중 질문 문구도 이 동화에 맞춰져 있다. */
export const READING_STORY_ID = 'SN';

const TOTAL_CHAPTERS = 13;
/** MON-10 대화 기록 알림이 떠 있는 시간. */
const NOTICE_MS = 5000;

type Loaded = { status: 'loading' } | { status: 'ready'; pkg: StoryRuntimePackage } | { status: 'failed' };

/**
 * 이번 주 동화 꾸러미. 동화 플레이어와 같은 loadStoryPackage라 한 번 받으면 다시 받지 않는다.
 * 로그인 상태를 읽는 중에는 받지 않는다. 토큰 없이 먼저 부르면 서버가 402로 막고 그대로 실패 화면이 남았다(2027-01-03 QA).
 * 토큰이 바뀌면 다시 받는다. 실패는 캐시에 남지 않아서 다시 부르면 새로 받는다.
 */
function useStory(storyId: string): Loaded {
  const { state } = useAuth();
  const authKey = state.status === 'authenticated' ? state.token : state.status;
  const [loaded, setLoaded] = useState<{ id: string; value: Loaded }>({ id: storyId, value: { status: 'loading' } });
  useEffect(() => {
    if (authKey === 'loading') return;
    let cancelled = false;
    loadStoryPackage(storyId).then(
      (pkg) => !cancelled && setLoaded({ id: storyId, value: { status: 'ready', pkg } }),
      () => !cancelled && setLoaded({ id: storyId, value: { status: 'failed' } }),
    );
    return () => {
      cancelled = true;
    };
  }, [storyId, authKey]);
  return loaded.id === storyId ? loaded.value : { status: 'loading' };
}

function imageFor(pkg: StoryRuntimePackage, line: ReadingLine | undefined): string | null {
  return line?.assetId ? pkg.illustrationForAssetId(line.assetId).uri || null : null;
}

function audioFor(pkg: StoryRuntimePackage, line: ReadingLine): string | null {
  const stem = line.sceneId.replace(/^[^-]+-/, '');
  return pkg.audioAssets[narrationUtteranceSlug(stem, line.segmentIndex)]?.uri ?? null;
}

/** 동화 그림을 무대 가득. */
function Illustration({ uri }: { uri: string | null }) {
  const px = usePx();
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: A.neutral900 }]}>
      {uri ? <Image source={{ uri }} resizeMode="cover" accessibilityElementsHidden style={{ width: px(1920), height: px(1080) }} /> : null}
    </View>
  );
}

/** 질문 화면(MON-07 · 13) 상단 바 가운데 진행 바. 상단 바(홈 · 일시정지)는 페이지가 위에 그린다. */
function TopProgress({ chapter }: { chapter: number }) {
  return (
    <Abs x={760} y={104} w={400} h={60} pointerEvents="none">
      <ReadingProgress chapter={chapter} total={TOTAL_CHAPTERS} />
    </Abs>
  );
}

/** 이야기를 못 불러왔을 때. 예전처럼 동화 플레이어에서 읽고 돌아오면 MON-16부터 잇는다. */
function LoadFailed({ api }: { api: SceneApi }) {
  return (
    <>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: A.yellow100 }]} />
      <Abs x={460} y={300} w={1000}>
        <Bubble speaker="qdori" align="center" text={'이야기를 불러오지 못했어.\n책 읽기 화면에서 이어서 읽어 보자!'} />
      </Abs>
      <CenterRow y={700}>
        <PrimaryCta label="책 읽기" onPress={api.readBook} />
      </CenterRow>
    </>
  );
}

/**
 * 독서 중(시안 MON-06 · MON-10, 시안 없는 9~13장은 같은 모습).
 * 한 줄씩 그림 · 자막 바 · 낭독을 보이고, 낭독이 끝나면 다음 줄로 간다. 녹음이 없거나 재생이 막히면 글 길이만큼 기다린다.
 * 마지막 줄이 끝나면 저절로 다음 화면(3장 끝 → MON-07, 8장 끝 → MON-13, 13장 끝 → MON-16)으로 간다.
 * QA는 ?chapter=5처럼 그 장부터 열 수 있다.
 */
export function ReadingScene({ screen, api }: { screen: ReadingScreen; api: SceneApi }) {
  const story = useStory(api.storyId ?? READING_STORY_ID);
  if (story.status === 'ready') return <ReadingLines pkg={story.pkg} screen={screen} api={api} />;
  // 독서 화면은 페이지 상단 바를 빼 두므로, 이야기를 받기 전이나 못 받았을 때는 예전 상단 바를 여기서 그린다.
  return (
    <>
      {story.status === 'failed' ? <LoadFailed api={api} /> : <Illustration uri={null} />}
      <TopBar onHome={api.home} onPause={api.pause} />
      {api.paused ? <PauseOverlay onResume={api.resume} onHome={api.home} /> : null}
    </>
  );
}

function ReadingLines({ pkg, screen, api }: { pkg: StoryRuntimePackage; screen: ReadingScreen; api: SceneApi }) {
  const [search] = useSearchParams();
  const [from, to] = READING_CHAPTERS[screen];
  const lines = useMemo(() => buildReadingLines(pkg.presentation.scenes, from, to), [from, pkg, to]);
  // QA ?chapter=가 먼저고, 없으면 이어 하기로 연 장(읽던 장의 처음)부터 읽는다.
  const [index, setIndex] = useState(() => {
    const asked = Number(search.get('chapter')) || api.resumeChapter || 0;
    const at = Number.isInteger(asked) && asked > from ? lines.findIndex((line) => line.chapter >= asked) : 0;
    return Math.max(0, at);
  });
  const [replay, setReplay] = useState(0);
  // 지금 줄을 얼마나 읽었는지(0~1). 진행 막대가 줄 사이에서도 움직이게 한다.
  const [played, setPlayed] = useState<{ line: ReadingLine | null; value: number }>({ line: null, value: 0 });
  // 3장 끝 질문(MON-07)에 대답했을 때만 기억해 둔다고 말한다. 이어보기로 넘겼으면 띄우지 않는다.
  const [notice, setNotice] = useState(() => screen === 'mon-10' && answeredQuestion(api.answers.turns, 'mon-07', api.childName));
  const [menuOpen, setMenuOpen] = useState(false);
  // 속도 · 글씨 크기는 동화 플레이어와 같은 저장값을 쓴다. 한쪽에서 고르면 다른 쪽도 그 값으로 연다.
  const [speed, setSpeed] = useState<NarrationSpeedKey>(loadNarrationSpeed);
  const [textScaleKey, setTextScaleKey] = useState<ReaderTextScaleKey>(() => loadTextScale(false));
  const { go, paused = false } = api;
  const stopped = paused || menuOpen;
  const ended = useRef(false);
  const rate = narrationSpeedRate(speed);
  const rateRef = useRef(rate);
  const stoppedRef = useRef(stopped);
  // 지금 줄의 낭독을 멈추고 잇는 손잡이. 멈췄다 이어도 줄 처음으로 돌아가지 않는다.
  const control = useRef<{ pause: () => void; resume: () => void; rate: (value: number) => void } | null>(null);

  const advance = useCallback(() => {
    setIndex((current) => {
      if (current + 1 < lines.length) return current + 1;
      if (!ended.current) {
        ended.current = true;
        // 렌더 중 화면을 바꾸지 않게 다음 틱에 넘긴다.
        setTimeout(() => go(), 0);
      }
      return current;
    });
  }, [go, lines.length]);

  const line = lines[index];
  const { onChapter } = api;
  const chapter = line?.chapter;
  useEffect(() => {
    if (chapter) onChapter?.(chapter);
  }, [chapter, onChapter]);

  // 줄 낭독 효과보다 먼저 둔다. 새 줄을 열 때 지금 멈춰 있는지 이 값으로 본다.
  useEffect(() => {
    stoppedRef.current = stopped;
  }, [stopped]);

  useEffect(() => {
    if (!line) {
      advance();
      return;
    }
    let timer: ReturnType<typeof setTimeout> | null = null;
    let audio: HTMLAudioElement | null = null;
    let useTimer = false;
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      advance();
    };
    // 녹음이 없거나 재생이 막히면 글 길이만큼 기다린다. 느린 속도면 그만큼 더 기다린다.
    const startTimer = () => {
      if (timer == null && !finished && !stoppedRef.current) timer = setTimeout(finish, lineDuration(line.text) / (rateRef.current / FIXED_RATE));
    };
    const fallback = () => {
      useTimer = true;
      startTimer();
    };
    const uri = audioFor(pkg, line);
    if (uri && typeof Audio !== 'undefined') {
      audio = new Audio(uri);
      audio.defaultPlaybackRate = rateRef.current;
      audio.playbackRate = rateRef.current;
      audio.addEventListener('ended', finish);
      audio.addEventListener('error', fallback);
      audio.addEventListener('timeupdate', () => {
        if (audio && audio.duration > 0) setPlayed({ line, value: Math.min(1, audio.currentTime / audio.duration) });
      });
      if (!stoppedRef.current) audio.play().catch(fallback);
    } else {
      fallback();
    }
    control.current = {
      pause: () => {
        audio?.pause();
        if (timer != null) clearTimeout(timer);
        timer = null;
      },
      resume: () => {
        if (useTimer || !audio) startTimer();
        else if (audio.paused && !audio.ended) audio.play().catch(fallback);
      },
      rate: (value) => {
        if (!audio) return;
        audio.defaultPlaybackRate = value;
        audio.playbackRate = value;
      },
    };
    return () => {
      finished = true;
      control.current = null;
      if (timer != null) clearTimeout(timer);
      if (audio) {
        audio.pause();
        audio.removeAttribute('src');
      }
    };
  }, [advance, line, pkg, replay]);

  useEffect(() => {
    if (stopped) control.current?.pause();
    else control.current?.resume();
  }, [stopped]);

  useEffect(() => {
    rateRef.current = rate;
    control.current?.rate(rate);
  }, [rate]);

  // 다음 그림을 미리 받아 둔다.
  useEffect(() => {
    const next = imageFor(pkg, lines[index + 1]);
    if (next) Image.prefetch(next).catch(() => undefined);
  }, [index, lines, pkg]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(false), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  // 막대는 13장 전체를 그린다(질문 화면 막대와 같은 자리). 지금 화면이 맡은 장 안에서는 줄 단위로 움직인다.
  const span = to - from + 1;
  const lineProgress = played.line === line ? played.value : 0;
  const progress = lines.length > 0 ? (from - 1 + ((index + lineProgress) / lines.length) * span) / TOTAL_CHAPTERS : (from - 1) / TOTAL_CHAPTERS;
  // 막대를 끌어 놓으면 그 자리 줄 처음부터 읽는다. 질문을 건너뛰지 않게 이 화면이 맡은 장 안으로만 옮긴다.
  const seek = (fraction: number) => {
    if (lines.length === 0) return;
    const local = (fraction * TOTAL_CHAPTERS - (from - 1)) / span;
    const target = Math.max(0, Math.min(lines.length - 1, Math.floor(local * lines.length)));
    setMenuOpen(false);
    if (target === index) setReplay((count) => count + 1);
    else setIndex(target);
    api.resume();
  };

  return (
    <>
      <Illustration uri={imageFor(pkg, line)} />
      <SubtitleShade />
      {line ? <SpeakerSubtitle key={index} variant={line.variant} text={line.text} scale={textScaleFactor(textScaleKey)} /> : null}
      <GlowBuddy label="큐돌이, 다시 들려줘" onPress={() => setReplay((count) => count + 1)} />
      {notice ? <RecordNotice text={`${familiarName(api.childName)}의 생일 이야기를 기억해 둘게. 이어서 들어 보자!`} /> : null}
      <ReadingChrome
        progress={progress}
        label={`${TOTAL_CHAPTERS}장 중 ${line?.chapter ?? from}장`}
        onSeek={seek}
        paused={paused}
        menuOpen={menuOpen}
        onOpenMenu={() => {
          api.pause();
          setMenuOpen(true);
        }}
        onResume={() => {
          setMenuOpen(false);
          api.resume();
        }}
        onPause={api.pause}
        onHome={api.home}
        speed={speed}
        onToggleSpeed={() => {
          const next = nextNarrationSpeed(speed);
          saveNarrationSpeed(next);
          setSpeed(next);
        }}
        textScaleKey={textScaleKey}
        onCycleTextScale={() => {
          const next = nextTextScale(textScaleKey);
          saveTextScale(false, next);
          setTextScaleKey(next);
        }}
      />
    </>
  );
}

/** 낭독 속도 기본값(토끼 0.9배). 글 길이로 기다릴 때 이 속도를 기준으로 늘린다. */
const FIXED_RATE = narrationSpeedRate('rabbit');

/** 메뉴 아이콘. 동화 플레이어처럼 흰 줄 세 개를 겹쳐 그린다. */
function MenuLines() {
  const { k } = useKidScale();
  return (
    <View style={{ gap: k(7.54), transform: [{ translateX: k(-0.22) }, { translateY: k(0.67) }] }}>
      {[0, 1, 2].map((item) => (
        <Image key={item} source={{ uri: kidAsset('menu-line.svg') }} style={{ width: k(36.83), height: k(4), borderRadius: k(2) }} resizeMode="stretch" />
      ))}
    </View>
  );
}

/**
 * 독서 중 상단 바. 동화 플레이어 틀(one-story PlayerChrome)과 같은 모습과 동작이다.
 * - 왼쪽 메뉴를 누르면 낭독을 멈추고 메뉴를 편다. 메뉴 자리는 닫기로 바뀌고 둘레에 속도 · 글씨 크기가 놓인다.
 *   동화 플레이어의 챕터 목록은 뺐다. 장을 건너뛰면 중간 질문(MON-07 · 13)을 지나쳐 버린다.
 * - 메뉴가 열리면 진행 막대를 숨기고 오른쪽이 홈이 된다.
 * - 가운데 진행 막대는 끌거나 눌러서 자리를 옮긴다.
 * - 오른쪽 일시정지를 누르면 화면을 어둡게 덮고 가운데 큰 재생 버튼을 띄운다. 어디를 눌러도 이어 읽는다.
 */
function ReadingChrome({
  progress,
  label,
  onSeek,
  paused,
  menuOpen,
  onOpenMenu,
  onResume,
  onPause,
  onHome,
  speed,
  onToggleSpeed,
  textScaleKey,
  onCycleTextScale,
}: {
  progress: number;
  label: string;
  onSeek: (fraction: number) => void;
  paused: boolean;
  menuOpen: boolean;
  onOpenMenu: () => void;
  onResume: () => void;
  onPause: () => void;
  onHome: () => void;
  speed: NarrationSpeedKey;
  onToggleSpeed: () => void;
  textScaleKey: ReaderTextScaleKey;
  onCycleTextScale: () => void;
}) {
  const { k } = useKidScale();
  const showPaused = paused && !menuOpen;
  const bigPlay = k(144);
  return (
    <View style={chrome.layer} pointerEvents="box-none">
      {menuOpen || showPaused ? (
        <Pressable accessibilityRole="button" accessibilityLabel={menuOpen ? '메뉴 닫기' : '이어 듣기'} style={[chrome.fill, chrome.dim]} onPress={onResume} />
      ) : null}
      {showPaused ? (
        <View style={[chrome.fill, chrome.center]} pointerEvents="box-none">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="이어 듣기"
            onPress={onResume}
            style={({ pressed }) => [
              chrome.bigPlay,
              { width: bigPlay, height: bigPlay, borderRadius: bigPlay / 2, borderWidth: Math.max(1.5, k(3)) },
              pressed && chrome.pressed,
            ]}
          >
            <KidIcon name="play" size={k(64)} />
          </Pressable>
        </View>
      ) : null}
      <KidTopBar
        left={
          menuOpen ? (
            <KidCircleButton icon="close" label="메뉴 닫기" tone="neutral" raised expanded onPress={onResume} />
          ) : (
            <KidCircleButton label="메뉴 열기" expanded={false} onPress={onOpenMenu}>
              <MenuLines />
            </KidCircleButton>
          )
        }
        center={menuOpen ? undefined : <KidProgressBar progress={progress} label={label} onSeek={onSeek} seekHandle="dragging" />}
        right={
          menuOpen ? (
            <KidCircleButton icon="home" label="홈으로 이동" raised onPress={onHome} />
          ) : paused ? (
            <KidCircleButton icon="play" label="이어 듣기" onPress={onResume} />
          ) : (
            <KidCircleButton icon="pause" label="일시정지" onPress={onPause} />
          )
        }
      />
      {menuOpen ? (
        // 닫기 버튼(90, 90)을 중심으로 한 부채꼴. 동화 플레이어와 같은 자리(277.5·90 / 217·220)다.
        <>
          <KidCircleButton
            label={`${narrationSpeedLabel(speed)}. 눌러서 속도 바꾸기`}
            raised
            onPress={onToggleSpeed}
            style={[chrome.fan, { left: k(277.5), top: k(90) }]}
          >
            <Text style={[chrome.fanGlyph, { fontSize: k(44), lineHeight: k(52) }]}>{narrationSpeedGlyph(speed)}</Text>
          </KidCircleButton>
          <KidCircleButton
            label={`글씨 크기 ${textScaleLabel(textScaleKey)}. 눌러서 크기 바꾸기`}
            raised
            onPress={onCycleTextScale}
            style={[chrome.fan, { left: k(217), top: k(220) }]}
          >
            <Text style={[chrome.fanGlyph, chrome.sizeGlyph, { fontSize: k(30 * textScaleFactor(textScaleKey)) }]}>가</Text>
          </KidCircleButton>
        </>
      ) : null}
    </View>
  );
}

const fill = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;

const chrome = StyleSheet.create({
  layer: { ...fill, zIndex: 30 },
  fill,
  dim: modalBackdropStyle,
  center: { alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.9, transform: [{ scale: 0.97 }] },
  fan: { position: 'absolute', zIndex: 3 },
  fanGlyph: { textAlign: 'center' },
  sizeGlyph: { fontWeight: '800', color: kidColor.white },
  bigPlay: { alignItems: 'center', justifyContent: 'center', backgroundColor: kidColor.purple500, borderColor: kidColor.white },
});

/**
 * 큐돌이가 물어보기(시안 MON-07 3장 끝 · MON-13 8장 끝).
 * 방금 읽은 장의 마지막 그림 위에 어두운 막, 질문 카드, 이어보기, 마이크. 큐돌이는 강한 빛으로 멈춰 있다.
 * 마이크를 눌러 말하고 한 번 더 누르면 받아 적어 다음으로 넘어간다. 질문과 대답은 모험 기록(turns)에 남아 리포트 펼쳐 보기에 보인다.
 */
export function ReadingQuestion({ screen, api }: { screen: QuestionScreen; api: SceneApi }) {
  const text = readingQuestion(screen, calledName(api.childName));
  const asked = questionText(screen, api.childName);
  const take = (value: string) => {
    const said = value.trim();
    if (said) api.patch({ turns: withAnswer(api.answers.turns, READING_SCENE, asked, said) });
    api.go();
  };
  const story = useStory(api.storyId ?? READING_STORY_ID);
  const chapter = screen === 'mon-07' ? 3 : 8;
  const uri = useMemo(() => {
    if (story.status !== 'ready') return null;
    const lines = buildReadingLines(story.pkg.presentation.scenes, chapter, chapter);
    return imageFor(story.pkg, lines[lines.length - 1]);
  }, [chapter, story]);
  return (
    <>
      <Illustration uri={uri} />
      <Dim />
      <TopProgress chapter={chapter} />
      {/* 마이크가 안 되면 그 안내를 질문 자리에 잠깐 보인다. 다시 누르거나 넘어가면 질문으로 돌아온다. */}
      <QuestionCard text={api.notice ?? text} />
      <CenterRow y={600}>
        <SecondaryButton label="글로 쓰기" tone="white" icon={adv('icon-pencil.svg')} onPress={() => api.write(asked, take)} />
        <SecondaryButton label="이어보기" tone="orange" icon={adv('icon-play-orange.svg')} onPress={() => api.go()} />
      </CenterRow>
      <MicPrompt x={888} y={783} label="눌러서 대답해줘!" labelColor={A.white} listening={api.listening} busy={api.busy} onPress={() => api.mic(take)} />
      <GlowBuddy strong />
    </>
  );
}

const READING_SCENE = '그림책을 읽다가';
const oneLine = (text: string) => text.replace(/\s*\n\s*/g, ' ');
// 아이를 고르기 전에는 childName이 '친구'로 온다. 그때는 "친구는"보다 "너는"으로 묻는다.
const calledName = (childName: string) => (childName === '친구' ? null : familiarName(childName));
const questionText = (screen: QuestionScreen, childName: string) => oneLine(readingQuestion(screen, calledName(childName)));

/** 그 질문에 아이가 대답한 기록이 있는지. */
function answeredQuestion(turns: SceneApi['answers']['turns'], screen: QuestionScreen, childName: string) {
  // 이름을 넣기 전("너는")에 남긴 대답도 같은 질문으로 본다.
  const asked = new Set([questionText(screen, childName), oneLine(readingQuestion(screen, null))]);
  return (turns ?? []).some((turn, index, all) => turn.from === 'guide' && asked.has(turn.text) && all[index + 1]?.from === 'child');
}
