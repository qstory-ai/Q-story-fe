import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { childGivenName } from '@/shared/lib';
import { KidScope, KidViewport } from '@/shared/ui';
import { useAuth, useRoleGuard } from '@/entities/auth';
import { useChildren } from '@/entities/child';
import {
  adventureBookPath,
  adventureWeek,
  chatAdventure,
  completeAdventureStep,
  fetchAdventureChild,
  fetchMyWinterOrder,
  waitAdventureImage,
  workAdventure,
  type AdventureChatReply,
  type AdventureDoneStep,
  type AdventureStep,
  type AdventureChatTurn,
} from '@/entities/winter-order';

import {
  adventurePayload,
  AUTO_ADVANCE_MS,
  FIRST_SCREEN,
  isScreenOf,
  nextScreen,
  parseAdventureStep,
  parseAdventureWeek,
  DESIGN_PROMPTS,
  readingMarkKey,
  recallLine,
  talkMemory,
  talkRecord,
  type AdventureAction,
  type AdventureAnswers,
  type AdventureScreen,
  type CreateScreen,
  type ReadScreen,
  type TalkScreen,
} from '../model/flow';
import { CreateScene } from './CreateScenes';
import { DoneScene, PreparingScene } from './DoneScene';
import { ReadScene } from './ReadScenes';
import { useAdventureVoice } from '../model/use-adventure-voice';
import type { AnswerField, SaveState, SceneApi, WorkState } from './scene-kit';
import { TalkScene } from './TalkScenes';
import { A, PauseOverlay, Stage, TopBar, WriteSheet } from './stage';

const HOME = '/parent';

type Writing = { prompt: string; initial?: string; onText: (text: string) => void };

/** 목소리 기본값. 서버 답이 오면 그 speakerId로 바뀐다. */
const DEFAULT_VOICE = { friend: 'SN-SPK-DONGGLE', guide: 'SN-SPK-GUIDE' };
/** FRI-09 만드는 중 화면은 그림이 빨리 와도 이만큼은 머문다. */
const MAKING_MIN_MS = 3200;
const MAKING_MAX_MS = 90_000;
const KID_RETRY = '동글이가 잠깐 못 들었어. 다시 말하거나 글로 적어 줘.';

function readMark(key: string): boolean {
  try {
    return window.sessionStorage.getItem(key) != null;
  } catch {
    return false;
  }
}

function setMark(key: string, on: boolean) {
  try {
    if (on) window.sessionStorage.setItem(key, String(Date.now()));
    else window.sessionStorage.removeItem(key);
  } catch {
    // 저장소를 못 써도 모험은 이어 간다. 돌아오면 처음부터 시작할 뿐이다.
  }
}

/**
 * 요일 모험 화면(/adventure/:week/:step). 월요일 그림책 세계 · 수요일 비밀 우체국 · 금요일 상상력 연구소.
 * 화면 순서와 갈래는 model/flow.ts가 정하고, 여기서는 아이 대답과 서버 기록만 맡는다.
 * - 끝(done)에 오면 그 모험을 마쳤다고 서버에 한 번 남긴다. 실패해도 완료 화면은 보인다.
 * - 월요일 책은 모험 무대 안에서 읽는다(MON-06 ~ 14). 이야기를 못 불러오면 동화 플레이어로 갔다가 돌아오면 표시를 보고 MON-16부터 잇는다.
 * - ?screen=wed-07처럼 주면 그 화면부터 연다(QA용). ?child=로 아이를 고른다.
 * - 수 · 금 대화는 서버(winter-adventure chat)가 동글이 · 큐돌이 답을 만들고, 답은 그 목소리로 읽는다.
 * - 금요일 FRI-08에서 큐돌이 정리 글을, FRI-09에서 작품 그림을 만든다. 그림이 오거나 90초가 지나면 넘어간다.
 */
