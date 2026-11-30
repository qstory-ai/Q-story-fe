import { Image, StyleSheet, Text, View } from 'react-native';

import { KID_BUDDY_NAME, KidCtaButton, KidIcon, kidAsset, kidColor, useKidScale } from '@/shared/ui';

import { PRESS_BRAND, doneScript, paperScript, reporterArt, writingScript } from '../model/script';
import { CroppedArt, PatternBackdrop, PhotoBackdrop, ReporterShell, SunburstBackdrop, hardShadow, kidText, reporterColor } from './reporter-parts';

/**
 * 기사 쪽 화면 세 장(피그마 독서 후 13 기사 만드는 중 1193:3468 · 독서 후 14 신문 1193:3512 · 독서 후 15 완료 1193:3567).
 */

type Chrome = { onHome: () => void; onPause?: () => void };

/** 큐돌이 그림과 바닥 그림자. shadow는 그림 칸 안에서 그림자 타원(207.656×78.092)이 놓이는 자리다. */
function BuddyFigure({ uri, size, shadow, lift = 0 }: { uri: string; size: number; shadow: { left: number; top: number }; lift?: number }) {
  const { k } = useKidScale();
  return (
    <View style={{ width: k(size), height: k(size), marginVertical: -k(lift) }}>
      {/* 내려받은 그림자 SVG는 흐림 여백 40씩을 포함한 크기다. */}
      <Image
        source={{ uri: kidAsset('activity-reporter/shadow-ellipse.svg') }}
        style={{ position: 'absolute', left: k(shadow.left - 40), top: k(shadow.top - 40), width: k(287.656), height: k(158.092) }}
      />
      <Image source={{ uri }} accessibilityLabel={KID_BUDDY_NAME} resizeMode="contain" style={{ width: k(size), height: k(size) }} />
    </View>
  );
}

export function WritingScreen({ done, ...chrome }: Chrome & { done: number }) {
  const { k, border } = useKidScale();
  return (
    <ReporterShell
      label={writingScript.title}
      background={reporterColor.blue50}
      backdrop={<PatternBackdrop name="bg-ripple" width={2520} height={2520} />}
      title={writingScript.title}
      footerBottom={116}
      footer={
        <View style={[styles.footer, { gap: k(40) }]}>
          <Text style={[kidText(k, 26, '700'), styles.centerText]}>{writingScript.guide}</Text>
          <View style={[styles.row, styles.wrap, { gap: k(24) }]}>
            {writingScript.steps.map((step, index) => {
              const finished = index < done;
              return (
                <View
                  key={step}
                  accessibilityLabel={`${step} ${finished ? '완료' : '하는 중'}`}
                  style={[
                    styles.row,
                    {
                      height: k(72),
                      borderRadius: 999,
                      borderWidth: border(3),
                      borderColor: kidColor.purple500,
                      backgroundColor: finished ? kidColor.purple500 : kidColor.white,
                      paddingLeft: k(28) - border(3),
                      paddingRight: k(32) - border(3),
                      gap: k(10),
                    },
                    // 아직 차례가 오지 않은 단계는 흐리게 둔다.
                    index > done ? styles.waiting : null,
                  ]}
                >
                  <KidIcon name={`activity-reporter/${finished ? 'icon-step-done' : 'icon-step-doing'}`} size={k(30)} />
                  <Text style={kidText(k, 30, '700', finished ? kidColor.white : kidColor.purple500)}>{step}</Text>
                </View>
              );
            })}
          </View>
        </View>
      }
      {...chrome}
    >
      <BuddyFigure uri={kidAsset(reporterArt.buddyReporter)} size={589} shadow={{ left: 189, top: 465.5 }} />
    </ReporterShell>
  );
}

function QuoteBox({ label, quote, background, labelColor }: { label: string; quote: string; background: string; labelColor: string }) {
  const { k } = useKidScale();
  return (
    <View style={{ minHeight: k(138), borderRadius: k(16), backgroundColor: background, paddingHorizontal: k(20), paddingVertical: k(16), gap: k(6) }}>
      <Text style={kidText(k, 20, '800', labelColor)}>{label}</Text>
      <Text style={kidText(k, 26, '800')}>{quote}</Text>
    </View>
  );
}

