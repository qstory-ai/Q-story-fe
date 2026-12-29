import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { childGivenName } from '@/shared/lib';
import { KidScope, KidViewport } from '@/shared/ui';
import { useAuth, useRoleGuard } from '@/entities/auth';
import { useChildren } from '@/entities/child';
import {
  adventureWeek,
  completeAdventureStep,
  fetchAdventureChild,
  fetchMyWinterOrder,
  type AdventureDoneStep,
  type AdventureStep,
} from '@/entities/winter-order';

import {
  adventurePayload,
  AUTO_ADVANCE_MS,
  FIRST_SCREEN,
  isScreenOf,
  nextScreen,
  parseAdventureStep,
  parseAdventureWeek,
  readingMarkKey,
  talkMemory,
  type AdventureAction,
  type AdventureAnswers,
  type AdventureScreen,
  type CreateScreen,
  type ReadScreen,
  type TalkScreen,
} from '../model/flow';
import { CreateScene } from './CreateScenes';
import { DoneScene } from './DoneScene';
import { ReadScene } from './ReadScenes';
import type { AnswerField, SceneApi } from './scene-kit';
import { TalkScene } from './TalkScenes';
import { A, PauseOverlay, Stage, TopBar, WriteSheet } from './stage';

const HOME = '/parent';

type Writing = { field: AnswerField; prompt: string; after: AdventureAction };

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
  const [listening, setListening] = useState(false);
  const [writing, setWriting] = useState<Writing | null>(null);
  const [paused, setPaused] = useState(false);
  const [done, setDone] = useState<AdventureDoneStep[]>([]);
  const [childName, setChildName] = useState<string | null>(null);
  const [storyId, setStoryId] = useState<string | null>(null);
  const sent = useRef(false);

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
      if (mine?.schedule) setStoryId(adventureWeek(mine.schedule, doneList, week)?.storyId ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, [childId, token, week]);

  const memory = useMemo(() => talkMemory(done.find((item) => item.week === week && item.step === 'TALK')?.payload), [done, week]);

  const go = useCallback(
    (action: AdventureAction = 'next') => {
      setListening(false);
      setNav((current) => {
        if (action === 'back') {
          const previous = current.history[current.history.length - 1];
          return previous ? { screen: previous, history: current.history.slice(0, -1) } : current;
        }
        return { screen: nextScreen(current.screen, action, { hasTalkMemory: !!memory }), history: [...current.history, current.screen] };
      });
    },
    [memory],
  );

  // 저절로 넘어가는 화면.
  useEffect(() => {
    const wait = AUTO_ADVANCE_MS[screen];
    if (!wait || paused) return;
    const timer = setTimeout(() => go(), wait);
    return () => clearTimeout(timer);
  }, [go, paused, screen]);

  // 끝에 오면 서버에 한 번 남긴다.
  useEffect(() => {
    if (screen !== 'done' || sent.current || !step || !week || !token || !childId) return;
    sent.current = true;
    const payload = adventurePayload(step, answers);
    completeAdventureStep(token, childId, { week, step, payload }).catch(() => {
      // 기록이 안 남아도 아이에게는 완료 화면을 보인다. 다음에 다시 하면 남는다.
      sent.current = false;
    });
  }, [answers, childId, screen, step, token, week]);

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

  if (!step || !week) return null;

  const api: SceneApi = {
    week,
    step,
    childName: childGivenName(childName ?? selectedChild?.name) || '친구',
    answers,
    setAnswer,
    memory,
    doneSteps: done.filter((item) => item.week === week).map((item) => item.step as AdventureStep),
    go,
    listening,
    mic: (after = 'next') => {
      if (!listening) setListening(true);
      else go(after);
    },
    write: (field, prompt, after = 'next') => {
      setListening(false);
      setWriting({ field, prompt, after });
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

  const writingInitial = writing
    ? writing.field.startsWith('design')
      ? answers.design?.[Number(writing.field.slice(-1))]
      : (answers[writing.field as 'cover' | 'summer' | 'question'] ?? undefined)
    : undefined;

  return (
    <KidViewport>
      <KidScope style={styles.fill}>
        <Stage background={A.white}>
          {renderScene(screen, api)}
          {/* 완료 화면도 시안(MON-17 · WED-13)처럼 상단 바를 둔다. 금요일 FRI-16은 시안 확인 전이라 예전처럼 숨긴다. */}
          {screen !== 'done' || step !== 'CREATE' ? <TopBar onHome={home} onPause={api.pause} /> : null}
          {writing ? (
            <WriteSheet
              prompt={writing.prompt}
              initial={writingInitial}
              onCancel={() => setWriting(null)}
              onDone={(value) => {
                setAnswer(writing.field, value);
                const after = writing.after;
                setWriting(null);
                go(after);
              }}
            />
          ) : null}
          {paused ? <PauseOverlay onResume={() => setPaused(false)} onHome={home} /> : null}
        </Stage>
      </KidScope>
    </KidViewport>
  );
}

function renderScene(screen: AdventureScreen, api: SceneApi) {
  if (screen === 'done') return <DoneScene api={api} />;
  if (screen.startsWith('mon-')) return <ReadScene screen={screen as ReadScreen} api={api} />;
  if (screen.startsWith('wed-')) return <TalkScene screen={screen as TalkScreen} api={api} />;
  return <CreateScene screen={screen as CreateScreen} api={api} />;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
