import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { CredentialContent } from '@/entities/credential';
import { ActivityDoneButtons, useActivityExit } from '@/features/reading-flow';
import { KID_BUDDY_NAME, KidCtaButton, KidIcon, kidColor, kidModalSurface, useKidScale, useKidViewport } from '@/shared/ui';
import { CredentialCard } from '@/widgets/credential';

import type { PickCopy } from '@/entities/story-activity';

import type { GeneratingRow } from '../model/flow';
import { COPY, pickActivities, robotArt, type ActivityId } from '../model/script';
import { CenteredPattern, CoverBackground, LabTag, PillButton } from './parts';
import { useRobotCopy } from './robot-copy';

/** 소개 · 만드는 중 · 확인 · 자격증에 서는 큐돌이. 집 짓기는 안전모를 쓴 건축가 큐돌이다. */
const useBuddyImage = () => robotAsset(robotArt(useRobotCopy().theme).buddy);
import { hardShadow, kidType, robotAsset, robotColor, robotIcon } from './tokens';

/** 제목(위 92)과 아래 버튼(아래 90) 사이에 내용을 세로로 쌓는 틀 */
function TitledColumn({ title, children, footer, sideFooter = false }: { title: string; children: ReactNode; footer?: ReactNode; sideFooter?: boolean }) {
  const { k } = useKidScale();
  const { width } = useKidViewport();
  const compact = width < 900;
  return (
    <ScrollView style={StyleSheet.absoluteFill} contentContainerStyle={[styles.column, { paddingTop: compact ? 110 : k(92), paddingBottom: compact ? 32 : k(40), paddingHorizontal: compact ? 16 : 0 }]}>
      <Text accessibilityRole="header" style={[styles.title, kidType(k, 56), { paddingHorizontal: compact ? 20 : k(200) }]}>
        {title}
      </Text>
      {sideFooter ? <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 32, paddingHorizontal: 24 }}>
        <View>{children}</View>
        <View style={{ maxWidth: 400 }}>{footer}</View>
      </View> : <>
        {children}
        <View style={[styles.spacer, { minHeight: k(12) }]} />
        {footer}
      </>}
    </ScrollView>
  );
}

