import { activityCardPayload } from '@/entities/story-activity';
import { useEffect, useMemo, useReducer, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { libraryPathForAuth, useAuth } from '@/entities/auth';
import { getBetaSessionId } from '@/entities/analytics';
import { useChildren } from '@/entities/child';
import type { CredentialContent } from '@/entities/credential';
import { getAuthorPlan, type AuthorPlan } from '@/entities/story-activity';
import { useActivityQuestion } from '@/features/activity-question';
import { useActivityParticipant } from '@/features/activity-participant';
import { downloadActivityWork, SavedActivities, useActivityWork } from '@/features/activity-work';
import { NO_SPEECH_REPROMPT_COPY, useActivityConversation } from '@/features/record-question';
import { ActivitySaveError, useSaveStoryActivity } from '@/features/save-story-activity';
import { CredentialCard } from '@/widgets/credential';
import { KidChoiceButton, KidCircleButton, KidMicButton, KidScope, KidTopBar, kidAsset, kidColor } from '@/shared/ui';
import { AUTHOR_BOOK_TURNS, authorBookPages, authorStageTopic, confirmedTurns, initialWorkshopState, savedBookPages, workshopHistory, workshopNotes, workshopReducer,
  type BookPage, type WorkshopTurn } from '../model/flow';
import { authorCopy } from '../model/author-copy';
import { useTurnImages } from '../model/use-turn-images';

type Props = { activity: 'REPORTER' | 'AUTHOR'; childName?: string };
export function PostReadingWorkshop(props: Props) {
  const { storyId } = useParams(); const { search } = useLocation();
  const { state: auth } = useAuth(); const { selectedChild } = useChildren();
  return <Workshop key={[props.activity, storyId, search, auth.status === 'authenticated' ? auth.user.id : auth.status, selectedChild?.id].join(':')} {...props} />;
}
function Workshop({ activity, childName }: Props) {
  const reporter = activity === 'REPORTER';
  const { storyId } = useParams(); const { search } = useLocation(); const navigate = useNavigate();
  const { state: auth } = useAuth(); const { children, selectedChild } = useChildren();
  const participant = useActivityParticipant(search);
  // 이름을 모르면(체험·아이 미선택) "나 작가"처럼 어색해지므로 "꼬마 작가", 모둠이면 "우리 작가"로 부른다.
  const named = childName?.trim() || participant.name?.trim();
  const params = new URLSearchParams(search); const childId = params.get('childId');
  const child = childId ? children.find(value => value.id === childId) : selectedChild;
  const parentChildId = auth.status === 'authenticated' && auth.user.role === 'PARENT' ? child?.id : undefined;
  const lessonId = params.get('lessonId') ?? undefined; const tutorStudentId = params.get('tutorStudentId') ?? undefined;
  // 방금 읽은 회차. 동화작가 시작 계획이 이 회차 대화로 장면을 고른다.
  const readingSessionId = params.get('readingSessionId') ?? undefined;
  const attribution = useMemo(() => ({ childId: parentChildId, lessonId, tutorStudentId }), [parentChildId, lessonId, tutorStudentId]);
  const [state, dispatch] = useReducer(workshopReducer, initialWorkshopState);
  const [phase, setPhase] = useState<'intro' | 'plan' | 'choose' | 'talk' | 'review' | 'result' | 'done'>('intro');
  // 동화작가는 읽는 동안 나눈 대화로 서버가 이어 갈 장면과 첫 질문을 미리 골라 둔다. 아이는 그 장면으로 바로 시작하거나 직접 고를 수 있다.
  const [plan, setPlan] = useState<{ status: 'loading' | 'ready' | 'error'; value?: AuthorPlan }>({ status: reporter ? 'error' : 'loading' });
  const [fromPlan, setFromPlan] = useState(false);
  useEffect(() => {
    if (reporter || !storyId) return;
    const controller = new AbortController(); let active = true;
    const timer = setTimeout(() => controller.abort(), 40_000);
    getAuthorPlan(storyId, { readingSessionId, betaSessionId: getBetaSessionId(), childId: parentChildId, tutorStudentId }, controller.signal)
      .then(value => { if (active) setPlan({ status: 'ready', value }); })
      .catch(() => { if (active) setPlan({ status: 'error' }); })
      .finally(() => clearTimeout(timer));
    return () => { active = false; clearTimeout(timer); controller.abort(); };
  }, [reporter, storyId, readingSessionId, parentChildId, tutorStudentId]);
  const [selection, setSelection] = useState(''); const [themeChoice, setTheme] = useState('');
  const [savedView, setSavedView] = useState(false);
  const [savedPages, setSavedPages] = useState<BookPage[]>([]);
  const work = useActivityWork(storyId, activity);
  // 동화 작가 안내 글은 activity-context로 받은 DB 활동 문구(AUTHOR). 받기 전에는 기본 문구다.
  const content = work.context?.content;
  const author = useMemo(() => authorCopy(content, { name: named, isGroup: participant.isGroup }), [content, named, participant.isGroup]);
  const owner = reporter ? (named ? `${named} 기자` : `${participant.isGroup ? '우리' : '꼬마'} 기자`) : author.owner;
  // 고른 적이 없거나 DB 문구가 바뀌어 목록에 없으면 첫 번째 이야기 종류다.
  const theme = author.themes.includes(themeChoice) ? themeChoice : author.themes[0];
  const canSpeak = !state.wantsToEnd || state.replacing !== null;
  useTurnImages(state.turns, dispatch);
  const conversation = useActivityConversation({ storyId, activity, state, dispatch, canSpeak, sessionId: work.sessionId,
    speakerId: reporter ? selection : undefined,
    workshop: { topic: state.topic, notes: confirmedTurns(state).slice(-8).map(turn => turn.child), ...(reporter ? {} : { sceneId: selection }) },
    history: workshopHistory(state),
    attribution });
  const save = useSaveStoryActivity(storyId, activity, childId);
  const { save: saveActivity } = save;
  const completed = confirmedTurns(state);
  const last = state.replacing === null ? state.turns[state.lastReply] : state.turns[state.replacing];
  const busy = ['requesting', 'listening', 'transcribing', 'thinking'].includes(state.stage);
  const narrow = useWindowDimensions().width < 700;
  const title = reporter ? '오늘은 내가 꼬마 기자!' : author.title;
  const goLibrary = () => { conversation.cancel(); work.cancel(); navigate(libraryPathForAuth(auth)); };
  const stop = () => { conversation.cancel(); work.pause(); };
  const pause = () => { work.pause(); conversation.pause(); };
  const context = work.context;
  const selected = reporter ? context?.characters.find(item => item.id === selection) : context?.scenes.find(item => item.id === selection);
  const topicLabel = reporter ? `${selected && 'name' in selected ? selected.name : '등장인물'} 인터뷰` : author.topic(selected && 'title' in selected ? selected.title : '이야기의 마지막', theme);
  // 그림을 기다리는 동안 깔아 둘 그림. 고른 장면의 원래 삽화, 없으면 표지.
  const sceneImage = reporter ? null : (selection === 'ENDING' ? context?.scenes.at(-1)?.imageUrl : selected && 'title' in selected ? selected.imageUrl : null) || context?.coverImageUrl || null;
  // 서버가 준 컷(시작 장면 + 아이 생각)을 그림과 글이 번갈아 나오는 쪽으로 만든다. 그림은 답마다 이미 그린 것을 붙인다.
  const pages: BookPage[] = savedView ? savedPages : reporter ? [] : authorBookPages(work.work?.panels, completed, sceneImage);
  const picturebook = !reporter && pages.some(page => page.imageUrl || page.drawing);
  // 컷 글을 이어 붙인 것이 body라 그림책으로 보여 줄 때는 body를 또 쓰지 않는다.
  const bodyInPages = picturebook && Boolean(work.work?.panels?.length);
  const begin = () => { setFromPlan(false); dispatch({ type: 'topic', topic: topicLabel }); setPhase('talk'); };
  const startPlan = (value: AuthorPlan) => {
    stop(); setSelection(value.sceneId); setFromPlan(true);
    dispatch({ type: 'topic', topic: author.topic(value.sceneId === 'ENDING' ? '이야기의 마지막' : value.sceneTitle, '이어지는 이야기') });
    dispatch({ type: 'question', text: value.question }); setPhase('talk');
  };
  const intro = reporter ? `「${context?.title ?? ''}」 속 친구에게 궁금한 것을 물어보고, 우리만의 신문을 만들어 볼까?`
    : author.intro(context?.title ?? '');
  // 동화작가 질문은 시작 → 자세히 상상하기 → 끝맺기 순서로 흘러 3~4컷 이야기가 되게 한다. 계획에서 시작했으면 첫 질문은 계획 것을 쓴다.
  const planQuestion = fromPlan && state.round === 0;
  const question = useActivityQuestion({ storyId, activity, topic: reporter ? topicLabel : authorStageTopic(completed.length, theme), selection,
    notes: workshopNotes(state), slot: `${selection}:${state.round}`,
    participantKey: [auth.status === 'authenticated' ? auth.user.id : auth.status, child?.id, search].join(':'),
    enabled: phase === 'talk' && state.stage === 'ask' && !state.paused && !planQuestion,
    onQuestion: text => dispatch({ type: 'question', text }),
  });
  const prompt = state.question || question.error || '네 생각과 이어지는 이야깃거리를 찾고 있어…';
  // 질문을 준비하는 동안(로딩 문구가 뜰 때)은 말하기·글쓰기·노트 버튼을 누를 수 없다.
  const waitingQuestion = state.stage === 'ask' && !state.question && !question.error;
  useEffect(() => {
    if (phase === 'done' && !savedView && work.work) saveActivity(activityCardPayload({ version: 2, scripted: false, owner, selection, theme,
      notes: completed, work: work.work, ...(reporter ? {} : { pages: savedBookPages(authorBookPages(work.work.panels, completed, sceneImage)) }) }));
  }, [phase, savedView, owner, selection, theme, completed, work.work, saveActivity, reporter, sceneImage]);
  // 활동을 마치면 서버에 알린다. 꼬마 기자단은 이때 기사 PDF가 보호자 메일로 간다.
  const { finish } = work;
  const hasWork = Boolean(work.work);
  useEffect(() => {
    if (phase === 'done' && !savedView && hasWork) void finish();
  }, [phase, savedView, hasWork, finish]);
  const generate = () => { stop(); setPhase('result'); void work.generate(workshopNotes(state), { ...attribution, owner, ...(reporter ? {} : { selection }) }); };
  const exportWork = () => { if (work.work) downloadActivityWork(work.work, owner); };
  return <KidScope style={styles.root}>
    <ActivitySaveError result={save} />
    <ScrollView style={{ flex: 1, marginTop: narrow ? 100 : 120 }} contentContainerStyle={{ padding: narrow ? 20 : 36, paddingBottom: 60, alignItems: 'center', gap: 24 }}>
      <View style={styles.content}>
        <Text accessibilityRole="header" style={[styles.title, { fontSize: narrow ? 28 : 40 }]}>{phase === 'done' ? (reporter ? `${owner}, 멋진 활동이었어!` : author.doneTitle) : title}</Text>
        {!context ? <View style={styles.card}><Text style={styles.text}>{work.contextError || '이야기 정보를 불러오고 있어…'}</Text>
          {work.contextError ? <KidChoiceButton label="다시 불러오기" onPress={work.retryContext} /> : null}</View> : !context.activities.includes(activity) ? <Text style={styles.text}>이 책에는 이 활동이 열려 있지 않아.</Text> : <>
          {phase === 'intro' ? <>
            <View style={styles.card}><Image source={{ uri: kidAsset(reporter ? 'activity-reporter/qdori-reporter.png' : 'activity-author/qdori-author.png') }} style={{ width: 220, height: 200, alignSelf: 'center' }} resizeMode="contain" />
              <Text style={styles.label}>{reporter ? '큐돌이의 부탁' : author.introLabel}</Text><Text style={styles.text}>{intro}</Text>
              <View style={styles.buttons}><KidChoiceButton label={reporter ? '취재할래!' : '시작하기'} onPress={() => { stop(); setPhase(reporter ? 'choose' : 'plan'); }} />
                <KidChoiceButton label={work.reading ? '읽기 멈추기' : '한 번 더 들을래'} tone="white" onPress={() => void work.read(intro)} /></View>
            </View><SavedActivities storyId={storyId} activity={activity} onOpen={(value, payload) => { setSavedView(true); setSavedPages(bookPagesOf(payload)); work.open(value); setPhase('result'); }} />
          </> : null}
          {phase === 'plan' ? <View style={styles.card}>
            {plan.status === 'loading' ? <Text accessibilityLiveRegion="polite" style={styles.text}>네가 읽은 이야기를 떠올리고 있어…</Text>
              : plan.value ? <>
                {plan.value.imageUrl ? <Image accessibilityLabel={`${plan.value.sceneTitle} 장면 그림`} source={{ uri: plan.value.imageUrl }} style={{ width: '100%', height: narrow ? 220 : 340 }} resizeMode="contain" /> : null}
                <Text style={styles.label}>{plan.value.fromReading ? '네가 읽을 때 이야기한 장면' : '여기서 이어 볼까?'} · {plan.value.sceneTitle}</Text>
                <Text style={styles.text}>{plan.value.recap}</Text>
                <View style={styles.buttons}><KidChoiceButton label="이 장면에서 이어 갈래" onPress={() => startPlan(plan.value!)} />
                  <KidChoiceButton label={work.reading ? '읽기 멈추기' : '읽어줘'} tone="white" onPress={() => void work.read(plan.value!.recap)} />
                  <KidChoiceButton label="다른 장면 고를래" tone="white" onPress={() => { stop(); setPhase('choose'); }} /></View>
              </> : <><Text style={styles.text}>어디서 이야기를 이어 갈지 같이 골라 보자!</Text>
                <KidChoiceButton label="장면 고르기" onPress={() => setPhase('choose')} /></>}
          </View> : null}
          {phase === 'choose' ? <View style={styles.card}>
            <Text style={styles.label}>{reporter ? `${owner}의 취재 수첩 · 누구에게 물어볼까?` : author.chooseLabel}</Text>
            <View style={styles.buttons}>{(reporter ? context.characters.map(item => ({ id: item.id, label: item.name })) : [...context.scenes.map(item => ({ id: item.id, label: item.title })), { id: 'ENDING', label: author.endingLabel }]).map(item =>
              <KidChoiceButton key={item.id} label={item.label} tone={selection === item.id ? 'purple' : 'white'} onPress={() => setSelection(item.id)} />)}</View>
            {!reporter ? <><Text style={styles.text}>{author.themeLabel}</Text><View style={styles.buttons}>{author.themes.map(value => <KidChoiceButton key={value} label={value} tone={theme === value ? 'purple' : 'white'} onPress={() => setTheme(value)} />)}</View></> : null}
            <KidChoiceButton label={reporter ? '인터뷰 시작하기' : '이야기 만들기'} disabled={!selection} onPress={begin} />
          </View> : null}
          {phase === 'talk' ? <View style={styles.card}>
            <Text style={styles.label}>{state.topic || topicLabel}</Text>
            {!reporter && completed.length < AUTHOR_BOOK_TURNS ? <Text style={styles.progress}>{`세 번 이야기하면 그림책이 돼! (${completed.length}/${AUTHOR_BOOK_TURNS})`}</Text> : null}
            <Text style={styles.text}>{state.stage === 'ask' ? prompt : state.stage === 'requesting' ? '마이크를 준비하고 있어. 권한을 허용해 줘.' : state.stage === 'listening' ? (conversation.reprompted ? NO_SPEECH_REPROMPT_COPY : '네 말을 듣고 있어…') : state.stage === 'transcribing' ? '네 말을 받아 적고 있어…' : state.stage === 'thinking' ? '네 말을 읽고 답을 준비하고 있어…' : ''}</Text>
            {state.stage === 'ask' ? <KidChoiceButton label={question.error ? '질문 다시 준비하기' : '다른 질문 보기'} tone="white" disabled={question.loading || waitingQuestion} onPress={() => { setFromPlan(false); question.regenerate(); }} /> : null}
            {state.stage === 'reply' && last && !reporter ? <TurnPicture turn={last} fallback={sceneImage} height={narrow ? 220 : 340} /> : null}
            {state.stage === 'reply' && last ? <><Text style={styles.label}>{reporter ? `${owner}의 질문` : author.thoughtLabel}</Text><Text style={styles.text}>{last.child}</Text>
              <Text style={styles.label}>{reporter && selected && 'name' in selected ? selected.name : '큐돌이'}</Text><Text style={styles.text}>{last.buddy}</Text></> : null}
            {state.stage === 'listening' && conversation.partial ? <Text style={styles.text}>{conversation.partial}</Text> : null}
            {['heard', 'error'].includes(state.stage) ? <><Text style={styles.text}>이렇게 보내면 될까? 틀린 말은 고칠 수 있어.</Text>
              <TextInput accessibilityLabel="큐돌이에게 보낼 말" multiline maxLength={240} value={state.draft} onChangeText={text => dispatch({ type: 'edit', text })} style={styles.input} />
              <KidChoiceButton label="보내기" disabled={!state.draft.trim() || !canSpeak} onPress={() => void conversation.submit()} /></> : null}
            {state.error ? <Text accessibilityLiveRegion="assertive" style={styles.text}>{state.error}</Text> : null}
            {state.stage === 'listening' ? <KidMicButton listening onPress={() => void conversation.finishMic()} /> : null}
            <View style={styles.buttons}>
              {!busy && canSpeak ? <><KidChoiceButton label="말로 이야기하기" disabled={waitingQuestion} onPress={() => void conversation.startMic()} /><KidChoiceButton label="글로 쓰기" tone="white" disabled={waitingQuestion} onPress={conversation.type} /></> : null}
              {busy ? <KidChoiceButton label="멈추기" tone="white" onPress={conversation.stop} /> : null}
              {!reporter && !busy && completed.length >= AUTHOR_BOOK_TURNS ? <KidChoiceButton label="그림책 만들기" disabled={waitingQuestion} onPress={generate} /> : null}
              {!busy && completed.length ? <KidChoiceButton label={reporter ? '취재 노트 보기' : '생각 노트 보기'} tone="orange" disabled={waitingQuestion} onPress={() => { stop(); setPhase('review'); }} /> : null}
              {state.stage === 'reply' && canSpeak && !state.wantsToEnd ? <KidChoiceButton label={reporter ? '더 물어보기' : '다음 장면 이야기하기'} tone="white" onPress={() => { stop(); dispatch({ type: 'more' }); }} /> : null}
            </View>
          </View> : null}
          {phase === 'review' ? <View style={styles.card}><Text style={styles.label}>{reporter ? `${owner}의 취재 노트` : author.notesTitle}</Text>
            {state.turns.map((turn, index) => turn.ignored ? null : <View key={index} style={styles.note}>
              {!reporter ? <TurnPicture turn={turn} fallback={sceneImage} height={narrow ? 160 : 220} /> : null}
              <Text style={styles.text}>{turn.child}</Text>
              {reporter ? <Text style={styles.text}>{turn.buddy}</Text> : null}
              <KidChoiceButton label={`${index + 1}번 생각 고치기`} tone="white" onPress={() => { dispatch({ type: 'replace', index }); setPhase('talk'); }} /></View>)}
            <View style={styles.buttons}><KidChoiceButton label={reporter ? '신문 만들기' : '그림책 만들기'} disabled={!completed.length} onPress={generate} />
              <KidChoiceButton label="더 이야기하기" disabled={!canSpeak} tone="white" onPress={() => { dispatch({ type: 'more' }); setPhase('talk'); }} /></View>
          </View> : null}
          {phase === 'result' ? <View style={styles.card}>
            {work.status === 'generating' ? <Text accessibilityLiveRegion="polite" style={styles.text}>{reporter ? '취재 내용을 정리해 신문을 만들고 있어…' : author.generating}</Text> : null}
            {work.work ? <><Text style={styles.label}>{reporter ? `${owner}의 작품` : author.workLabel}</Text><Text accessibilityRole="header" style={styles.title}>{work.work.title}</Text>
              {picturebook ? <View style={{ gap: 20 }}>{pages.map((page, index) => <View key={index} style={styles.page}>
                {page.imageUrl ? <Image accessibilityLabel={`${index + 1}번째 장면 그림`} source={{ uri: page.imageUrl }} style={{ width: '100%', height: narrow ? 220 : 340 }} resizeMode="contain" />
                  : page.drawing ? <DrawingPicture fallback={sceneImage} height={narrow ? 220 : 340} /> : null}
                <Text style={styles.text}>{page.text}</Text></View>)}</View>
              : (work.work.imageUrl || (reporter && context.coverImageUrl)) ? <Image accessibilityLabel={reporter ? '읽은 책의 표지' : '내 생각으로 만든 그림'} source={{ uri: work.work.imageUrl || context.coverImageUrl! }} style={{ width: '100%', height: narrow ? 240 : 360 }} resizeMode="contain" /> : null}
              {bodyInPages ? null : <Text style={styles.text}>{work.work.body}</Text>}
              {work.imageStatus && !picturebook ? <Text accessibilityLiveRegion="polite" style={styles.text}>{work.imageStatus}</Text> : null}
              {work.work.imageJobId && !work.work.imageUrl && !picturebook ? <KidChoiceButton label="그림 다시 확인하기" tone="white" onPress={work.retryImage} /> : null}
              <View style={styles.buttons}><KidChoiceButton label={work.reading ? '읽기 멈추기' : reporter ? '신문 읽어줘' : '이야기 읽어줘'} onPress={() => void work.read(`${work.work!.title}. ${work.work!.body}`)} />
                <KidChoiceButton label="결과 내려받기" tone="white" onPress={exportWork} />
                <KidChoiceButton label={savedView ? '서재로' : '좋아! 활동 마치기'} tone="orange" onPress={() => { stop(); if (savedView) goLibrary(); else setPhase('done'); }} /></View>
            </> : null}
            {!savedView && work.status !== 'generating' ? <View style={styles.buttons}><KidChoiceButton label={work.status === 'error' ? '다시 만들기' : '생각 고치기'} tone="white" onPress={work.status === 'error' ? generate : () => { stop(); setPhase('review'); }} /></View> : null}
          </View> : null}
          {phase === 'done' ? <View style={styles.card}>
            {reporter ? <><Text style={styles.label}>꼬마 기자 활동증</Text><Text style={styles.title}>{owner}</Text></>
              // 동화작가 자격증. 서버가 작품을 만들며 발급한 카드(BE 110)가 있으면 그대로, 없으면 기본 문구로 그린다.
              : <View style={styles.credential}><CredentialCard content={work.work?.credential?.rendered ?? authorCredential(owner, work.work?.title ?? '')} compact={narrow} /></View>}
            {reporter ? <Text style={styles.text}>{work.work?.title}</Text> : null}<Text style={styles.text}>{save.status === 'saved' ? author.doneSaved : save.status === 'saving' ? author.doneSaving : save.status === 'error' ? '아직 저장하지 못했어. 다시 시도하거나 결과를 내려받아 줘.' : author.doneReady}</Text>
            <View style={styles.buttons}><KidChoiceButton label="결과 내려받기" tone="white" onPress={exportWork} /><KidChoiceButton label="서재로" disabled={save.status === 'saving'} onPress={goLibrary} /></View>
          </View> : null}
        </>}
        {work.error ? <Text accessibilityLiveRegion="assertive" style={styles.text}>{work.error}</Text> : null}
      </View>
    </ScrollView>
    <KidTopBar left={<KidCircleButton icon="home" label="서재로 가기" onPress={goLibrary} />} right={<KidCircleButton icon="pause" label="일시정지" onPress={pause} />} />
    {state.paused ? <View style={styles.overlay}><View style={styles.card}><Text style={styles.title}>잠깐 쉬어 갈까?</Text><KidChoiceButton label="이어 하기" onPress={() => dispatch({ type: 'resume' })} /><KidChoiceButton label="서재로" tone="white" onPress={goLibrary} /></View></View> : null}
  </KidScope>;
}
/** 서버 템플릿(BE 110 AUTHOR LICENSE)이 없을 때 쓰는 동화작가 자격증 기본 문구. */
function authorCredential(owner: string, workTitle: string): CredentialContent {
  return {
    screenTitle: '동화 작가 자격증이 나왔어!', cardTitle: '동화 작가 자격증', brand: 'Q-STORY STORY LAB', theme: 'license',
    icon: 'credential/icon-book', stamp: '합격', photo: 'none',
    fields: [{ label: '이름', value: owner }, { label: '내 작품', value: workTitle }, { label: '발급', value: '큐스토리 동화연구소' }],
    guide: '', cta: '자격증 받기',
  };
}
/** 저장된 작품을 다시 열 때 그림책 쪽을 되살린다. 컷 그림책(pages)이 있으면 그것을, 없으면 생각 노트를 쓴다. 예전 저장본은 그림이 없어 빈 목록이 된다. */
function bookPagesOf(payload: Record<string, unknown>): BookPage[] {
  if (Array.isArray(payload.pages)) {
    const pages = payload.pages.flatMap(page => {
      if (!page || typeof page !== 'object') return [];
      const { text, imageUrl } = page as { text?: unknown; imageUrl?: unknown };
      return typeof text === 'string' && text.trim() ? [{ text, ...(typeof imageUrl === 'string' && imageUrl ? { imageUrl } : {}) }] : [];
    });
    if (pages.length) return pages;
  }
  if (!Array.isArray(payload.notes)) return [];
  return payload.notes.flatMap(note => {
    if (!note || typeof note !== 'object') return [];
    const { child, imageUrl } = note as { child?: unknown; imageUrl?: unknown };
    return typeof child === 'string' ? [{ text: child, ...(typeof imageUrl === 'string' && imageUrl ? { imageUrl } : {}) }] : [];
  });
}
/** 턴 그림. 다 그렸으면 그 그림, 그리는 중이면 고른 장면 그림을 흐리게 깔고 "그리는 중"을 띄운다. 그리지 않는 턴은 비운다. */
function TurnPicture({ turn, fallback, height }: { turn: WorkshopTurn; fallback: string | null; height: number }) {
  if (turn.imageUrl) return <Image accessibilityLabel="내 생각으로 그린 그림" source={{ uri: turn.imageUrl }} style={{ width: '100%', height }} resizeMode="contain" />;
  if (!turn.imageJobId) return null;
  return <DrawingPicture fallback={fallback} height={height} />;
}
function DrawingPicture({ fallback, height }: { fallback: string | null; height: number }) {
  return <View style={{ width: '100%', height, alignItems: 'center', justifyContent: 'center' }}>
    {fallback ? <Image source={{ uri: fallback }} style={{ position: 'absolute', width: '100%', height, opacity: 0.3 }} resizeMode="contain" /> : null}
    <Text accessibilityLiveRegion="polite" style={styles.drawing}>큐돌이가 그리는 중…</Text>
  </View>;
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: kidColor.ivory }, content: { width: '100%', maxWidth: 1000, gap: 24 },
  title: { color: kidColor.neutral900, fontSize: 32, fontWeight: '800', textAlign: 'center' },
  text: { color: kidColor.neutral900, fontSize: 20, lineHeight: 32 }, label: { color: kidColor.purple500, fontWeight: '800', fontSize: 22 },
  card: { backgroundColor: kidColor.white, padding: 24, borderRadius: 24, gap: 22, borderWidth: 2, borderColor: kidColor.purple500 },
  credential: { alignItems: 'center' },
  progress: { color: kidColor.neutral900, fontSize: 18, fontWeight: '700' },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 16 },
  input: { borderWidth: 2, borderColor: kidColor.purple500, borderRadius: 14, padding: 16, minHeight: 110, fontSize: 20, color: kidColor.neutral900 },
  page: { gap: 12, paddingBottom: 20, borderBottomWidth: 1, borderColor: kidColor.purple100 },
  drawing: { color: kidColor.purple500, fontWeight: '800', fontSize: 22, backgroundColor: kidColor.white, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 20 },
  note: { gap: 12, paddingBottom: 20, borderBottomWidth: 1, borderColor: kidColor.purple100 },
  overlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: kidColor.hardShadow, alignItems: 'center', justifyContent: 'center', padding: 20 },
});