export function AdventureStepPage() {
  const navigate = useNavigate();
  const params = useParams();
  const [search] = useSearchParams();
  const { state } = useAuth();
  useRoleGuard(navigate, ['PARENT']);
  const { selectedChild } = useChildren();

  const step = parseAdventureStep(params.step);
  const week = parseAdventureWeek(params.week);
  const token = state.status === 'authenticated' ? state.token : null;
  const childId = search.get('child') ?? selectedChild?.id ?? null;
  const markKey = week ? readingMarkKey(week, childId) : '';

  // 지나온 화면을 쌓아 두고 '다시 듣기'(back)에서 하나 꺼낸다.
  const [nav, setNav] = useState<{ screen: AdventureScreen; history: AdventureScreen[] }>(() => {
    const first = (): AdventureScreen => {
      if (!step) return 'done';
      const asked = search.get('screen');
      if (isScreenOf(step, asked)) return asked;
      if (step === 'READ' && week && readMark(readingMarkKey(week, search.get('child') ?? selectedChild?.id ?? null))) return 'mon-16';
      return FIRST_SCREEN[step];
    };
    return { screen: first(), history: [] };
  });
  const screen = nav.screen;
  const [answers, setAnswers] = useState<AdventureAnswers>({});
  // 비동기 호출이 끝난 뒤 최신 기록을 읽으려고 둔다. 그리기가 끝난 직후에 맞춘다.
  const answersRef = useRef(answers);
  useLayoutEffect(() => {
    answersRef.current = answers;
  }, [answers]);
  const [writing, setWriting] = useState<Writing | null>(null);
  const [heard, setHeard] = useState<string | null>(null);
  const [reply, setReply] = useState<AdventureChatReply | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [thinking, setThinking] = useState(false);
  const [designPrompts, setDesignPrompts] = useState<string[]>([...DESIGN_PROMPTS]);
  const [work, setWork] = useState<WorkState>({ summary: 'idle', image: 'idle' });
  const voiceIds = useRef({ ...DEFAULT_VOICE });
  const onTextRef = useRef<((text: string) => void) | null>(null);
  // 화면이 바뀌면 늘어난다. 늦게 온 답이 다음 화면에 끼지 않게 한다.
  const screenSeq = useRef(0);
  const [paused, setPaused] = useState(false);
  const [done, setDone] = useState<AdventureDoneStep[]>([]);
  const [childName, setChildName] = useState<string | null>(null);
  const [storyId, setStoryId] = useState<string | null>(null);
  // 2주차부터 그 주 그림책이 아직 없으면 1주차 대본을 틀지 않고 준비 중 화면을 보인다.
  const [storyMissing, setStoryMissing] = useState(false);
  const sent = useRef(false);
  const [save, setSave] = useState<SaveState>('idle');
  const [saveTry, setSaveTry] = useState(0);
  const [workTry, setWorkTry] = useState(0);

  useEffect(() => {
    if (!step || !week) navigate(HOME, { replace: true });
  }, [navigate, step, week]);

  // 돌아왔으면 책 읽기 표시는 지운다.
  useEffect(() => {
    if (step === 'READ' && markKey && screen === 'mon-16') setMark(markKey, false);
  }, [markKey, screen, step]);

  useEffect(() => {
    if (!token || !week) return;
    let cancelled = false;
    const child = childId ? fetchAdventureChild(token, childId).catch(() => null) : Promise.resolve(null);
    Promise.all([fetchMyWinterOrder(token).catch(() => null), child]).then(([mine, progress]) => {
      if (cancelled) return;
      const doneList = progress?.done ?? [];
      setDone(doneList);
      if (progress?.name) setChildName(progress.name);
      if (mine?.schedule) {
        const id = adventureWeek(mine.schedule, doneList, week)?.storyId ?? null;
        setStoryId(id);
        setStoryMissing(week > 1 && !id);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [childId, token, week]);

  const talkPayload = useMemo(() => done.find((item) => item.week === week && item.step === 'TALK')?.payload, [done, week]);
  const memory = useMemo(() => talkMemory(talkPayload), [talkPayload]);
  const talk = useMemo(() => talkRecord(talkPayload), [talkPayload]);
  // 수요일에 사진첩을 직접 누르거나 같이 본 기록만 있어도 FRI-02에서 그 이야기로 시작한다.
  const hasTalkMemory = !!memory || !!recallLine(talk);
  const createPayload = useMemo(() => done.find((item) => item.week === week && item.step === 'CREATE')?.payload, [done, week]);
  const hadDelivery = !!createPayload && (createPayload.delivered === true || typeof createPayload.imageUrl === 'string');

  const voice = useAdventureVoice({
    storyId,
    sceneId: `winter-w${week ?? 0}-${(step ?? 'read').toLowerCase()}`,
    enabled: !paused && !writing,
    onText: (text) => {
      if (!text) {
        setNotice('말소리가 들리지 않았어. 다시 말해 줄래?');
        return;
      }
      onTextRef.current?.(text);
    },
    onError: setNotice,
  });
  const { cancel: cancelVoice, stopSpeaking, speak: speakVoice } = voice;

  const go = useCallback(
    (action: AdventureAction = 'next') => {
      cancelVoice();
      stopSpeaking();
      screenSeq.current += 1;
      // 화면이 넘어가면 기다리던 답은 버리고 '생각하는 중'도 끈다.
      setThinking(false);
      setHeard(null);
      setReply(null);
      setNotice(null);
      const design = answersRef.current.design ?? [];
      const empty = [0, 1, 2].findIndex((index) => !design[index]?.trim());
      setNav((current) => {
        if (action === 'back') {
          const previous = current.history[current.history.length - 1];
          return previous ? { screen: previous, history: current.history.slice(0, -1) } : current;
        }
        const context = { hasTalkMemory, helpSlot: empty < 0 ? 2 : empty, hasSummer: !!answersRef.current.summer?.trim(), designFull: empty < 0 };
        return { screen: nextScreen(current.screen, action, context), history: [...current.history, current.screen] };
      });
    },
    [cancelVoice, hasTalkMemory, stopSpeaking],
  );

  const patch = useCallback((change: Partial<AdventureAnswers>) => setAnswers((current) => ({ ...current, ...change })), []);
  const addTurns = useCallback((...turns: (AdventureChatTurn | null)[]) => {
    const add = turns.filter((turn): turn is AdventureChatTurn => !!turn && !!turn.text.trim());
    if (add.length) setAnswers((current) => ({ ...current, turns: [...(current.turns ?? []), ...add] }));
  }, []);

  const ask = useCallback<SceneApi['ask']>(
    async (input) => {
      const text = input.text?.trim() || undefined;
      if (!token || !childId || !week) {
        setNotice(KID_RETRY);
        return null;
      }
      const seq = screenSeq.current;
      setThinking(true);
      setNotice(null);
      if (text) setHeard(text);
      const current = answersRef.current;
      const memoryInput = step === 'CREATE'
        ? { summer: talk.summer, question: talk.question, design: (current.design ?? []).map((value) => value?.trim() ?? '') }
        : undefined;
      try {
        const answer = await chatAdventure(token, childId, week, {
          ...input,
          text,
          history: (current.turns ?? []).slice(-12),
          memory: memoryInput,
        });
        if (seq !== screenSeq.current) return null;
        const from = answer.speaker === 'FRIEND' ? 'friend' : 'guide';
        voiceIds.current[from] = answer.speakerId || voiceIds.current[from];
        addTurns(text ? { from: 'child', text } : null, { from, text: answer.text });
        setReply(answer);
        void speakVoice(answer.text, answer.speakerId || voiceIds.current[from]);
        return answer;
      } catch {
        if (seq === screenSeq.current) setNotice(KID_RETRY);
        if (text) addTurns({ from: 'child', text });
        return null;
      } finally {
        if (seq === screenSeq.current) setThinking(false);
      }
    },
    [addTurns, childId, speakVoice, step, talk.question, talk.summer, token, week],
  );
  // 작품 만들기는 비싼 호출이라 화면이 바뀔 때만 다시 돈다. 그 밖의 값은 ref로 읽는다.
  const live = useRef({ go, speakVoice, talk });
  useLayoutEffect(() => {
    live.current = { go, speakVoice, talk };
  }, [go, speakVoice, talk]);

  // FRI-08 큐돌이 정리 글. 설계 노트가 바뀌었을 때만 다시 만든다.
  const summaryKey = useRef<string | null>(null);
  useEffect(() => {
    if (screen !== 'fri-08' || !token || !childId || !week) return;
    const design = (answersRef.current.design ?? ['', '', '']).map((value) => value?.trim() ?? '');
    const key = design.join('|');
    if (summaryKey.current === key) return;
    summaryKey.current = key;
    setWork((current) => ({ ...current, summary: 'loading' }));
    let cancelled = false;
    let settled = false;
    const { summer, question } = live.current.talk;
    workAdventure(token, childId, week, { design, summer, question, draw: false })
      .then((made) => {
        if (cancelled) return;
        voiceIds.current.guide = made.guideSpeakerId || voiceIds.current.guide;
        setAnswers((current) => ({ ...current, work: { ...current.work, title: made.title, summary: made.summary } }));
        if (made.summary) void live.current.speakVoice(made.summary, voiceIds.current.guide);
      })
      .catch(() => {
        summaryKey.current = null;
      })
      .finally(() => {
        settled = true;
        if (!cancelled) setWork((current) => ({ ...current, summary: 'done' }));
      });
    return () => {
      cancelled = true;
      // 정리 글이 오기 전에 떠났으면 다음에 다시 만든다.
      if (!settled) summaryKey.current = null;
    };
  }, [childId, screen, token, week]);

  // FRI-09 작품 그림. 그림이 오거나(보통 20~50초) 상한이 지나면 다음 화면으로 간다. 그림이 없으면 기본 그림을 쓴다.
  const imageKey = useRef<string | null>(null);
  useEffect(() => {
    if (screen !== 'fri-09') return;
    const startedAt = Date.now();
    const controller = new AbortController();
    const design = (answersRef.current.design ?? ['', '', '']).map((value) => value?.trim() ?? '');
    const key = design.join('|');
    const finish = () => {
      if (controller.signal.aborted) return;
      // 그림을 끝내 못 받았으면 배달하지 않는다. 다시 만들기를 보이고, 앞서 배달한 기록은 건드리지 않는다(기획서 5-6).
      if (!answersRef.current.work?.imageUrl) {
        imageKey.current = null;
        setWork((current) => ({ ...current, image: 'failed' }));
        return;
      }
      setWork((current) => ({ ...current, image: 'done' }));
      const wait = Math.max(0, MAKING_MIN_MS - (Date.now() - startedAt));
      setTimeout(() => {
        if (!controller.signal.aborted) live.current.go();
      }, wait);
    };
    if (!token || !childId || !week || (imageKey.current === key && answersRef.current.work?.imageUrl)) {
      finish();
      return () => controller.abort();
    }
    imageKey.current = key;
    setWork((current) => ({ ...current, image: 'loading' }));
    (async () => {
      try {
        const { summer, question } = live.current.talk;
        const made = await workAdventure(token, childId, week, { design, summer, question, draw: true });
        if (controller.signal.aborted) return;
        voiceIds.current.friend = made.speakerId || voiceIds.current.friend;
        setAnswers((current) => ({
          ...current,
          work: {
            ...current.work,
            title: made.title,
            summary: made.summary ?? current.work?.summary,
            story: made.story,
            reaction: made.reaction,
            aftertale: made.aftertale,
            imageUrl: made.imageUrl ?? current.work?.imageUrl,
          },
        }));
        if (!made.imageUrl && made.imageJobId) {
          const url = await waitAdventureImage(token, made.imageJobId, controller.signal, { timeoutMs: MAKING_MAX_MS - (Date.now() - startedAt) });
          if (url && !controller.signal.aborted) setAnswers((current) => ({ ...current, work: { ...current.work, imageUrl: url } }));
        }
      } catch {
        imageKey.current = null;
      }
      finish();
    })();
    return () => controller.abort();
  }, [childId, screen, token, week, workTry]);

  // 저절로 넘어가는 화면.
  useEffect(() => {
    const wait = AUTO_ADVANCE_MS[screen];
    if (!wait || paused || storyMissing) return;
    const timer = setTimeout(() => go(), wait);
    return () => clearTimeout(timer);
  }, [go, paused, screen, storyMissing]);

  // 서버에 한 번 남긴다. 월 · 수는 끝(done)에 오면, 금요일은 작품이 동글이에게 배달될 때(FRI-10 도착, 그림이 있을 때만) 남긴다.
  // 금요일은 작품과 동글이의 첫 반응을 함께 남긴다. 실패하면 완료 화면에서 다시 시도할 수 있다.
  const saveAt: AdventureScreen = step === 'CREATE' ? 'fri-10' : 'done';
  useEffect(() => {
    if (storyMissing || screen !== saveAt || sent.current || !step || !week || !token || !childId) return;
    const current = answersRef.current;
    if (step === 'CREATE' && !current.work?.imageUrl) return;
    sent.current = true;
    setSave('saving');
    const payload = adventurePayload(step, step === 'CREATE' ? { ...current, delivered: true } : current);
    completeAdventureStep(token, childId, { week, step, payload })
      .then(() => setSave('saved'))
      .catch(() => {
        // 기록이 안 남아도 아이에게는 완료 화면을 보인다. 완료 화면에서 다시 시도한다.
        sent.current = false;
        setSave('failed');
      });
    // answers는 ref로 읽는다. 다시 시도는 saveTry가 바뀌어 돈다.
  }, [childId, saveAt, saveTry, screen, step, storyMissing, token, week]);

  const setAnswer = useCallback((field: AnswerField, value: string) => {
    setAnswers((current) => {
      if (field.startsWith('design')) {
        const index = Number(field.slice(-1));
        const design = [...(current.design ?? ['', '', ''])];
        design[index] = value;
        return { ...current, design };
      }
      return { ...current, [field]: value };
    });
  }, []);

  const home = useCallback(() => navigate(HOME), [navigate]);
  const retrySave = useCallback(() => {
    if (step === 'CREATE' && !answersRef.current.work?.imageUrl) return;
    sent.current = false;
    // 금요일은 배달 화면을 지났으니 완료 화면에서 바로 남긴다.
    if (step === 'CREATE' && screen === 'done' && token && childId && week) {
      sent.current = true;
      setSave('saving');
      completeAdventureStep(token, childId, { week, step, payload: adventurePayload(step, { ...answersRef.current, delivered: true }) })
        .then(() => setSave('saved'))
        .catch(() => {
          sent.current = false;
          setSave('failed');
        });
      return;
    }
    setSaveTry((value) => value + 1);
  }, [childId, screen, step, token, week]);

  if (!step || !week) return null;

  const api: SceneApi = {
    week,
    step,
    childName: childGivenName(childName ?? selectedChild?.name) || '친구',
    answers,
    setAnswer,
    patch,
    memory,
    talk,
    doneSteps: done.filter((item) => item.week === week).map((item) => item.step as AdventureStep),
    go,
    listening: voice.stage === 'listening',
    busy: voice.stage === 'transcribing' || thinking,
    mic: (onText) => {
      if (thinking) return;
      onTextRef.current = onText;
      setNotice(null);
      voice.toggle();
    },
    write: (prompt, onText, initial) => {
      cancelVoice();
      setWriting({ prompt, onText, initial });
    },
    heard,
    reply,
    notice,
    ask,
    speak: (text, who) => void speakVoice(text, voiceIds.current[who]),
    designPrompts,
    setDesignPrompt: (slot, text) => setDesignPrompts((current) => current.map((value, index) => (index === slot ? text : value))),
    work,
    retryWork: () => {
      setNotice(null);
      setWorkTry((value) => value + 1);
    },
    hadDelivery,
    save,
    retrySave,
    openBook: () => {
      if (childId && week) navigate(adventureBookPath(childId, week));
    },
    readBook: () => {
      if (!storyId) {
        go();
        return;
      }
      setMark(markKey, true);
      navigate(`/stories/${encodeURIComponent(storyId)}/play`);
    },
    storyId,
    paused,
    home,
    pause: () => setPaused(true),
  };

  return (
    <KidViewport>
      <KidScope style={styles.fill}>
        <Stage background={A.white}>
          {storyMissing ? <PreparingScene api={api} /> : <SceneView screen={screen} api={api} />}
          {/* 완료 화면도 시안(MON-17 · WED-13 · FRI-16)처럼 상단 바를 둔다. */}
          <TopBar onHome={home} onPause={api.pause} />
          {writing ? (
            <WriteSheet
              prompt={writing.prompt}
              initial={writing.initial}
              onCancel={() => setWriting(null)}
              onDone={(value) => {
                const onText = writing.onText;
                setWriting(null);
                onText(value);
              }}
            />
          ) : null}
          {paused ? <PauseOverlay onResume={() => setPaused(false)} onHome={home} /> : null}
        </Stage>
      </KidScope>
    </KidViewport>
  );
}

function SceneView({ screen, api }: { screen: AdventureScreen; api: SceneApi }) {
  if (screen === 'done') return <DoneScene api={api} />;
  if (screen.startsWith('mon-')) return <ReadScene screen={screen as ReadScreen} api={api} />;
  if (screen.startsWith('wed-')) return <TalkScene screen={screen as TalkScreen} api={api} />;
  return <CreateScene screen={screen as CreateScreen} api={api} />;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
