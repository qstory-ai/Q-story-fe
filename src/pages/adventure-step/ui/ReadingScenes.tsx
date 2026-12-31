import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { useSearchParams } from 'react-router-dom';

import { loadStoryPackage, narrationUtteranceSlug, type StoryRuntimePackage } from '@/entities/story';

import { buildReadingLines, lineDuration, READING_CHAPTERS, READING_QUESTIONS, withAnswer, type QuestionScreen, type ReadingLine, type ReadingScreen } from '../model/reading';
import { GlowBuddy, QuestionCard, ReadingProgress, RecordNotice, SpeakerSubtitle, SubtitleShade } from './reading-kit';
import { Dim, familiarName, type SceneApi } from './scene-kit';
import { A, Abs, adv, Bubble, CenterRow, MicPrompt, PrimaryCta, SecondaryButton, usePx } from './stage';

/** 시안이 그린 동화(1주차 눈사람은 여름에 뭘 할까?). 독서 중 질문 문구도 이 동화에 맞춰져 있다. */
export const READING_STORY_ID = 'SN';

const TOTAL_CHAPTERS = 13;
/** MON-10 대화 기록 알림이 떠 있는 시간. */
const NOTICE_MS = 5000;

type Loaded = { status: 'loading' } | { status: 'ready'; pkg: StoryRuntimePackage } | { status: 'failed' };

/** 이번 주 동화 꾸러미. 동화 플레이어와 같은 loadStoryPackage라 한 번 받으면 다시 받지 않는다. */
function useStory(storyId: string): Loaded {
  const [loaded, setLoaded] = useState<{ id: string; value: Loaded }>({ id: storyId, value: { status: 'loading' } });
  useEffect(() => {
    let cancelled = false;
    loadStoryPackage(storyId).then(
      (pkg) => !cancelled && setLoaded({ id: storyId, value: { status: 'ready', pkg } }),
      () => !cancelled && setLoaded({ id: storyId, value: { status: 'failed' } }),
    );
    return () => {
      cancelled = true;
    };
  }, [storyId]);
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

/** 상단 바 가운데 진행 바. 상단 바(홈 · 일시정지)는 페이지가 위에 그린다. */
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
  if (story.status === 'failed') return <LoadFailed api={api} />;
  if (story.status === 'loading') return <Illustration uri={null} />;
  return <ReadingLines pkg={story.pkg} screen={screen} api={api} />;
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
  // 3장 끝 질문(MON-07)에 대답했을 때만 기억해 둔다고 말한다. 이어보기로 넘겼으면 띄우지 않는다.
  const [notice, setNotice] = useState(() => screen === 'mon-10' && answeredQuestion(api.answers.turns, 'mon-07'));
  const { go, paused } = api;
  const ended = useRef(false);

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

  useEffect(() => {
    if (!line) {
      advance();
      return;
    }
    if (paused) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let audio: HTMLAudioElement | null = null;
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      advance();
    };
    const fallback = () => {
      if (timer == null && !finished) timer = setTimeout(finish, lineDuration(line.text));
    };
    const uri = audioFor(pkg, line);
    if (uri && typeof Audio !== 'undefined') {
      audio = new Audio(uri);
      audio.addEventListener('ended', finish);
      audio.addEventListener('error', fallback);
      audio.play().catch(fallback);
    } else {
      fallback();
    }
    return () => {
      finished = true;
      if (timer != null) clearTimeout(timer);
      if (audio) {
        audio.pause();
        audio.removeAttribute('src');
      }
    };
  }, [advance, line, paused, pkg, replay]);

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

  return (
    <>
      <Illustration uri={imageFor(pkg, line)} />
      <SubtitleShade />
      {line ? <SpeakerSubtitle key={index} variant={line.variant} text={line.text} /> : null}
      <GlowBuddy label="큐돌이, 다시 들려줘" onPress={() => setReplay((count) => count + 1)} />
      <TopProgress chapter={line?.chapter ?? from} />
      {notice ? <RecordNotice text={`${familiarName(api.childName)}의 생일 이야기를 기억해 둘게. 이어서 들어 보자!`} /> : null}
    </>
  );
}

/**
 * 큐돌이가 물어보기(시안 MON-07 3장 끝 · MON-13 8장 끝).
 * 방금 읽은 장의 마지막 그림 위에 어두운 막, 질문 카드, 이어보기, 마이크. 큐돌이는 강한 빛으로 멈춰 있다.
 * 마이크를 눌러 말하고 한 번 더 누르면 받아 적어 다음으로 넘어간다. 질문과 대답은 모험 기록(turns)에 남아 리포트 펼쳐 보기에 보인다.
 */
export function ReadingQuestion({ screen, text, api }: { screen: QuestionScreen; text: string; api: SceneApi }) {
  const take = (value: string) => {
    const said = value.trim();
    if (said) api.patch({ turns: withAnswer(api.answers.turns, READING_SCENE, questionText(screen), said) });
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
      <QuestionCard text={text} />
      <CenterRow y={600}>
        <SecondaryButton label="이어보기" tone="orange" icon={adv('icon-play-orange.svg')} onPress={() => api.go()} />
      </CenterRow>
      <MicPrompt x={888} y={783} label="눌러서 대답해줘!" labelColor={A.white} listening={api.listening} busy={api.busy} onPress={() => api.mic(take)} />
      <GlowBuddy strong />
    </>
  );
}

const READING_SCENE = '그림책을 읽다가';
const questionText = (screen: QuestionScreen) => READING_QUESTIONS[screen].replace(/\s*\n\s*/g, ' ');

/** 그 질문에 아이가 대답한 기록이 있는지. */
function answeredQuestion(turns: SceneApi['answers']['turns'], screen: QuestionScreen) {
  const asked = questionText(screen);
  return (turns ?? []).some((turn, index, all) => turn.from === 'guide' && turn.text === asked && all[index + 1]?.from === 'child');
}
