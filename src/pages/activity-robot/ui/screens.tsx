import { useState, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { CredentialContent } from '@/entities/credential';
import { useActivityExit } from '@/features/reading-flow';
import { KID_BUDDY_NAME, KidChoiceButton, KidCtaButton, KidIcon, KidPillButton, kidColor, kidModalSurface, useKidScale, useKidViewport } from '@/shared/ui';
import { CredentialCard } from '@/widgets/credential';

import type { PickCopy } from '@/entities/story-activity';

import type { GeneratingRow } from '../model/flow';
import { COPY, pickActivities, robotArt, type ActivityId } from '../model/script';
import { sheetFit } from '../model/sheet-fit';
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

/** 종이 위에 붙인 노란 마스킹 테이프 */
function Tape({ left, top, rotate }: { left: number; top: number; rotate: number }) {
  const { k } = useKidScale();
  return <View pointerEvents="none" style={{ position: 'absolute', left: k(left), top: k(top), width: k(117), height: k(34.2), backgroundColor: robotColor.tape, transform: [{ rotate: `${rotate}deg` }] }} />;
}

/** 설계도 번호 줄(생김새 · 하는 일). 웹 시안 TR-03C: 번호 37.8, 질문 17/26, 답 26/36. */
function BlueprintItem({ index, label, answer }: { index: number; label: string; answer: string }) {
  const { k } = useKidScale();
  return (
    <View style={[styles.row, { gap: k(8), alignItems: 'flex-start' }]}>
      <View style={[styles.rowCenter, { width: k(37.8), height: k(37.8), borderRadius: k(18.9), backgroundColor: robotColor.skyblue400 }]}>
        <Text style={[styles.bold, styles.white, { fontSize: k(20), lineHeight: k(30) }]}>{index}</Text>
      </View>
      <View style={[styles.shrink, { gap: k(4) }]}>
        <Text style={[styles.bold, { fontSize: k(17), lineHeight: k(26), color: kidColor.neutral500 }]}>{label}</Text>
        <Text style={[styles.extra, { fontSize: k(26), lineHeight: k(36) }]}>{answer || ' '}</Text>
      </View>
    </View>
  );
}

/** 표제란 한 줄(만든 이유 · 설계자 · 날짜). 항목 칸 135, 선 2.7. */
function BlueprintRow({ label, value, size, last }: { label: string; value: string; size: number; last?: boolean }) {
  const { k } = useKidScale();
  const line = Math.max(1, k(2.7));
  return (
    <View style={[styles.row, last ? null : { borderBottomWidth: line, borderColor: robotColor.skyblue600 }]}>
      <View style={{ width: k(135), justifyContent: 'center', paddingLeft: k(16), paddingVertical: k(8), backgroundColor: robotColor.skyblue100, borderRightWidth: line, borderColor: robotColor.skyblue600 }}>
        <Text style={[styles.bold, { fontSize: k(17), lineHeight: k(26), color: robotColor.skyblue600 }]}>{label}</Text>
      </View>
      <View style={{ flex: 1, minWidth: 0, justifyContent: 'center', paddingHorizontal: k(16), paddingVertical: k(8) }}>
        <Text style={[styles.bold, { fontSize: k(size), lineHeight: k(size + 10) }]}>{value}</Text>
      </View>
    </View>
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
      <CenteredPattern image="bg-ripple.svg" size={2400}>
        <Image source={{ uri: robotAsset('bg-ripple-center.svg') }} style={{ position: 'absolute', width: k(1200), height: k(1200) }} />
      </CenteredPattern>
      <TitledColumn title={copy.generatingTitle}>
        <View accessibilityLiveRegion="polite" style={{ alignItems: 'center' }}>
          <View style={{ width: k(589), height: k(589), marginTop: k(70) }}>
            <Image source={{ uri: robotAsset('floor-shadow.svg') }} style={{ position: 'absolute', left: k(191), top: k(444), width: k(208), height: k(78) }} />
            <Image source={{ uri: buddyImage }} style={styles.full} accessibilityLabel={KID_BUDDY_NAME} />
          </View>
          <Text style={[styles.subtitle, kidType(k, 26), { fontSize: Math.max(16, k(26)), lineHeight: Math.max(24, k(39)), marginTop: k(-22), paddingHorizontal: 16 }]}>{copy.generatingText}</Text>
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
 * 10 로봇 만듦(웹 시안 TR-03C). 책상 위에 로봇 그림 종이와 설계도 종이를 붙여 둔다. 그림과 이름은 서버가 만든 작품이다.
 * 제목은 상단 바와 같은 줄(y86.4), 버튼은 아래에서 69.2 떨어진 알약 버튼이다.
 */
export function SheetScreen({ onRead, onDone, answers, title, imageUrl, imageMessage, onGenerate, generating, onCheckImage, onDownload, readLabel, error }: {
  onRead?: () => void; onDone: () => void; answers: string[]; title?: string;
  imageUrl?: string; imageMessage?: string; onGenerate?: () => void; generating?: boolean; onCheckImage?: () => void; readLabel?: string; onDownload?: () => void; error?: string;
}) {
  const { k, border } = useKidScale();
  const copy = useRobotCopy();
  const { width } = useKidViewport();
  const compact = width < 900;
  const [natural, setNatural] = useState(0);
  const [available, setAvailable] = useState(0);
  const fit = sheetFit(natural, available, compact);
  const name = title?.trim() || copy.robotName;
  const paperShadow = { shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 0, shadowOffset: { width: 0, height: k(7.92) } };
  const pictureAux = [
    onGenerate ? <KidChoiceButton key="generate" label={imageUrl ? '그림 다시 만들기' : '그림 만들기'} icon={robotIcon('icon-bg-redo')} tone="white" disabled={generating} onPress={onGenerate} /> : null,
    onCheckImage ? <KidChoiceButton key="check" label="그림 다시 확인하기" icon={robotIcon('icon-bg-look')} tone="white" onPress={onCheckImage} /> : null,
  ].filter(Boolean);
  const downloadButton = onDownload ? <KidChoiceButton key="download" label="PDF로 저장 / 인쇄" icon={robotIcon('icon-bg-download')} tone="white" onPress={onDownload} /> : null;
  const aux = downloadButton ? [...pictureAux, downloadButton] : pictureAux;
  return (
    <View style={[styles.fill, { backgroundColor: robotColor.skyblue100, paddingTop: compact ? 84 : k(86.4) }]}>
      <CoverBackground image="bg-desk.png" />
      <Text accessibilityRole="header" style={[styles.webTitle, { fontSize: Math.max(24, k(52)), lineHeight: Math.max(32, k(64)), paddingHorizontal: compact ? 20 : k(200) }]}>{copy.madeTitle}</Text>
      <ScrollView onLayout={event => setAvailable(event.nativeEvent.layout.height)} style={{ flex: 1, minHeight: 0 }}
        contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 }}>
        {/* 실제 남은 높이에 종이만 맞춘다. 버튼은 축소하지 않고 스크롤 밖에 둔다. 긴 글과 세로 화면은 스크롤로 끝까지 읽는다. */}
        <View style={fit < 1 ? { height: natural * fit, width: '100%', overflow: 'hidden' } : { width: '100%' }}>
        <View onLayout={event => { if (!compact) setNatural(event.nativeEvent.layout.height); }}
          style={[{ alignItems: 'center', paddingTop: k(40), paddingBottom: 16 }, fit < 1 ? { flexShrink: 0, transform: [{ translateY: -natural * (1 - fit) / 2 }, { scale: fit }] } : null]}>
        <View style={[styles.sheetBody, { gap: compact ? 32 : k(190), flexDirection: compact ? 'column' : 'row', alignItems: 'center' }]}>
          {/* 로봇 그림 종이 */}
          <View style={{ transform: [{ rotate: '2deg' }] }}>
            <View style={[styles.paper, paperShadow, { width: k(552), maxWidth: '100%', alignItems: 'center', gap: k(16), paddingTop: k(24), paddingHorizontal: k(24), paddingBottom: k(20), borderRadius: k(16) }]}>
              <View style={[styles.sheetImage, { width: '100%', height: k(450), borderRadius: k(32), borderWidth: border(3), borderColor: robotColor.skyblue300 }]}>
                {imageUrl ? (
                  <Image accessibilityLabel={copy.imageLabel} source={{ uri: imageUrl }} style={styles.full} resizeMode="contain" />
                ) : (
                  <Text style={[styles.bold, styles.textCenter, { fontSize: k(22), lineHeight: k(32), color: kidColor.neutral500, paddingHorizontal: k(24) }]}>{imageMessage || copy.imageSlot}</Text>
                )}
              </View>
              <Text style={[styles.extra, styles.textCenter, { fontSize: k(26), lineHeight: k(36) }]}>{name}</Text>
            </View>
            <Tape left={67} top={-27} rotate={8} />
            <Tape left={349} top={-29} rotate={-6} />
          </View>
          {/* 설계도 종이 */}
          <View style={{ marginTop: compact ? 0 : k(-40) }}>
            <View style={[styles.paper, paperShadow, { width: k(579.6), maxWidth: '100%', padding: k(18.9), borderRadius: k(16) }]}>
              <View style={{ minHeight: k(560.7), paddingTop: k(25.8), paddingHorizontal: k(34.8), paddingBottom: k(36), borderRadius: k(4), borderWidth: border(3), borderColor: robotColor.skyblue700 }}>
                <View style={{ gap: k(4) }}>
                  <Text style={[styles.bold, { fontSize: k(17), lineHeight: k(26), color: robotColor.skyblue700 }]}>{copy.blueprintBrand}</Text>
                  <Text accessibilityRole="header" style={[styles.bold, { fontSize: k(44), lineHeight: k(56), color: kidColor.neutral900 }]}>{name}</Text>
                </View>
                <View style={{ gap: k(28), marginTop: k(24) }}>
                  <BlueprintItem index={1} label={`${copy.questions[0].stepLabel} · ${copy.questions[0].noteQuestion}`} answer={answers[0]} />
                  <BlueprintItem index={2} label={`${copy.questions[1].stepLabel} · ${copy.questions[1].noteQuestion}`} answer={answers[1]} />
                </View>
                <View style={{ marginTop: k(28), overflow: 'hidden', backgroundColor: robotColor.neutral50, borderRadius: k(16), borderWidth: border(3), borderColor: robotColor.skyblue600 }}>
                  <BlueprintRow label={copy.reasonRow} value={answers[2]} size={22} />
                  <BlueprintRow label={COPY.designerRow} value={copy.designer} size={20} />
                  <BlueprintRow label={COPY.dateRow} value={today()} size={20} last />
                </View>
              </View>
              <View pointerEvents="none" style={[styles.rowCenter, { position: 'absolute', right: k(27), bottom: k(27), width: k(95.4), height: k(95.4), borderRadius: k(47.7), borderWidth: border(4), borderColor: robotColor.pink600, transform: [{ rotate: '12deg' }] }]}>
                <Text style={[styles.bold, styles.textCenter, { fontSize: k(20), lineHeight: k(30), color: robotColor.pink600 }]}>{copy.stamp}</Text>
              </View>
            </View>
            <Tape left={253} top={-28} rotate={-3} />
          </View>
        </View>
        </View>
        </View>
      </ScrollView>
      <View style={{ alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 12, paddingBottom: compact ? 16 : Math.max(16, k(69.2)) }}>
        {error ? <Text accessibilityLiveRegion="assertive" style={{ fontSize: 16, lineHeight: 24, textAlign: 'center', color: kidColor.neutral900 }}>{error}</Text> : null}
        {aux.length ? <View style={[styles.rowCenter, styles.wrap, { gap: 12 }]}>{aux}</View> : null}
        <View style={[styles.rowCenter, styles.wrap, { gap: compact ? 12 : k(16) }]}>
          {onRead ? <KidPillButton label={readLabel ?? COPY.sheetRead} tone="orange" onPress={onRead} /> : null}
          <KidPillButton label={copy.sheetDone} tone="purple" arrow disabled={generating} onPress={onDone} />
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
export function DoneScreen({ onLibrary }: { onLibrary: () => void }) {
  const exit = useActivityExit();
  const { k } = useKidScale();
  const copy = useRobotCopy();
  return (
    <View style={[styles.fill, { backgroundColor: robotColor.skyblue100 }]}>
      <TitledColumn title={copy.doneTitle} footer={<KidCtaButton label={exit.label} onPress={onLibrary} />}>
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
