import type { ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { KID_BUDDY_NAME, KidCtaButton, KidIcon, kidColor, useKidScale } from '@/shared/ui';

import { ACTIVITIES, BUILD_PROGRESS, COPY, type ActivityId } from '../model/script';
import { CenteredPattern, CoverBackground, LabTag, PillButton } from './parts';
import { hardShadow, kidType, robotAsset, robotColor, robotIcon } from './tokens';

/** 제목(위 92)과 아래 버튼(아래 90) 사이에 내용을 세로로 쌓는 틀 */
function TitledColumn({ title, children, footer }: { title: string; children: ReactNode; footer?: ReactNode }) {
  const { k } = useKidScale();
  return (
    <View style={[styles.column, { paddingTop: k(92), paddingBottom: k(90) }]}>
      <Text accessibilityRole="header" style={[styles.title, kidType(k, 56), { paddingHorizontal: k(200) }]}>
        {title}
      </Text>
      {children}
      <View style={[styles.spacer, { minHeight: k(16) }]} />
      {footer}
    </View>
  );
}

/** 01 활동 고르기. 로봇 카드가 골라진 채로 시작한다. */
export function PickScreen({ selected, onSelect, onStart }: { selected: ActivityId; onSelect: (id: ActivityId) => void; onStart: () => void }) {
  const { k, border } = useKidScale();
  return (
    <View style={[styles.fill, { backgroundColor: robotColor.skyblue100 }]}>
      <TitledColumn title={COPY.pickTitle} footer={<KidCtaButton label={COPY.start} onPress={onStart} />}>
        <Text style={[styles.subtitle, kidType(k, 26), { marginTop: k(8) }]}>{COPY.pickSubtitle}</Text>
        <View style={[styles.cards, { marginTop: k(40), paddingHorizontal: k(90), gap: k(41) }]}>
          {ACTIVITIES.map((activity) => {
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
}: {
  heading: string;
  text: string;
  textSize: number;
  tag?: string;
  cta?: ReactNode;
  children?: ReactNode;
}) {
  const { k, border } = useKidScale();
  return (
    <View style={[styles.fill, { backgroundColor: robotColor.skyblue50 }]}>
      <CoverBackground image="bg-room.png" blur={2.5} />
      <View style={[styles.center, { paddingTop: k(cta ? 118 : 147), paddingBottom: cta ? k(200) : k(90), paddingHorizontal: k(90), gap: k(68) }]}>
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
              source={{ uri: robotAsset('qdori-scholar.png') }}
              style={{ width: k(240), height: k(240) }}
              accessibilityLabel={KID_BUDDY_NAME}
            />
            <Text style={[styles.labText, kidType(k, textSize)]}>{text}</Text>
          </View>
          {tag ? (
            <View style={{ position: 'absolute', left: k(44) - border(6), top: k(-40) - border(6) }}>
              <LabTag label={tag} />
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

/** 09 만드는 중. 진행 표시는 시안의 한 장면(둘 끝남, 하나 하는 중)을 그대로 보여 준다. */
export function BuildingScreen() {
  const { k, border } = useKidScale();
  return (
    <View style={[styles.fill, { backgroundColor: robotColor.skyblue50 }]}>
      <CenteredPattern image="bg-ripple.svg" size={2520}>
        <Image source={{ uri: robotAsset('bg-ripple-center.svg') }} style={{ width: k(180), height: k(180) }} />
      </CenteredPattern>
      <TitledColumn title={COPY.buildingTitle}>
        <View style={{ marginTop: k(48.5), width: k(589), height: k(589) }}>
          <Image
            source={{ uri: robotAsset('floor-shadow.svg') }}
            style={{ position: 'absolute', left: k(150.5), top: k(425.5), width: k(287.656), height: k(158.092) }}
          />
          <Image source={{ uri: robotAsset('qdori-scholar.png') }} style={styles.full} accessibilityLabel={KID_BUDDY_NAME} />
        </View>
        <Text style={[styles.subtitle, kidType(k, 26), { paddingHorizontal: k(90) }]}>{COPY.buildingText}</Text>
        <View style={[styles.rowCenter, styles.wrap, { marginTop: k(50), gap: k(24) }]}>
          {BUILD_PROGRESS.map((item) => (
            <View
              key={item.label}
              style={[
                styles.rowCenter,
                {
                  height: k(72),
                  gap: k(12),
                  paddingLeft: k(28),
                  paddingRight: k(32),
                  borderRadius: k(36),
                  borderWidth: border(3),
                  borderColor: kidColor.purple500,
                  backgroundColor: item.done ? kidColor.purple500 : kidColor.white,
                },
              ]}
            >
              <KidIcon name={robotIcon(item.done ? 'icon-progress-done' : 'icon-progress-doing')} size={k(30)} />
              <Text style={[styles.bold, kidType(k, 30), { color: item.done ? kidColor.white : kidColor.purple500 }]}>{item.label}</Text>
            </View>
          ))}
        </View>
      </TitledColumn>
    </View>
  );
}

function SheetBox({ label, quote, color, labelColor }: { label: string; quote: string; color: string; labelColor: string }) {
  const { k } = useKidScale();
  return (
    <View style={{ gap: k(6), paddingHorizontal: k(20), paddingVertical: k(16), borderRadius: k(12), backgroundColor: color }}>
      <Text style={[styles.extra, kidType(k, 20), { color: labelColor }]}>{label}</Text>
      <Text style={[styles.extra, kidType(k, 26)]}>{quote}</Text>
    </View>
  );
}

/** 10 활동지. 로봇 그림 자리는 시안의 자리 표시 그림을 쓴다. */
export function SheetScreen({ onRead, onDone }: { onRead: () => void; onDone: () => void }) {
  const { k, border } = useKidScale();
  const small = [styles.bold, kidType(k, 22)];
  return (
    <View style={[styles.fill, { backgroundColor: kidColor.ivory }]}>
      <CenteredPattern image="bg-sunburst.svg" size={4968.56} />
      <View style={[styles.column, { paddingTop: k(90), paddingBottom: k(90) }]}>
        <View
          style={[
            styles.sheet,
            hardShadow(k),
            {
              width: k(1320),
              gap: k(8),
              paddingTop: k(26),
              paddingBottom: k(28),
              paddingHorizontal: k(44),
              borderRadius: k(24),
              borderWidth: border(6),
            },
          ]}
        >
          <View style={styles.between}>
            <Text style={[styles.extra, kidType(k, 22), { color: kidColor.purple500 }]}>{COPY.sheetBrand}</Text>
            <Text style={[small, { color: kidColor.neutral500 }]}>{COPY.sheetIssue}</Text>
          </View>
          <Text accessibilityRole="header" style={[styles.extra, styles.textCenter, kidType(k, 64, 1.3)]}>
            {COPY.sheetTitle}
          </Text>
          <Text style={[small, styles.textCenter, { color: kidColor.neutral500 }]}>{COPY.sheetSubtitle}</Text>
          <View style={{ height: k(4), backgroundColor: kidColor.neutral900 }} />
          <View style={styles.between}>
            <Text style={[small, { color: kidColor.neutral800 }]}>{COPY.sheetQuote}</Text>
            <Text style={[small, { color: kidColor.neutral800 }]}>{COPY.sheetDesigner}</Text>
          </View>
          <View style={{ height: k(2), backgroundColor: kidColor.neutral900 }} />

          <View style={[styles.sheetBody, { gap: k(40), marginTop: k(4) }]}>
            <View style={{ width: k(600), gap: k(12) }}>
              <View style={[styles.between, styles.band, { paddingHorizontal: k(16), paddingVertical: k(6) }]}>
                <Text style={[styles.extra, kidType(k, 22), styles.white]}>{COPY.sheetNameBand}</Text>
                <Text style={[styles.extra, kidType(k, 22), styles.white]}>{COPY.sheetNumberBand}</Text>
              </View>
              <Text style={[styles.extra, kidType(k, 44, 1.3)]}>{COPY.sheetRobotName}</Text>
              <View style={[styles.sheetImage, { height: k(210), borderRadius: k(12) }]}>
                <Image source={{ uri: robotAsset('robot-sheet.svg') }} style={{ width: k(224), height: k(168) }} />
              </View>
              <Text style={[styles.bold, kidType(k, 18), { color: kidColor.neutral500 }]}>{COPY.sheetCaption}</Text>
            </View>
            <View style={[styles.sheetRight, { gap: k(12) }]}>
              <Text style={[styles.extra, kidType(k, 22), { color: kidColor.purple500 }]}>{COPY.sheetIntroLabel}</Text>
              <Text style={[styles.bold, kidType(k, 25, 1.65), { color: kidColor.neutral900 }]}>{COPY.sheetIntroText}</Text>
              <SheetBox label={COPY.sheetJobLabel} quote={COPY.sheetJobQuote} color={kidColor.purple100} labelColor={kidColor.purple500} />
              <SheetBox
                label={COPY.sheetReasonLabel}
                quote={COPY.sheetReasonQuote}
                color={kidColor.orange100}
                labelColor={robotColor.yellow800}
              />
            </View>
          </View>
        </View>
        <View style={[styles.spacer, { minHeight: k(16) }]} />
        <View style={[styles.rowCenter, styles.wrap, { gap: k(24) }]}>
          <KidCtaButton label={COPY.sheetRead} tone="orange" onPress={onRead} />
          <KidCtaButton label={COPY.sheetDone} onPress={onDone} />
        </View>
      </View>
    </View>
  );
}

/** 12 자격증. 사진 자리는 시안처럼 비워 둔다(사람 아이콘). */
export function CertificateScreen({ fields, onReceive }: { fields: Array<{ label: string; value: string }>; onReceive: () => void }) {
  const { k, border } = useKidScale();
  return (
    <View style={[styles.fill, { backgroundColor: robotColor.yellow50 }]}>
      <CenteredPattern image="bg-sunburst-yellow.svg" size={4968.56} />
      <TitledColumn title={COPY.certTitle} footer={<KidCtaButton label={COPY.certReceive} onPress={onReceive} />}>
        <View style={[styles.cert, hardShadow(k), { marginTop: k(47), width: k(900), borderRadius: k(36), borderWidth: border(6) }]}>
          {/* 그림자가 잘리지 않게 안쪽 상자에서만 둥근 모서리로 자른다. */}
          <View style={[styles.certClip, { borderRadius: k(36) - border(6) }]}>
            <View style={[styles.between, styles.certHead, { paddingHorizontal: k(50), paddingVertical: k(22) }]}>
              <View style={styles.shrink}>
                <Text style={[styles.bold, kidType(k, 26), { color: robotColor.neutral50 }]}>{COPY.sheetBrand}</Text>
                <Text style={[styles.extra, kidType(k, 44), styles.white]}>{COPY.certName}</Text>
              </View>
              <KidIcon name={robotIcon('icon-robot')} size={k(64)} />
            </View>
            <View style={[styles.certBody, { gap: k(50), paddingHorizontal: k(50), paddingVertical: k(32) }]}>
              <View style={[styles.photo, { width: k(220), height: k(270), borderRadius: k(24), borderWidth: border(3) }]}>
                <KidIcon name={robotIcon('icon-person')} size={k(120)} />
              </View>
              <View style={[styles.shrink, { gap: k(16) }]}>
                {fields.map((field) => (
                  <View key={field.label}>
                    <Text style={[styles.bold, kidType(k, 26), { color: kidColor.neutral500 }]}>{field.label}</Text>
                    <Text style={[styles.extra, kidType(k, 32)]}>{field.value}</Text>
                  </View>
                ))}
              </View>
            </View>
            {/* 도장은 12도 기울어 있다. 시안 좌표는 기울인 뒤의 바깥 상자(201.63) 기준이라 원(170) 자리로 옮겼다. */}
            <View
              pointerEvents="none"
              style={[styles.stamp, { left: k(684 + 15.815) - border(6), top: k(309.66 + 15.815) - border(6), width: k(170), height: k(170) }]}
            >
              <Image source={{ uri: robotAsset('stamp-outer.svg') }} style={[styles.abs, { width: k(170), height: k(170) }]} />
              <Image
                source={{ uri: robotAsset('stamp-inner.svg') }}
                style={[styles.abs, { left: k(12), top: k(12), width: k(146), height: k(146) }]}
              />
              <Text style={[styles.extra, kidType(k, 52), { color: robotColor.pink500 }]}>{COPY.certStamp}</Text>
            </View>
          </View>
        </View>
      </TitledColumn>
      <Image
        source={{ uri: robotAsset('qdori-cheer.png') }}
        style={{ position: 'absolute', right: k(90), bottom: k(140), width: k(380), height: k(380) }}
        accessibilityLabel={KID_BUDDY_NAME}
      />
    </View>
  );
}

/** 13 완료 */
export function DoneScreen({ onLibrary }: { onLibrary: () => void }) {
  const { k } = useKidScale();
  return (
    <View style={[styles.fill, { backgroundColor: robotColor.pink100 }]}>
      <CoverBackground image="bg-done.png" />
      <TitledColumn title={COPY.doneTitle} footer={<KidCtaButton label={COPY.toLibraryCta} onPress={onLibrary} />}>
        <View style={{ marginTop: k(24), width: k(640), height: k(640) }}>
          <Image
            source={{ uri: robotAsset('floor-shadow.svg') }}
            style={{ position: 'absolute', left: k(176), top: k(436), width: k(287.656), height: k(158.092) }}
          />
          <Image source={{ uri: robotAsset('qdori-cheer.png') }} style={styles.full} accessibilityLabel={KID_BUDDY_NAME} />
        </View>
        {/* 시안에서 글이 그림 아래쪽 빈 곳에 겹쳐 있다. */}
        <Text style={[styles.subtitle, kidType(k, 26), { marginTop: k(-35), paddingHorizontal: k(90) }]}>{COPY.doneText}</Text>
      </TitledColumn>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  column: { flex: 1, alignItems: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  spacer: { flex: 1 },
  full: { width: '100%', height: '100%' },
  abs: { position: 'absolute', left: 0, top: 0 },
  shrink: { flexShrink: 1 },
  wrap: { flexWrap: 'wrap' },
  white: { color: kidColor.white },
  textCenter: { textAlign: 'center' },
  bottom: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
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

  labCard: { maxWidth: '100%', backgroundColor: kidColor.white, borderColor: kidColor.purple500 },
  labHeading: { fontWeight: '700', textAlign: 'center', color: kidColor.purple500 },
  labText: { flex: 1, fontWeight: '800', color: kidColor.neutral900 },

  sheet: { maxWidth: '100%', backgroundColor: robotColor.yellow50, borderColor: kidColor.orange100 },
  sheetBody: { flexDirection: 'row', alignItems: 'flex-start' },
  sheetRight: { flex: 1, minWidth: 0 },
  sheetImage: { alignItems: 'center', justifyContent: 'center', backgroundColor: kidColor.purple50 },
  band: { backgroundColor: kidColor.purple500 },

  cert: { maxWidth: '100%', backgroundColor: kidColor.white, borderColor: kidColor.neutral700 },
  certClip: { overflow: 'hidden' },
  certHead: { backgroundColor: kidColor.neutral700 },
  certBody: { flexDirection: 'row', alignItems: 'center' },
  photo: { alignItems: 'center', justifyContent: 'center', backgroundColor: robotColor.neutral50, borderColor: kidColor.neutral200 },
  stamp: { position: 'absolute', alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-12deg' }] },
});