export function NewspaperScreen({ onRead, onDone, ...chrome }: Chrome & { onRead: () => void; onDone: () => void }) {
  const { k, border } = useKidScale();
  const line = border(6);
  const small = kidText(k, 22, '700', kidColor.neutral800);
  return (
    <ReporterShell
      label={paperScript.masthead}
      background={kidColor.ivory}
      backdrop={<SunburstBackdrop pink />}
      footer={
        <View style={[styles.row, styles.wrap, { gap: k(48) }]}>
          <KidCtaButton tone="orange" label={paperScript.read} onPress={onRead} />
          <KidCtaButton label={paperScript.done} onPress={onDone} />
        </View>
      }
      {...chrome}
    >
      <View style={[styles.paperSlot, { paddingTop: k(90) }]}>
        <View
          style={[
            styles.paper,
            {
              width: k(1320),
              borderWidth: line,
              borderRadius: k(24),
              paddingTop: k(26) - line,
              paddingBottom: k(28) - line,
              paddingHorizontal: k(44) - line,
              gap: k(8),
            },
            hardShadow(k),
          ]}
        >
          <View style={styles.between}>
            <Text style={kidText(k, 22, '800', kidColor.purple500)}>{PRESS_BRAND}</Text>
            <Text style={kidText(k, 22, '700', kidColor.neutral500)}>{paperScript.edition}</Text>
          </View>
          <Text accessibilityRole="header" style={[kidText(k, 64, '800', kidColor.neutral900, 1.3), styles.centerText]}>
            {paperScript.masthead}
          </Text>
          <View style={{ height: k(4), backgroundColor: kidColor.neutral900 }} />
          <View style={styles.between}>
            <Text style={small}>{paperScript.storyTitle}</Text>
            <Text style={small}>{paperScript.byline}</Text>
          </View>
          <View style={{ height: k(2), backgroundColor: kidColor.neutral900 }} />
          <View style={[styles.columns, { gap: k(40) }]}>
            <View style={{ width: k(600), gap: k(12) }}>
              <View style={[styles.between, { backgroundColor: kidColor.purple500, paddingHorizontal: k(16), paddingVertical: k(6) }]}>
                <Text style={kidText(k, 22, '800', kidColor.white)}>{paperScript.bandLeft}</Text>
                <Text style={kidText(k, 22, '800', kidColor.white)}>{paperScript.bandRight}</Text>
              </View>
              <Text style={kidText(k, 44, '800', kidColor.neutral900, 1.3)}>{paperScript.headline}</Text>
              <CroppedArt uri={kidAsset(reporterArt.newsPhoto)} width={600} height={210} radius={12} crop={paperScript.photoCrop} label={paperScript.caption} />
              <Text style={kidText(k, 18, '700', kidColor.neutral500)}>{paperScript.caption}</Text>
            </View>
            <View style={[styles.grow, { gap: k(12) }]}>
              <Text style={kidText(k, 25, '700', kidColor.neutral900, 1.65)}>{paperScript.body}</Text>
              <QuoteBox label={paperScript.questionLabel} quote={paperScript.question} background={kidColor.purple100} labelColor={kidColor.purple500} />
              <QuoteBox label={paperScript.thoughtLabel} quote={paperScript.thought} background={kidColor.orange100} labelColor={reporterColor.yellow800} />
            </View>
          </View>
        </View>
      </View>
    </ReporterShell>
  );
}

export function DoneScreen({ onBack, ...chrome }: Chrome & { onBack: () => void }) {
  const { k } = useKidScale();
  return (
    <ReporterShell
      label={doneScript.title}
      background={reporterColor.pink100}
      backdrop={<PhotoBackdrop uri={kidAsset(reporterArt.doneBackdrop)} />}
      title={doneScript.title}
      footer={
        <View style={[styles.footer, { gap: k(58) }]}>
          <Text style={[kidText(k, 26, '700'), styles.centerText]}>{doneScript.guide}</Text>
          <KidCtaButton label={doneScript.cta} onPress={onBack} />
        </View>
      }
      {...chrome}
    >
      {/* 그림 칸(640)이 제목과 안내 줄 사이보다 조금 커서 위아래로 살짝 겹쳐 놓는다. 그림 여백이라 글을 가리지 않는다. */}
      <BuddyFigure uri={kidAsset(reporterArt.buddyCheer)} size={640} shadow={{ left: 216, top: 476 }} lift={30} />
    </ReporterShell>
  );
}

const styles = StyleSheet.create({
  footer: { alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  wrap: { flexWrap: 'wrap' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  columns: { flexDirection: 'row', alignItems: 'flex-start' },
  grow: { flex: 1 },
  centerText: { textAlign: 'center' },
  waiting: { opacity: 0.45 },
  paperSlot: { flex: 1, alignSelf: 'stretch', alignItems: 'center' },
  paper: { backgroundColor: reporterColor.yellow50, borderColor: kidColor.orange100 },
});
