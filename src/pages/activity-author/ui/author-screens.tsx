import { useState, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { KID_BUDDY_NAME, KidHintButton, KidMicButton, KidSpeechBubble, KidTag, kidAsset, kidColor, useKidScale } from '@/shared/ui';

import { BuddyFigure, BuddyHelper, PillButton, SmallTag, aText, authorAsset, authorColor, fill } from './author-parts';

/**
 * 큐돌이가 말을 거는 카드(02 · 06-1 · 06-2 · 08). 방 그림 위 1102 너비 카드다.
 * actions는 카드 아래에 둔다. 06-1은 고르기 버튼(카드에서 68 아래), 06-2는 마이크(111 아래)다.
 * 시안 글은 큐돌이 그림 옆에 왼쪽 정렬이다.
 */
export function BuddyCard({
  eyebrow, text, tag, textSize = 46, actions, actionsGap = 68,
}: {
  eyebrow?: string;
  text: string;
  tag?: string;
  textSize?: number;
  actions?: ReactNode;
  actionsGap?: number;
}) {
  const { k, border } = useKidScale();
  return (
    <View pointerEvents="box-none" style={[fill, styles.cardScreen, { paddingTop: k(309), paddingHorizontal: k(40) }]}>
      <View style={[styles.card, { maxWidth: k(1102), borderRadius: k(48), borderWidth: border(6), paddingHorizontal: k(56), paddingVertical: k(44), gap: k(12) }, shadow(k)]}>
        {eyebrow ? <Text style={[aText(k, 26, '700', kidColor.purple500), styles.centerText]}>{eyebrow}</Text> : null}
        <View style={[styles.cardBody, { gap: k(32) }]}>
          <Image source={{ uri: kidAsset('pre-reading/qdori-guide.png') }} style={{ width: k(200), height: k(200) }} resizeMode="contain" accessibilityLabel={KID_BUDDY_NAME} />
          <Text accessibilityLiveRegion="polite" style={[aText(k, textSize, '800'), styles.flexText]}>{text}</Text>
        </View>
        {tag ? <View style={{ position: 'absolute', left: k(38), top: k(-46) }}><KidTag label={tag} /></View> : null}
      </View>
      {actions ? <View style={[styles.row, styles.wrap, { marginTop: k(actionsGap), gap: k(48) }]}>{actions}</View> : null}
    </View>
  );
}

/**
 * 마이크와 "눌러서 말해줘!" 안내. 듣는 중이면 후광이 생기고 안내는 숨긴다.
 * "글로 쓸래"는 시안에 없는 버튼이다. 마이크가 가운데에 그대로 있도록 마이크 오른쪽에 띄워 둔다.
 */
export function MicBlock({ listening, disabled, hint = '눌러서 말해줘!', onPress, onType }: {
  listening: boolean; disabled?: boolean; hint?: string; onPress: () => void; onType?: () => void;
}) {
  const { k } = useKidScale();
  return (
    <View style={[styles.center, { gap: k(16) }]}>
      <View style={styles.center}>
        <KidMicButton listening={listening} disabled={disabled} onPress={onPress} label={listening ? '다 말했어' : '말하기'} />
        {onType && !listening ? (
          <View style={[styles.typeSlot, { marginLeft: k(32), width: k(200) }]}>
            <PillButton label="글로 쓸래" glyph="glyph-pencil.svg" size="small" disabled={disabled} onPress={onType} />
          </View>
        ) : null}
      </View>
      {listening ? null : <Text style={[aText(k, 26, '700'), styles.centerText]}>{hint}</Text>}
    </View>
  );
}

/** 03 두 장면 안내. 첫 장면 카드가 골라진 모양이고 사이에 분홍 화살표가 있다. */
export function OverviewCards({ cards }: { cards: ReactNode[] }) {
  const { k } = useKidScale();
  return (
    <View pointerEvents="box-none" style={[fill, styles.cardScreen, { paddingTop: k(336), paddingHorizontal: k(90) }]}>
      <View style={[styles.row, { width: '100%', maxWidth: k(1300), gap: k(40), alignItems: 'center' }]}>
        {cards[0]}
        <Image source={{ uri: authorAsset('arrow-pink.svg') }} style={{ width: k(62.7734), height: k(54.9487), transform: [{ rotate: '180deg' }] }} />
        {cards[1]}
      </View>
    </View>
  );
}

/**
 * 20 · 25 카드 줄. 카드가 많으면 553보다 좁아진다.
 * after는 카드 줄 바로 아래 버튼(20의 "내 마음대로 말할래"는 카드에서 60 아래)이다.
 */
export function CardRow({ children, top, after, afterGap = 60 }: { children: ReactNode; top: number; after?: ReactNode; afterGap?: number }) {
  const { k } = useKidScale();
  return (
    <View pointerEvents="box-none" style={[fill, styles.cardScreen, { paddingTop: k(top), paddingHorizontal: k(90) }]}>
      <View style={[styles.row, { width: '100%', justifyContent: 'center', alignItems: 'stretch', gap: k(40) }]}>{children}</View>
      {after ? <View style={{ marginTop: k(afterGap) }}>{after}</View> : null}
    </View>
  );
}

export type ThoughtView = { label: string; text: string } | { label: string; draft: string; onChange: (text: string) => void };

/**
 * 이야기를 짓는 작업 화면(07 · 21 · 22 · 27). 왼쪽 장면 미리보기, 오른쪽 말풍선, 아래 버튼 줄.
 * bottom은 대화 단계에 따라 바뀐다. 말풍선 글도 단계에 맞춰 화면 쪽에서 정해 넘긴다.
 */
export function WorkScreen({
  status, sceneTag, picture, buddy, buddySmall, past, thought, error, noteCount, bottom, help, onOpenNotes,
}: {
  status: string;
  sceneTag: string;
  picture: { uri?: string | null; drawing?: boolean };
  buddy: string;
  buddySmall: boolean;
  past?: string;
  thought?: ThoughtView;
  error?: string;
  noteCount: number;
  bottom: ReactNode;
  help: { label: string; disabled: boolean; onPress: () => void };
  onOpenNotes: () => void;
}) {
  const { k, border } = useKidScale();
  return (
    <View pointerEvents="box-none" style={fill}>
      {/* 말풍선 줄은 시안처럼 오른쪽 130에서 끝난다. 지난 답 말풍선 꼬리만 그 밖으로 나온다. */}
      <View pointerEvents="box-none" style={[styles.columns, { top: k(210), left: k(90), right: k(130), gap: k(60) }]}>
        <View style={{ width: k(480) }}>
          <View style={[styles.preview, { borderRadius: k(48), borderWidth: border(3) }]}>
            {picture.uri ? <Image source={{ uri: picture.uri }} style={[styles.full, picture.drawing ? styles.faded : null]} resizeMode="cover" accessibilityLabel={`${sceneTag} 그림`} /> : null}
            {picture.drawing ? <View style={[fill, styles.center]}><Text accessibilityLiveRegion="polite" style={aText(k, 26, '800', kidColor.purple500)}>큐돌이가 그리는 중…</Text></View> : null}
          </View>
          <View style={{ position: 'absolute', left: k(24), top: k(24) }}><SmallTag label={status} /></View>
          <View pointerEvents="none" style={[styles.sceneTagRow, { top: k(479) }]}><SmallTag label={sceneTag} size={32} /></View>
        </View>
        <View style={[styles.talk, { gap: k(26) }]}>
          {past ? <PastBubble text={past} /> : null}
          <BuddyBubble text={buddy} small={buddySmall} />
          {thought ? <ThoughtBubble thought={thought} /> : null}
          {error ? <Text accessibilityLiveRegion="assertive" style={aText(k, 26, '700', authorColor.pink600)}>{error}</Text> : null}
        </View>
      </View>
      <View style={{ position: 'absolute', left: k(90), bottom: k(90) }}>
        <PillButton label="이야기 노트" glyph="glyph-note.svg" tone="orange" onPress={onOpenNotes} />
        {noteCount > 0 ? (
          <View pointerEvents="none" style={[styles.badge, { right: k(-14), top: k(-16), width: k(48), height: k(48), borderRadius: k(24), borderWidth: border(2.4) }]}>
            <Text style={[aText(k, 25.6, '800', kidColor.white), styles.centerText]}>{noteCount}</Text>
          </View>
        ) : null}
      </View>
      <View pointerEvents="box-none" style={[styles.bottomCenter, { bottom: k(90) }]}>{bottom}</View>
      <View style={{ position: 'absolute', right: k(90), bottom: k(90) }}>
        <BuddyHelper tag="도와줘!" label={help.label} disabled={help.disabled} onPress={help.onPress} />
      </View>
    </View>
  );
}

function BuddyAvatar() {
  const { k } = useKidScale();
  return <Image source={{ uri: authorAsset('qdori-avatar.png') }} style={{ width: k(56), height: k(56) }} accessibilityLabel={KID_BUDDY_NAME} />;
}

/** 큐돌이 말풍선. 듣는 중에는 한 줄짜리 작은 풍선(560)으로 바뀐다. */
function BuddyBubble({ text, small }: { text: string; small: boolean }) {
  const { k, border } = useKidScale();
  const box = { borderRadius: k(48), paddingHorizontal: k(60), paddingVertical: k(32) };
  if (small) {
    return (
      <View style={[styles.buddyBubble, styles.row, box, { alignSelf: 'flex-start', width: k(560), maxWidth: '100%', borderWidth: border(3), gap: k(14) }]}>
        <BuddyAvatar />
        <Text style={[aText(k, 44, '800'), styles.shrink]} accessibilityLiveRegion="polite">{text}</Text>
      </View>
    );
  }
  return (
    <View style={[styles.buddyBubble, box, { borderWidth: border(6), gap: k(4) }, shadow(k)]}>
      <View style={[styles.row, { gap: k(14) }]}>
        <BuddyAvatar />
        <Text style={aText(k, 26, '700', authorColor.purple700)}>{KID_BUDDY_NAME}</Text>
      </View>
      <Text style={aText(k, 44, '800')} accessibilityLiveRegion="polite">{text}</Text>
    </View>
  );
}

/** 아이가 지금 하는 말. 받아 적은 글을 고칠 때는 입력 칸이 된다. 꼬리는 아래 마이크 쪽을 가리킨다. */
function ThoughtBubble({ thought }: { thought: ThoughtView }) {
  const { k, border } = useKidScale();
  return (
    <KidSpeechBubble
      tail={{ side: 'down', at: 324.3, width: 56, reach: 33 }}
      radius={48}
      line={border(6)}
      lineColor={kidColor.purple500}
      background={kidColor.purple100}
      shadow
      style={{ paddingHorizontal: k(60), paddingVertical: k(32), gap: k(4) }}
    >
      <Text style={aText(k, 26, '700', kidColor.purple500)}>{thought.label}</Text>
      {'draft' in thought ? (
        <TextInput
          accessibilityLabel="큐돌이에게 보낼 말"
          multiline
          maxLength={240}
          value={thought.draft}
          onChangeText={thought.onChange}
          placeholder="여기에 써 줘"
          style={[aText(k, 40, '800'), styles.input, { minHeight: k(120), borderRadius: k(20), padding: k(16) }]}
        />
      ) : (
        <Text style={aText(k, 44, '800')}>{thought.text}</Text>
      )}
    </KidSpeechBubble>
  );
}

/** 앞서 아이가 한 말(22). 오른쪽에 붙고 꼬리가 바깥을 향한다. */
function PastBubble({ text }: { text: string }) {
  const { k, border } = useKidScale();
  return (
    <KidSpeechBubble
      tail={{ side: 'right', at: 59, width: 49.7, reach: 29.25 }}
      radius={36}
      line={border(3)}
      lineColor={kidColor.purple500}
      background={kidColor.purple100}
      style={[styles.past, { width: k(780), paddingHorizontal: k(30), paddingVertical: k(32) }]}
    >
      <Text numberOfLines={2} style={aText(k, 28, '700', kidColor.neutral800)}>{text}</Text>
    </KidSpeechBubble>
  );
}

/** 아래 가운데 버튼 두 개 줄(더 말할래 · 다 말했어, 보내기 · 다시 말할래). */
export function PillRow({ children }: { children: ReactNode }) {
  const { k } = useKidScale();
  return <View style={[styles.row, styles.wrap, { gap: k(24), justifyContent: 'center' }]}>{children}</View>;
}

const SPRINGS = Array.from({ length: 12 }, (_, index) => index);

export type NoteRow = { head: string; line: string; onEdit?: () => void };

/** 이야기 노트(23). 화면을 어둡게 덮고 지금까지 말한 생각을 장면별로 보여 준다. 줄을 누르면 그 생각을 고친다. 바깥을 누르면 닫힌다. */
/**
 * 도와줘 덮개(QA 12-02). 꼬마 기자단 힌트처럼 대답 후보를 카드로 보여 주고, 고르면 그 말을 아이 말 칸에 넣는다.
 * 질문이 어려우면 예전처럼 다른 질문을 들을 수도 있다.
 */
export function HelpOverlay({ question, hints, loading, error, onPick, onRetry, onOtherQuestion, onClose }: {
  question: string; hints: string[]; loading: boolean; error: string;
  onPick: (text: string) => void; onRetry: () => void; onOtherQuestion: () => void; onClose: () => void;
}) {
  const { k, border } = useKidScale();
  return (
    <View accessibilityViewIsModal style={[fill, styles.cardScreen, { paddingTop: k(250), paddingHorizontal: k(40) }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="도와줘 닫기" onPress={onClose} style={[fill, { backgroundColor: authorColor.dim }]} />
      <View style={[styles.card, { maxWidth: k(1200), borderRadius: k(48), borderWidth: border(6), paddingHorizontal: k(56), paddingVertical: k(44), gap: k(20), alignItems: 'center' }, shadow(k)]}>
        <Text style={[aText(k, 26, '700', kidColor.purple500), styles.centerText]}>이렇게 말해 볼까?</Text>
        {question ? <Text numberOfLines={2} style={[aText(k, 32, '700', authorColor.neutral600), styles.centerText]}>{question}</Text> : null}
        <Text accessibilityLiveRegion="polite" style={[aText(k, 40, '800'), styles.centerText]}>
          {error || (loading ? '어떤 말을 하면 좋을지 생각하고 있어…' : '마음에 드는 말을 골라 봐. 고른 말은 고쳐서 보낼 수 있어.')}
        </Text>
        {hints.map((text) => <KidHintButton key={text} label={text} onPress={() => onPick(text)} />)}
        <View style={[styles.row, styles.wrap, { gap: k(24), marginTop: k(8) }]}>
          {error ? <PillButton label="다시 받기" glyph="glyph-refresh.svg" onPress={onRetry} /> : null}
          <PillButton label="다른 질문 듣기" glyph="glyph-mic.svg" tone="orange" disabled={loading} onPress={onOtherQuestion} />
        </View>
      </View>
    </View>
  );
}

export function NotesOverlay({ title, count, rows, onClose }: { title: string; count: string; rows: NoteRow[]; onClose: () => void }) {
  const { k, border } = useKidScale();
  return (
    <View accessibilityViewIsModal style={[fill, styles.cardScreen, { paddingTop: k(210), paddingHorizontal: k(40) }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="이야기 노트 닫기" onPress={onClose} style={[fill, { backgroundColor: authorColor.dim }]} />
      <View style={[styles.panel, { maxWidth: k(1400), borderRadius: k(36), borderWidth: border(6), paddingTop: k(48), paddingBottom: k(44), paddingHorizontal: k(60), gap: k(24) }, shadow(k)]}>
        <View pointerEvents="none" style={[styles.springs, { top: k(-38), left: k(68), right: k(62) }]}>
          {SPRINGS.map((index) => <View key={index} style={[styles.spring, { width: k(26), height: k(56), borderRadius: k(24), borderWidth: border(3) }]} />)}
        </View>
        <View style={[styles.row, styles.wrap, { gap: k(20) }]}>
          <Text accessibilityRole="header" style={[aText(k, 44, '800'), styles.shrink]}>{title}</Text>
          <View style={[styles.countTag, { borderWidth: border(3), paddingHorizontal: k(22), paddingVertical: k(8) }]}>
            <Text style={aText(k, 26, '800', kidColor.white)}>{count}</Text>
          </View>
        </View>
        {rows.length ? rows.map((row, index) => (
          <View key={`${index}-${row.head}`} style={{ gap: k(24) }}>
            {index > 0 ? <View style={{ height: border(3), backgroundColor: kidColor.orange100 }} /> : null}
            <Pressable accessibilityRole="button" accessibilityLabel={`${row.head}. ${row.line}. 고치기`} disabled={!row.onEdit} onPress={row.onEdit}
              style={({ pressed }) => [{ gap: k(8) }, pressed && styles.pressed]}>
              <Text numberOfLines={1} style={aText(k, 26, '700', authorColor.neutral600)}>{row.head}</Text>
              <View style={[styles.row, { gap: k(12) }]}>
                <View style={[styles.center, { width: k(28), height: k(28), borderRadius: k(14), backgroundColor: authorColor.yellow500 }]}>
                  <Image source={{ uri: authorAsset('glyph-pencil-small.svg') }} style={{ width: k(16), height: k(16) }} />
                </View>
                <Text style={[aText(k, 30, '800'), styles.shrink]}>{row.line}</Text>
              </View>
            </Pressable>
          </View>
        )) : <Text style={aText(k, 30, '700', authorColor.neutral600)}>아직 적힌 생각이 없어. 큐돌이에게 이야기해 줘!</Text>}
      </View>
    </View>
  );
}

/** 24 그리는 중 단계 표시. 끝난 단계는 보라 바탕, 남은 단계는 흰 바탕이다. */
export function StepPills({ steps }: { steps: { label: string; done: boolean }[] }) {
  const { k, border } = useKidScale();
  return (
    <View style={[styles.row, styles.wrap, { gap: k(24), justifyContent: 'center' }]}>
      {steps.map((step) => (
        <View key={step.label} accessibilityLabel={`${step.label} ${step.done ? '끝' : '기다리는 중'}`}
          style={[styles.row, styles.step, { height: k(72), borderRadius: k(36), borderWidth: border(3), paddingLeft: k(28), paddingRight: k(32), gap: k(12) },
            step.done ? styles.stepDone : styles.stepWait]}>
          <Image source={{ uri: authorAsset(step.done ? 'step-done.svg' : 'step-wait.svg') }} style={{ width: k(30), height: k(30) }} />
          <Text style={aText(k, 30, '700', step.done ? kidColor.white : kidColor.purple500)}>{step.label}</Text>
        </View>
      ))}
    </View>
  );
}

/** 재료 카드 한 장. quote는 아이가 실제로 한 말이고 없으면 칸을 그리지 않는다(시안 25-1의 2번 카드). */
export type Ingredient = { label: string; value: string; quote?: string };

/**
 * 25-1 내 이야기 재료가 다 모였어(피그마 1496:1752). 그림을 만들기 전에 아이가 모은 재료 세 장과
 * 큐돌이가 셋을 이어 되짚는 말을 보여 준다. 바꿀래는 장면 2 대화로 돌아가고, 내 동화 만들기는 그림을 만든다.
 */
export function IngredientsScreen({ items, line, ask, quoteLabel, loading }: {
  items: Ingredient[]; line: string; ask: string; quoteLabel: string; loading: boolean;
}) {
  const { k, border } = useKidScale();
  return (
    <View pointerEvents="box-none" style={[fill, { alignItems: 'center' }]}>
      <View style={[styles.row, { position: 'absolute', top: k(256), gap: k(30), alignItems: 'stretch' }]}>
        {items.map((item, index) => (
          <View key={item.label} accessibilityLabel={`${index + 1} ${item.label}. ${item.value}`}
            style={{ width: k(540), height: k(381), backgroundColor: kidColor.white, borderWidth: border(3), borderColor: kidColor.neutral200,
              borderRadius: k(48), paddingHorizontal: k(36) - border(3), paddingVertical: k(28) - border(3), gap: k(12), overflow: 'hidden' }}>
            <View style={[styles.row, { gap: k(12), alignItems: 'center' }]}>
              <View style={[styles.center, { width: k(48), height: k(48), borderRadius: k(24), backgroundColor: authorColor.pink600 }]}>
                <Text style={aText(k, 26, '800', kidColor.white)}>{index + 1}</Text>
              </View>
              <Text style={aText(k, 28, '800', authorColor.pink600)}>{item.label}</Text>
            </View>
            <Text numberOfLines={2} style={[aText(k, 36, '800'), { lineHeight: k(36 * 1.4) }]}>{loading && !item.value ? '…' : item.value}</Text>
            {item.quote ? (
              <View style={{ backgroundColor: '#fffdf8', borderRadius: k(24), paddingHorizontal: k(22), paddingVertical: k(16), gap: k(4) }}>
                <Text style={aText(k, 22, '700', kidColor.neutral700)}>{quoteLabel}</Text>
                <Text numberOfLines={2} style={aText(k, 26, '700', kidColor.neutral800)}>{`“${item.quote}”`}</Text>
              </View>
            ) : null}
          </View>
        ))}
      </View>
      <View style={[{ position: 'absolute', top: k(665), width: k(1330), maxWidth: '92%', backgroundColor: kidColor.purple50, borderWidth: border(6),
        borderColor: kidColor.purple500, borderRadius: k(48), paddingHorizontal: k(48), paddingVertical: k(24) }, shadow(k)]}>
        <Text accessibilityLiveRegion="polite" style={[aText(k, 34, '800'), { textAlign: 'center', lineHeight: k(34 * 1.45) }]}>
          {loading ? '네 이야기 재료를 정리하고 있어…' : `${line}
${ask}`}
        </Text>
      </View>
    </View>
  );
}

/** 25-1 "바꿀래"(높이 72, 주황 100 바탕 · 주황 테두리 3 · Bold 36). 글리프 원이 없는 작은 버튼이라 PillButton과 따로 둔다. */
export function ChangeButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { k, border } = useKidScale();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => [styles.center, { minHeight: Math.max(44, k(72)), paddingHorizontal: k(36), borderRadius: 999, borderWidth: border(3),
        borderColor: kidColor.orange500, backgroundColor: kidColor.orange100 }, pressed ? { opacity: 0.85 } : null]}>
      <Text style={aText(k, 36, '700')}>{label}</Text>
    </Pressable>
  );
}

/** 26 장면을 화면 가득 보는 화면. 아래에 한 줄 글과 두 버튼, 오른쪽에 읽어 주는 큐돌이가 있다. */
export function SceneView({
  picture, caption, actions, reading, onRead,
}: {
  picture: { uri?: string | null; drawing?: boolean };
  caption: string;
  actions: ReactNode;
  reading: boolean;
  onRead: () => void;
}) {
  const { k, border } = useKidScale();
  return (
    <View pointerEvents="box-none" style={fill}>
      {picture.uri ? <Image source={{ uri: picture.uri }} style={[fill, picture.drawing ? styles.faded : null]} resizeMode="cover" accessibilityLabel="새로운 장면 그림" /> : null}
      {picture.drawing ? <View style={[fill, styles.center]}><Text accessibilityLiveRegion="polite" style={aText(k, 40, '800', kidColor.purple500)}>큐돌이가 그리는 중…</Text></View> : null}
      <View pointerEvents="none" style={[styles.shade, { height: k(403), backgroundImage: 'linear-gradient(to bottom, rgba(0, 0, 0, 0), rgba(0, 0, 0, 0.2))' } as never]} />
      <View pointerEvents="box-none" style={{ position: 'absolute', left: k(90), right: k(90), bottom: k(120), gap: k(48) }}>
        <View style={[styles.row, styles.wrap, { gap: k(48), justifyContent: 'center' }]}>{actions}</View>
        <View style={[styles.row, { gap: k(92), alignItems: 'flex-end' }]}>
          <View style={[styles.caption, { minHeight: k(144), marginBottom: k(5), borderRadius: k(48), borderWidth: border(6), paddingHorizontal: k(60), paddingVertical: k(20) }, shadow(k)]}>
            <Text style={aText(k, 45, '700', kidColor.neutral800)}>{caption ? `“${caption}”` : ''}</Text>
          </View>
          <BuddyHelper label={reading ? '읽기 멈추기' : '장면 글 읽어줘'} onPress={onRead} />
        </View>
      </View>
    </View>
  );
}

/** 완성 화면은 실제 남은 높이에 맞춰 그림을 줄이고, 안내와 버튼은 문서 흐름 안에 둔다. */
export function CompletionScreen({ title, caption, actions }: { title: string; caption: string; actions: ReactNode }) {
  const { k } = useKidScale();
  const [figureSize, setFigureSize] = useState(0);
  return (
    <ScrollView style={styles.completionScroll} contentContainerStyle={{ flexGrow: 1, alignItems: 'center', paddingTop: k(92), paddingBottom: k(90), paddingHorizontal: Math.max(24, k(48)), gap: k(24) }}>
      <Text accessibilityRole="header" style={[aText(k, 56, '800'), styles.centerText, { paddingHorizontal: k(130), flexShrink: 0 }]}>{title}</Text>
      <View
        pointerEvents="none"
        style={[styles.center, { flex: 1, width: '100%', minHeight: k(240), maxHeight: k(600) }]}
        onLayout={({ nativeEvent: { layout } }) => setFigureSize(Math.min(layout.width, layout.height))}
      >
        {figureSize > 0 ? (
          <View style={[styles.figureFrame, { transform: [{ scale: figureSize / k(640) }] }]}>
            <BuddyFigure art="qdori-celebrate.png" size={640} shadowCenterY={515} />
          </View>
        ) : null}
      </View>
      <Text accessibilityLiveRegion="polite" style={[aText(k, 26, '700'), styles.centerText, { maxWidth: k(1400), flexShrink: 0 }]}>{caption}</Text>
      <View style={[styles.row, styles.wrap, { justifyContent: 'center', gap: k(24), flexShrink: 0, paddingTop: k(24), paddingBottom: k(10) }]}>{actions}</View>
    </ScrollView>
  );
}

/** 큐돌이 큰 그림과 아래 글(24). 그림 위치는 시안 값이다. */
export function FigureBlock({ figure, top, caption, captionTop, children }: {
  figure: ReactNode; top: number; caption?: string; captionTop: number; children?: ReactNode;
}) {
  const { k } = useKidScale();
  return (
    <View pointerEvents="box-none" style={fill}>
      <View pointerEvents="none" style={[styles.bottomCenter, { top: k(top) }]}>{figure}</View>
      <View pointerEvents="box-none" style={[styles.bottomCenter, { top: k(captionTop), gap: k(32), paddingHorizontal: k(200) }]}>
        {caption ? <Text accessibilityLiveRegion="polite" style={[aText(k, 26, '700'), styles.centerText]}>{caption}</Text> : null}
        {children}
      </View>
    </View>
  );
}

const shadow = (k: (value: number) => number) => ({ boxShadow: `0px ${k(10)}px 0px ${kidColor.hardShadow}` }) as never;

const styles = StyleSheet.create({
  completionScroll: { flex: 1 },
  figureFrame: { position: 'absolute' },
  cardScreen: { alignItems: 'center' },
  card: { width: '100%', alignItems: 'center', backgroundColor: kidColor.white, borderColor: kidColor.purple500 },
  cardBody: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center' },
  flexText: { flex: 1, textAlign: 'left' },
  centerText: { textAlign: 'center' },
  typeSlot: { position: 'absolute', left: '100%', top: 0, bottom: 0, justifyContent: 'center', alignItems: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexWrap: 'wrap' },
  shrink: { flexShrink: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  full: { width: '100%', height: '100%' },
  faded: { opacity: 0.3 },
  pressed: { opacity: 0.85 },
  columns: { position: 'absolute', flexDirection: 'row', alignItems: 'flex-start' },
  preview: { width: '100%', aspectRatio: 480 / 514.286, overflow: 'hidden', borderColor: kidColor.white, backgroundColor: kidColor.white },
  sceneTagRow: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  talk: { flex: 1, alignItems: 'stretch' },
  buddyBubble: { backgroundColor: kidColor.white, borderColor: kidColor.purple500 },
  input: { backgroundColor: kidColor.white, outlineStyle: 'none' } as never,
  past: { alignSelf: 'flex-end', maxWidth: '100%' },
  badge: { position: 'absolute', alignItems: 'center', justifyContent: 'center', borderColor: kidColor.white, backgroundColor: authorColor.pink500 },
  bottomCenter: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  panel: { width: '100%', backgroundColor: kidColor.ivory, borderColor: kidColor.purple500 },
  springs: { position: 'absolute', flexDirection: 'row', justifyContent: 'space-between' },
  spring: { backgroundColor: kidColor.white, borderColor: kidColor.neutral400 },
  countTag: { borderRadius: 999, borderColor: kidColor.white, backgroundColor: authorColor.yellow600 },
  step: { justifyContent: 'center' },
  stepDone: { backgroundColor: kidColor.purple500, borderColor: kidColor.purple500 },
  stepWait: { backgroundColor: kidColor.white, borderColor: kidColor.purple500 },
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  caption: { flex: 1, justifyContent: 'center', opacity: 0.85, backgroundColor: kidColor.ivory, borderColor: kidColor.white },
});