/** 01 활동 고르기. 로봇 카드가 골라진 채로 시작한다. */
export function PickScreen({ copy, selected, onSelect, onStart }: { copy: PickCopy; selected: ActivityId; onSelect: (id: ActivityId) => void; onStart: () => void }) {
  const { k, border } = useKidScale();
  return (
    <View style={[styles.fill, { backgroundColor: robotColor.skyblue100 }]}>
      <TitledColumn title={copy.pickTitle} footer={<KidCtaButton label={COPY.start} onPress={onStart} />}>
        <Text style={[styles.subtitle, kidType(k, 26), { marginTop: k(8) }]}>{copy.pickSubtitle}</Text>
        <View style={[styles.cards, { marginTop: k(40), paddingHorizontal: k(90), gap: k(41) }]}>
          {pickActivities(copy).map((activity) => {
            const on = activity.id === selected;
            return (
              <Pressable
                key={activity.id}
                accessibilityRole="button"
                accessibilityLabel={activity.title}
                accessibilityState={{ selected: on }}
                onPress={() => onSelect(activity.id)}
                style={[
                  styles.card,
                  on ? hardShadow(k) : null,
                  {
                    gap: k(30),
                    // 고른 카드는 테두리가 3 두꺼워서 안쪽 여백을 그만큼 줄여 크기를 맞춘다.
                    padding: k(30) - (on ? border(6) : border(3)),
                    borderRadius: k(48),
                    borderWidth: on ? border(6) : border(3),
                    borderColor: on ? robotColor.skyblue600 : kidColor.neutral200,
                    backgroundColor: on ? robotColor.skyblue100 : kidColor.white,
                  },
                ]}
              >
                <Image source={{ uri: robotAsset(activity.image) }} style={[styles.cardImage, { borderRadius: k(36) }]} resizeMode="cover" />
                <View style={{ gap: k(8) }}>
                  <Text style={[styles.cardTitle, kidType(k, 46)]}>{activity.title}</Text>
                  <Text style={[styles.cardDesc, kidType(k, 26)]}>{activity.description}</Text>
                </View>
                {on ? (
                  <Image
                    source={{ uri: robotAsset('selected-badge.svg') }}
                    style={{ position: 'absolute', right: k(-24) - border(6), top: k(-36) - border(6), width: k(84), height: k(84) }}
                  />
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </TitledColumn>
    </View>
  );
}

/** 02 소개와 11 확인. 큐돌이 박사 그림과 큰 글이 든 같은 카드다. */
export function LabCardScreen({
  heading,
  text,
  textSize,
  tag,
  cta,
  children,
  lab = false,
}: {
  heading: string;
  text: string;
  textSize: number;
  tag?: string;
  cta?: ReactNode;
  children?: ReactNode;
  /** 11 확인은 방 대신 흐린 연구실 배경을 쓴다(2차 시안). */
  lab?: boolean;
}) {
  const { k, border } = useKidScale();
  const { width } = useKidViewport();
  const buddyImage = useBuddyImage();
  const background = lab ? <CoverBackground image="bg-lab.png" blur={5} /> : <CoverBackground image="bg-room.png" blur={2.5} />;
  if (width < 900) {
    return (
      <View style={[styles.fill, { backgroundColor: robotColor.skyblue50 }]}>
        {background}
        <ScrollView style={StyleSheet.absoluteFill} contentContainerStyle={styles.compactLab} keyboardShouldPersistTaps="handled">
          <View style={[kidModalSurface(k, border), styles.compactLabCard]}>
            {tag ? <View style={styles.compactLabTag}><LabTag label={tag} /></View> : null}
            <Text style={[styles.labHeading, { fontSize: 16, lineHeight: 24 }]}>{heading}</Text>
            <Image source={{ uri: buddyImage }} style={{ width: 130, height: 130 }} resizeMode="contain" accessibilityLabel={KID_BUDDY_NAME} />
            <Text style={[styles.labText, { flex: 0, fontSize: 22, lineHeight: 34, textAlign: 'center' }]}>{text}</Text>
          </View>
          {children}
          {cta}
        </ScrollView>
      </View>
    );
  }
  return (
    <View style={[styles.fill, { backgroundColor: robotColor.skyblue50 }]}>
      {background}
      <View style={[styles.center, { paddingTop: k(cta ? 128 : 147), paddingBottom: cta ? k(200) : k(90), paddingHorizontal: k(90), gap: k(68) }]}>
        <View
          style={[
            styles.labCard,
            hardShadow(k),
            { width: k(1102), gap: k(12), paddingHorizontal: k(56), paddingVertical: k(44), borderRadius: k(48), borderWidth: border(6) },
          ]}
        >
          <Text style={[styles.labHeading, kidType(k, 26)]}>{heading}</Text>
          <View style={[styles.rowCenter, { gap: k(32) }]}>
            <Image
              source={{ uri: buddyImage }}
              style={{ width: k(240), height: k(240) }}
              accessibilityLabel={KID_BUDDY_NAME}
            />
            <Text style={[styles.labText, kidType(k, textSize)]}>{text}</Text>
          </View>
          {tag ? (
            <View style={{ position: 'absolute', left: k(50) - border(6), top: k(-34) - border(6) }}>
              <LabTag label={tag} borderColor={kidColor.purple500} />
            </View>
          ) : null}
        </View>
        {children}
      </View>
      {cta ? (
        <View pointerEvents="box-none" style={[styles.bottom, { bottom: k(90) }]}>
          {cta}
        </View>
      ) : null}
    </View>
  );
}

/** 11 확인 화면의 두 버튼 */
export function ConfirmButtons({ onKeep, onFix }: { onKeep: () => void; onFix: () => void }) {
  const { k } = useKidScale();
  return (
    <View style={[styles.rowCenter, styles.wrap, { gap: k(48) }]}>
      <PillButton label={COPY.keep} icon="icon-ok" iconSize={26.4} tone="purple" minWidth={292} onPress={onKeep} />
      <PillButton label={COPY.fix} icon="icon-fix" iconSize={26.4} tone="orange" minWidth={292} onPress={onFix} />
    </View>
  );
}

/** 활동지 날짜 칸. 시안처럼 「2026. 11. 29.」 꼴로 쓴다. */
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.`;
};

/** 설계도 번호 항목(피그마 「수정화면2」 방법1 2394:2890). 번호 44, 질문 24 Bold, 답 32 ExtraBold. */
function BlueprintItem({ index, label, answer, width }: { index: number; label: string; answer: string; width?: number }) {
  const { k } = useKidScale();
  return (
    <View style={[styles.row, { gap: k(18), alignItems: 'flex-start' }]}>
      <View style={[styles.rowCenter, { width: k(44), height: k(44), borderRadius: k(22), backgroundColor: robotColor.skyblue700 }]}>
        <Text style={[styles.extra, styles.white, { fontSize: k(22), lineHeight: k(22) }]}>{index}</Text>
      </View>
      <View style={[styles.shrink, { gap: k(8), width }]}>
        <Text style={[styles.bold, { fontSize: k(24), lineHeight: k(36), color: kidColor.neutral700 }]}>{label}</Text>
        <Text style={[styles.extra, { fontSize: k(32), lineHeight: k(48) }]}>{answer || ' '}</Text>
      </View>
    </View>
  );
}

/** 설계자·날짜 한 칸. 이름표 22 하늘 700, 값 28. */
function BlueprintField({ label, value }: { label: string; value: string }) {
  const { k } = useKidScale();
  return (
    <View style={{ gap: k(2) }}>
      <Text style={[styles.extra, { fontSize: k(22), lineHeight: k(33), color: robotColor.skyblue700 }]}>{label}</Text>
      <Text style={[styles.extra, { fontSize: k(28), lineHeight: k(42) }]}>{value}</Text>
    </View>
  );
}

/** 아래 페이드. 시안은 아이보리 띠 12줄(6씩)을 8%에서 100%까지 겹쳐 그라데이션을 만든다. 웹·앱 모두 같은 모양이 나온다. */
function BottomFade({ width }: { width: number }) {
  const { k } = useKidScale();
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, bottom: 0, width, height: k(72) }}>
      {FADE_STEPS.map((opacity, index) => (
        <View key={index} style={{ position: 'absolute', left: 0, right: 0, top: k(index * 6), height: k(6), backgroundColor: kidColor.ivory, opacity }} />
      ))}
    </View>
  );
}
const FADE_STEPS = [0.08, 0.17, 0.25, 0.33, 0.42, 0.5, 0.58, 0.67, 0.75, 0.83, 0.92, 1];

type SheetButtonTone = 'outline' | 'orange' | 'purple';
const SHEET_BUTTON: Record<SheetButtonTone, { bg: string; border: string; text: string }> = {
  outline: { bg: kidColor.white, border: kidColor.purple500, text: kidColor.purple500 },
  orange: { bg: kidColor.orange500, border: kidColor.orange500, text: kidColor.white },
  purple: { bg: kidColor.purple500, border: kidColor.purple500, text: kidColor.white },
};

/** 설계도 화면 아래 알약 버튼(높이 88, 좌우 43, 테두리 3, 글자 34 Bold, 아이콘 34·간격 14). */
function SheetButton({ label, tone, icon, iconAfter = false, disabled = false, onPress }: {
  label: string; tone: SheetButtonTone; icon?: string; iconAfter?: boolean; disabled?: boolean; onPress: () => void;
}) {
  const { k, border } = useKidScale();
  const color = SHEET_BUTTON[tone];
  const glyph = icon ? <Image source={{ uri: robotAsset(icon) }} style={{ width: k(34), height: k(34) }} resizeMode="contain" /> : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.rowCenter,
        { minHeight: Math.max(44, k(88)), paddingHorizontal: k(43), gap: k(14), borderRadius: 999, borderWidth: border(3), borderColor: color.border, backgroundColor: color.bg },
        disabled && { opacity: 0.5 },
        pressed && { opacity: 0.9, transform: [{ scale: 0.97 }] },
      ]}
    >
      {iconAfter ? null : glyph}
      <Text style={[styles.bold, { color: color.text, fontSize: Math.max(16, k(34)), lineHeight: Math.max(24, k(51)) }]}>{label}</Text>
      {iconAfter ? glyph : null}
    </Pressable>
  );
}

/**
 * 09 로봇을 만드는 중. 활동지 글과 그림을 서버에서 받는 동안 보여 준다.
 * rows는 실제 진행(글 요청과 그림 작업 단계)에서 계산한 세 칸이다. 끝난 칸은 보라 바탕, 하는 칸은 흰 바탕, 남은 칸은 흐리게 그린다.
 */
export function GeneratingScreen({ rows }: { rows: GeneratingRow[] }) {
  const { k, border } = useKidScale();
  const copy = useRobotCopy();
  const buddyImage = useBuddyImage();
  const compact = useKidViewport().width < 900;
  return (
    <View style={[styles.fill, { backgroundColor: robotColor.skyblue50 }]}>
      {/* 시안(로봇09)대로 동심원 2520에 가운데 동그라미 180을 얹는다. 가운데 그림은 180짜리 원이라 1200으로 키우면 안쪽 동심원 여섯 줄을 덮는다. */}
      <CenteredPattern image="bg-ripple.svg" size={2520}>
        <Image source={{ uri: robotAsset('bg-ripple-center.svg') }} style={{ position: 'absolute', width: k(180), height: k(180) }} />
      </CenteredPattern>
      <TitledColumn title={copy.generatingTitle}>
        <View accessibilityLiveRegion="polite" style={{ alignItems: 'center' }}>
          <View style={{ width: k(589), height: k(589), marginTop: k(70) }}>
            <Image source={{ uri: robotAsset('floor-shadow.svg') }} style={{ position: 'absolute', left: k(191), top: k(444), width: k(208), height: k(78) }} />
            <Image source={{ uri: buddyImage }} style={styles.full} accessibilityLabel={KID_BUDDY_NAME} />
          </View>
          <Text style={[styles.subtitle, kidType(k, 26), { fontSize: Math.max(16, k(26)), lineHeight: Math.max(24, k(39)), marginTop: k(-22), paddingHorizontal: 16 }]}>{`${copy.generatingText}\n${COPY.generatingWait}`}</Text>
          <View style={[styles.rowCenter, styles.wrap, { gap: k(24), marginTop: k(40), flexDirection: compact ? 'column' : 'row' }]}>
            {rows.map(({ label, status }) => {
              const done = status === 'done';
              return (
                <View
                  key={label}
                  accessibilityLabel={`${label} ${done ? '끝' : status === 'doing' ? '하는 중' : '기다리는 중'}`}
                  style={[styles.rowCenter, { height: Math.max(48, k(72)), gap: k(12), paddingLeft: k(28), paddingRight: k(32), borderRadius: k(36), borderWidth: border(3), borderColor: kidColor.purple500, backgroundColor: done ? kidColor.purple500 : kidColor.white, opacity: status === 'todo' ? 0.45 : 1 }]}
                >
                  <KidIcon name={robotIcon(done ? 'icon-step-done' : 'icon-step-doing')} size={k(30)} />
                  <Text style={[styles.extra, kidType(k, 30), { color: done ? kidColor.white : kidColor.purple500 }]}>{label}</Text>
                </View>
              );
            })}
          </View>
        </View>
      </TitledColumn>
    </View>
  );
}


/**
 * 10 로봇 만듦(피그마 「수정화면2: 설계도 리포트」 방법1 스크롤, 2394:2871).
 * 넓은 설계도 종이 한 장(1740×664)에 왼쪽은 로봇 그림·설계자·날짜·도장, 오른쪽은 이름과 설계 내용 세 항목을 둔다.
 * 설계 내용은 종이 안에서만 스크롤한다. 기본 스크롤 막대는 숨기고 시안의 보라 막대와 [아래로] 버튼을 그린다.
 * 글이 넘치지 않으면 막대·버튼·아래 페이드를 그리지 않는다. 끝까지 내리면 [아래로] 버튼과 페이드가 사라진다.
 * 좁은 화면(900 미만)은 종이 안 칸을 세로로 쌓고 화면 전체를 스크롤한다.
 */
export function SheetScreen({ onDone, answers, title, imageUrl, imageMessage, onGenerate, generating, onCheckImage, onDownload, error }: {
  onDone: () => void; answers: string[]; title?: string;
  imageUrl?: string; imageMessage?: string; onGenerate?: () => void; generating?: boolean; onCheckImage?: () => void; onDownload?: () => void; error?: string;
}) {
  const { k, border } = useKidScale();
  const copy = useRobotCopy();
  const { width } = useKidViewport();
  const compact = width < 900;
  const name = title?.trim() || copy.robotName;
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const [view, setView] = useState(0);
  const [content, setContent] = useState(0);
  const [offset, setOffset] = useState(0);
  const overflow = content - view;
  const scrollable = !compact && view > 0 && overflow > 1;
  const atEnd = offset >= overflow - 1;
  const track = Math.max(0, view - k(84));
  const thumb = scrollable ? Math.max(k(48), (track * view) / content) : 0;
  const thumbTop = scrollable ? ((track - thumb) * Math.min(1, offset / overflow)) : 0;
  const items = [0, 1, 2].map(index => (
    <BlueprintItem
      key={index}
      index={index + 1}
      label={index < 2 ? `${copy.questions[index].stepLabel} · ${copy.questions[index].noteQuestion}` : copy.reasonRow}
      answer={answers[index]}
      width={compact ? undefined : k(798)}
    />
  ));
  const picture = (
    <View style={[styles.sheetImage, { width: compact ? '100%' : k(620), aspectRatio: 16 / 9, borderRadius: k(12) }]}>
      {imageUrl ? (
        <Image accessibilityLabel={copy.imageLabel} source={{ uri: imageUrl }} style={styles.full} resizeMode="cover" />
      ) : (
        <Text style={[styles.bold, styles.textCenter, { fontSize: k(22), lineHeight: k(32), color: kidColor.neutral500, paddingHorizontal: k(24) }]}>{imageMessage || copy.imageSlot}</Text>
      )}
    </View>
  );
  const stamp = (
    <View pointerEvents="none" style={[styles.rowCenter, { width: k(106), height: k(106), borderRadius: k(53), borderWidth: border(4), borderColor: robotColor.pink500, transform: [{ rotate: '12deg' }] }]}>
      <Text style={[styles.extra, styles.textCenter, { fontSize: k(21.12), lineHeight: k(24.29), color: robotColor.pink500 }]}>{copy.stamp}</Text>
    </View>
  );
  const fields = (
    <View style={[styles.row, { gap: k(40) }]}>
      <BlueprintField label={COPY.designerRow} value={copy.designer} />
      <BlueprintField label={COPY.dateRow} value={today()} />
    </View>
  );
  const heading = (
    <View>
      <Text style={[styles.extra, { fontSize: k(22), lineHeight: k(33), color: robotColor.skyblue700 }]}>{copy.blueprintBrand}</Text>
      <Text accessibilityRole="header" style={[styles.extra, { fontSize: k(40), lineHeight: k(60) }]}>{name}</Text>
    </View>
  );
  const scrollBy = () => scroller.current?.scrollTo({ y: Math.min(overflow, offset + view * 0.8), animated: true });

  const paper = compact ? (
    <View style={[styles.paper, { width: '100%', padding: 12, borderRadius: 16, boxShadow: '0px 8px 0px #17456338' } as never]}>
      <View style={{ padding: 20, gap: 24, borderRadius: 12, borderWidth: 2, borderColor: robotColor.skyblue700 }}>
        {picture}
        <View style={[styles.between, { alignItems: 'flex-start' }]}>
          {fields}
          {stamp}
        </View>
        {heading}
        <View style={{ gap: 24 }}>{items}</View>
      </View>
    </View>
  ) : (
    <View style={[styles.paper, { width: k(1740), height: k(664), borderRadius: k(24), boxShadow: `0px ${k(8)}px 0px #17456338` } as never]}>
      <View pointerEvents="none" style={{ position: 'absolute', left: k(16), top: k(16), right: k(16), bottom: k(16), borderRadius: k(12), borderWidth: border(3), borderColor: robotColor.skyblue700 }} />
      <View style={{ position: 'absolute', left: k(56), top: k(56) }}>{picture}</View>
      <View style={{ position: 'absolute', left: k(56), top: k(450) }}>{fields}</View>
      <View style={{ position: 'absolute', left: k(548.86), top: k(461.82) }}>{stamp}</View>
      <View style={{ position: 'absolute', left: k(732), top: k(48), bottom: k(56), width: k(936) }}>
        {heading}
        <View style={[styles.row, { flex: 1, minHeight: 0, marginTop: k(24), gap: k(12) }]}>
          <View style={{ width: k(860), height: '100%' }}>
            <ScrollView
              ref={scroller}
              showsVerticalScrollIndicator={false}
              scrollEventThrottle={16}
              onLayout={event => setView(event.nativeEvent.layout.height)}
              onContentSizeChange={(_, height) => setContent(height)}
              onScroll={event => setOffset(event.nativeEvent.contentOffset.y)}
              contentContainerStyle={{ gap: k(36), paddingBottom: k(72) }}
            >
              {items}
            </ScrollView>
            {scrollable && !atEnd ? <BottomFade width={k(860)} /> : null}
          </View>
          {scrollable ? (
            <View style={{ width: k(64), height: '100%', alignItems: 'center' }}>
              <View style={{ width: k(14), height: track, borderRadius: 999, backgroundColor: kidColor.purple100 }}>
                <View style={{ position: 'absolute', left: 0, right: 0, top: thumbTop, height: thumb, borderRadius: 999, backgroundColor: kidColor.purple500 }} />
              </View>
              {atEnd ? null : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="설계 내용 아래로 내리기"
                  onPress={scrollBy}
                  style={({ pressed }) => [styles.rowCenter, { position: 'absolute', bottom: 0, width: k(64), height: k(64), borderRadius: 999, backgroundColor: kidColor.purple500 }, pressed && { opacity: 0.9 }]}
                >
                  <Image source={{ uri: robotAsset('sheet-scroll-down.svg') }} style={{ width: k(32), height: k(32) }} resizeMode="contain" />
                </Pressable>
              )}
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );

  return (
    <View style={[styles.fill, { backgroundColor: robotColor.skyblue100 }]}>
      <ScrollView style={{ flex: 1, minHeight: 0 }} contentContainerStyle={{ flexGrow: 1, alignItems: 'center', paddingTop: compact ? 84 : k(92), paddingHorizontal: 16, paddingBottom: compact ? 16 : k(36) }}>
        <Text accessibilityRole="header" style={[styles.title, kidType(k, 56), { fontSize: Math.max(24, k(56)), lineHeight: Math.max(32, k(84)), marginBottom: compact ? 16 : k(26), paddingHorizontal: compact ? 20 : k(200) }]}>{copy.madeTitle}</Text>
        {paper}
      </ScrollView>
      <View style={{ alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: compact ? 16 : Math.max(16, k(90)) }}>
        {error ? <Text accessibilityLiveRegion="assertive" style={{ fontSize: 16, lineHeight: 24, textAlign: 'center', color: kidColor.neutral900 }}>{error}</Text> : null}
        <View style={[styles.rowCenter, styles.wrap, { gap: compact ? 12 : k(24) }]}>
          {onDownload ? <SheetButton label="PDF로 저장" tone="outline" icon="sheet-download.svg" onPress={onDownload} /> : null}
          {onCheckImage ? <SheetButton label="그림 다시 확인하기" tone="outline" onPress={onCheckImage} /> : null}
          {onGenerate ? <SheetButton label={imageUrl ? '다시 만들기' : '그림 만들기'} tone="orange" disabled={generating} onPress={onGenerate} /> : null}
          <SheetButton label={copy.sheetDone} tone="purple" icon="sheet-done-arrow.svg" iconAfter disabled={generating} onPress={onDone} />
        </View>
      </View>
    </View>
  );
}

/**
 * 12 자격증. 카드는 공통 CredentialCard이고 글은 서버가 로봇을 만들며 발급한 카드(BE 110) 또는 기본 문구다.
 * 사진 자리는 아이 프로필 사진이나 앞 활동에서 찍은 사진이 있으면 그것을, 없으면 사람 아이콘을 보여 준다.
 */
export function CertificateScreen({ credential, photo, footer }: {
  credential: CredentialContent; photo?: ReactNode; footer: ReactNode;
}) {
  const { k } = useKidScale();
  const { width, height } = useKidViewport();
  const buddyImage = useBuddyImage();
  const compact = width < 900;
  return (
    <View style={[styles.fill, { backgroundColor: robotColor.yellow50 }]}>
      <CenteredPattern image="bg-sunburst-yellow.svg" size={4968.56} />
      <TitledColumn title={credential.screenTitle} footer={footer} sideFooter={!compact && height < 500}>
        <View style={{ marginTop: k(47), maxWidth: '100%' }}>
          <CredentialCard content={credential} compact={compact} photo={photo} />
        </View>
        {compact ? <Image source={{ uri: buddyImage }} style={{ marginTop: 24, width: 128, height: 128 }} accessibilityLabel={KID_BUDDY_NAME} /> : null}
      </TitledColumn>
      {/* 2차 시안: 큐돌이 박사가 카드 왼쪽 아래에 겹쳐 선다. */}
      {!compact ? <Image
        pointerEvents="none"
        source={{ uri: buddyImage }}
        style={{ position: 'absolute', left: k(279), top: k(540), width: k(380), height: k(380) }}
        accessibilityLabel={KID_BUDDY_NAME}
      /> : null}
    </View>
  );
}

/** 13 완료 */
export function DoneScreen({ onLibrary, onLeave }: { onLibrary: () => void; onLeave?: () => void }) {
  const exit = useActivityExit();
  const { k } = useKidScale();
  const copy = useRobotCopy();
  return (
    <View style={[styles.fill, { backgroundColor: robotColor.skyblue100 }]}>
      <TitledColumn title={copy.doneTitle} footer={<ActivityDoneButtons current="robot" exitLabel={exit.label} onExit={onLibrary} beforeLeave={onLeave} />}>
        <View style={{ marginTop: k(24), width: k(640), height: k(640) }}>
          <Image
            source={{ uri: robotAsset('floor-shadow.svg') }}
            style={{ position: 'absolute', left: k(176), top: k(436), width: k(287.656), height: k(158.092) }}
          />
          <Image source={{ uri: robotAsset('qdori-cheer.png') }} style={styles.full} accessibilityLabel={KID_BUDDY_NAME} />
        </View>
        {/* 시안에서 글이 그림 아래쪽 빈 곳에 겹쳐 있다. */}
        <Text style={[styles.subtitle, kidType(k, 26), { fontSize: Math.max(16, k(26)), lineHeight: Math.max(24, k(39)), marginTop: k(-35), paddingHorizontal: 16 }]}>{copy.doneText}</Text>
      </TitledColumn>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  column: { flexGrow: 1, alignItems: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  spacer: { flex: 1 },
  full: { width: '100%', height: '100%' },
  abs: { position: 'absolute', left: 0, top: 0 },
  shrink: { flexShrink: 1 },
  wrap: { flexWrap: 'wrap' },
  white: { color: kidColor.white },
  textCenter: { textAlign: 'center' },
  bottom: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  corner: { position: 'absolute', alignItems: 'flex-start' },
  rowCenter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontWeight: '800', textAlign: 'center', color: kidColor.neutral900 },
  subtitle: { fontWeight: '700', textAlign: 'center', color: kidColor.neutral900 },
  bold: { fontWeight: '700', color: kidColor.neutral900 },
  extra: { fontWeight: '800', color: kidColor.neutral900 },

  cards: { width: '100%', flexDirection: 'row', justifyContent: 'center', alignItems: 'stretch' },
  card: { flex: 1 },
  cardImage: { width: '100%', aspectRatio: 493 / 260 },
  cardTitle: { fontWeight: '800', color: kidColor.neutral900 },
  cardDesc: { fontWeight: '700', color: kidColor.neutral700 },

  compactLab: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 120, paddingBottom: 32, paddingHorizontal: 20, gap: 24 },
  compactLabCard: { width: '100%', maxWidth: 640, alignItems: 'center', padding: 24, gap: 12 },
  compactLabTag: { position: 'absolute', top: -16, left: 20 },
  labCard: { maxWidth: '100%', backgroundColor: kidColor.white, borderColor: kidColor.purple500 },
  labHeading: { fontWeight: '700', textAlign: 'center', color: kidColor.purple500 },
  labText: { flex: 1, fontWeight: '800', color: kidColor.neutral900 },

  row: { flexDirection: 'row' },
  paper: { backgroundColor: kidColor.ivory },
  webTitle: { fontWeight: '700', textAlign: 'center', color: kidColor.neutral900 },
  sheetBody: { flexDirection: 'row', alignItems: 'flex-start', maxWidth: '100%' },
  sheetImage: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: kidColor.white, borderStyle: 'dashed' },

});
