import { useEffect, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { ReporterPaper } from '@/entities/story-activity';
import { useActivityExit } from '@/features/reading-flow';
import { KID_BUDDY_NAME, KidCtaButton, KidIcon, kidAsset, kidColor, useKidScale } from '@/shared/ui';

import { PRESS_BRAND, paperDate, reporterArt } from '../model/script';
import { useReporterScripts } from './reporter-scripts';
import { CoverArt, PatternBackdrop, PhotoBackdrop, ReporterChoiceButton, ReporterShell, SunburstBackdrop, hardShadow, kidText, reporterColor } from './reporter-parts';

/**
 * 기사 쪽 화면 세 장(피그마 꼬마 기자단 14 기사 만드는 중 1193:3468 · 15 신문 1193:3512 · 신문 전체 1223:1032 · 완료).
 * 신문 글은 모두 서버가 대화 원장의 인터뷰로 AI에 만들게 한 값(ReporterPaper)이다.
 */

type Chrome = { onHome: () => void; onPause?: () => void };
type Scale = (value: number) => number;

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

/**
 * 기사 만드는 중(꼬마 기자단 14). 서버 응답 하나를 기다리는 동안 앞의 두 단계를 차례로 채우고, 신문이 오면 셋 다 채운다.
 * failed면 단계 대신 다시 만들기 · 노트 고치기를 보여 준다.
 */
export function WritingScreen({ reporter, status, failed, onRetry, onBack, ...chrome }: Chrome & {
  reporter: string; status: 'idle' | 'generating' | 'ready' | 'error'; failed: string; onRetry: () => void; onBack: () => void;
}) {
  const { writingScript } = useReporterScripts();
  const { k, border } = useKidScale();
  const [ticks, setTicks] = useState(0);
  useEffect(() => {
    if (status !== 'generating') return;
    const timer = setInterval(() => setTicks(value => value + 1), 2500);
    return () => clearInterval(timer);
  }, [status]);
  const done = status === 'ready' ? writingScript.steps.length : Math.min(ticks, writingScript.steps.length - 1);
  return (
    <ReporterShell
      label={writingScript.title}
      background={reporterColor.green50}
      backdrop={<PatternBackdrop name="bg-ripple-green" width={2520} height={2520} />}
      title={writingScript.title}
      footerBottom={116}
      footer={
        <View style={[styles.footer, { gap: k(40) }]}>
          <Text accessibilityLiveRegion="polite" style={[kidText(k, 26, '700'), styles.centerText]}>
            {failed || writingScript.guide(reporter)}
          </Text>
          {failed ? (
            <View style={[styles.row, styles.wrap, { gap: k(24) }]}>
              <ReporterChoiceButton label={writingScript.retry.label} icon={writingScript.retry.icon} tone="purple" onPress={onRetry} />
              <ReporterChoiceButton label={writingScript.back.label} icon={writingScript.back.icon} tone="white" onPress={onBack} />
            </View>
          ) : (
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
                        gap: k(12),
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
          )}
        </View>
      }
      {...chrome}
    >
      <BuddyFigure uri={kidAsset(reporterArt.buddyReporter)} size={589} shadow={{ left: 189, top: 465.5 }} />
    </ReporterShell>
  );
}

/** 신문 글자. 시안은 Noto Sans KR 굵기 여러 개를 쓰지만 앱은 나눔스퀘어라운드 하나라 굵기만 맞춘다. */
function paperText(k: Scale, size: number, weight: '400' | '500' | '700' | '800' | '900', color: string = kidColor.neutral900, lineHeight = 1.3) {
  return { fontSize: k(size), lineHeight: k(size * lineHeight), fontWeight: weight, color };
}

function Rule({ height, color = kidColor.neutral900 }: { height: number; color?: string }) {
  const { k } = useKidScale();
  return <View style={{ alignSelf: 'stretch', height: Math.max(1, k(height)), backgroundColor: color }} />;
}

function InterviewCard({ index, question, answer, guest }: { index: number; question: string; answer: string; guest: string }) {
  const { paperScript } = useReporterScripts();
  const { k } = useKidScale();
  return (
    <View style={[styles.grow, { backgroundColor: kidColor.purple50, borderRadius: k(24), padding: k(24), gap: k(16) }]}>
      <Text style={paperText(k, 20, '500', kidColor.purple500)}>{`Q${index + 1}`}</Text>
      <Text style={paperText(k, 26, '500', kidColor.neutral900, 1.45)}>{`“${question}”`}</Text>
      <View style={{ backgroundColor: reporterColor.green100, borderRadius: k(12), paddingHorizontal: k(20), paddingVertical: k(16), gap: k(8) }}>
        <Text style={paperText(k, 20, '900', reporterColor.green600)}>{paperScript.answerLabel(guest)}</Text>
        <Text style={paperText(k, 24, '700', kidColor.neutral900, 1.5)}>{answer}</Text>
      </View>
    </View>
  );
}

function Credit({ label, name, color }: { label: string; name: string; color: string }) {
  const { k } = useKidScale();
  return (
    <View style={styles.between}>
      <Text style={paperText(k, 22, '700', kidColor.neutral500)}>{label}</Text>
      <Text style={paperText(k, 24, '800', color)}>{name}</Text>
    </View>
  );
}

/** 신문 지면(신문 전체 1333:3620, 1200 너비). 화면에서는 790 높이 창 안에서 세로로 넘겨 본다. */
function PaperSheet({ paper, title, body, bookTitle, coverUrl, owner, date }: {
  paper: ReporterPaper; title: string; body: string; bookTitle: string; coverUrl: string | null; owner: string; date: Date;
}) {
  const { paperScript } = useReporterScripts();
  const { k, border } = useKidScale();
  const line = border(6);
  const guest = paper.guestName;
  // 아이의 생각이 없으면 같은 자리에 편집장 한마디를 싣는다.
  const quote = paper.thought.trim()
    ? { label: paperScript.thoughtLabel, text: paper.thought.trim(), by: paperScript.thoughtBy(owner) }
    : paper.editorComment.trim() ? { label: `${paperScript.credits.editor} 한마디`, text: paper.editorComment.trim(), by: `${paperScript.credits.editorName} ${paperScript.credits.editor}` } : null;
  return (
    <View
      style={[
        styles.sheet,
        { width: k(1200), borderWidth: line, borderRadius: k(24), paddingTop: k(44) - line, paddingBottom: k(48) - line, paddingHorizontal: k(56) - line, gap: k(22) },
        hardShadow(k),
      ]}
    >
      <View style={styles.between}>
        <Text style={paperText(k, 22, '900', kidColor.purple500)}>{PRESS_BRAND}</Text>
        <Text style={paperText(k, 22, '700', kidColor.neutral500)}>{paperDate(date)}</Text>
      </View>
      <View style={[styles.center, { gap: k(12) }]}>
        <Text accessibilityRole="header" style={[paperText(k, 84, '500', kidColor.neutral900, 1.2), styles.centerText]}>{paperScript.masthead}</Text>
        <Text style={[paperText(k, 24, '700', kidColor.neutral500), styles.centerText]}>{paperScript.subtitle}</Text>
      </View>
      <Rule height={5} />
      <Text style={paperText(k, 22, '700', kidColor.neutral800)}>{paperScript.edition(bookTitle)}</Text>
      <Rule height={2} />
      <View style={{ alignSelf: 'stretch', backgroundColor: kidColor.purple500, paddingHorizontal: k(20), paddingVertical: k(8) }}>
        <Text style={paperText(k, 24, '700', kidColor.white)}>{paperScript.band}</Text>
      </View>
      <Text style={paperText(k, 60, '500', kidColor.neutral900, 1.25)}>{title}</Text>
      <View style={[styles.columns, { gap: k(40) }]}>
        <View style={{ width: k(640), gap: k(12) }}>
          <CoverArt uri={coverUrl} width={640} height={420} radius={12} label={paper.caption} />
          <Text style={paperText(k, 20, '400', kidColor.neutral500)}>{`▲ ${paper.caption}`}</Text>
        </View>
        <View style={[styles.grow, { gap: k(16) }]}>
          <Text style={paperText(k, 22, '700', kidColor.purple500)}>{paper.sectionLabel}</Text>
          <Rule height={2} color={kidColor.purple500} />
          <Text style={paperText(k, 26, '400', kidColor.neutral900, 1.65)}>{body}</Text>
        </View>
      </View>
      <Rule height={1} color={reporterColor.neutral300} />
      <Text style={paperText(k, 30, '900', kidColor.purple500)}>{paperScript.interviewHead(owner, guest)}</Text>
      <View style={[styles.columns, { gap: k(24) }]}>
        {paper.interviews.map((turn, index) => (
          <InterviewCard key={`${index}:${turn.question}`} index={index} question={turn.question} answer={turn.answer} guest={guest} />
        ))}
      </View>
      <View style={[styles.columns, { gap: k(24) }]}>
        {quote ? (
          <View style={[styles.grow, { backgroundColor: kidColor.orange100, borderRadius: k(24), paddingHorizontal: k(32), paddingVertical: k(28), gap: k(12) }]}>
            <Text style={paperText(k, 22, '900', reporterColor.orange700)}>{quote.label}</Text>
            <Text style={paperText(k, 32, '900', kidColor.neutral900, 1.45)}>{`“${quote.text}”`}</Text>
            <Text style={paperText(k, 22, '700', kidColor.neutral800)}>{quote.by}</Text>
          </View>
        ) : <View style={styles.grow} />}
        <View style={{ width: k(360), backgroundColor: reporterColor.neutral100, borderRadius: k(24), padding: k(28), gap: k(14) }}>
          <Text style={paperText(k, 22, '900', kidColor.neutral800)}>{paperScript.creditsLabel}</Text>
          <Credit label={paperScript.credits.reporter} name={owner} color={kidColor.purple500} />
          <Credit label={paperScript.credits.interview} name={guest} color={reporterColor.green600} />
          <Credit label={paperScript.credits.editor} name={paperScript.credits.editorName} color={kidColor.purple500} />
        </View>
      </View>
      <Rule height={5} />
      <View style={styles.between}>
        <Text style={paperText(k, 22, '700', kidColor.neutral500)}>{paperScript.footer}</Text>
        <Text style={paperText(k, 22, '900', kidColor.purple500)}>{paperScript.footerBrand}</Text>
      </View>
    </View>
  );
}

/** 신문 화면(꼬마 기자단 15). 저장한 신문을 다시 볼 때는 자격증 대신 서재로 버튼을 보여 준다. */
export function NewspaperScreen({ paper, title, body, bookTitle, coverUrl, owner, date, reading, notice, nextLabel, onRead, onNext, ...chrome }: Chrome & {
  paper: ReporterPaper; title: string; body: string; bookTitle: string; coverUrl: string | null; owner: string; date: Date;
  /** 읽어주기가 실패했을 때 알림. 예전에는 실패해도 화면에 아무것도 안 떠서 소리만 안 났다. */
  reading: boolean; notice?: string; nextLabel: string; onRead: () => void; onNext: () => void;
}) {
  const { paperScript } = useReporterScripts();
  const { k } = useKidScale();
  return (
    <ReporterShell
      label={`${paperScript.masthead}. ${title}`}
      background={reporterColor.green200}
      backdrop={<SunburstBackdrop tone="green" />}
      footer={
        <View style={[styles.footer, { gap: k(16) }]}>
          {notice ? <Text accessibilityLiveRegion="polite" style={[kidText(k, 22, '700'), styles.centerText]}>{notice}</Text> : null}
          <View style={[styles.row, styles.wrap, { gap: k(26) }]}>
            <KidCtaButton tone="orange" label={reading ? paperScript.stopReading : paperScript.read} onPress={onRead} />
            <KidCtaButton label={nextLabel} onPress={onNext} />
          </View>
        </View>
      }
      {...chrome}
    >
      <View style={[styles.viewportSlot, { paddingTop: k(90) }]} pointerEvents="box-none">
        <View style={{ width: k(1200), height: k(790), borderRadius: k(24), overflow: 'hidden' }}>
          <ScrollView contentContainerStyle={{ paddingBottom: k(10) }}>
            <PaperSheet paper={paper} title={title} body={body} bookTitle={bookTitle} coverUrl={coverUrl} owner={owner} date={date} />
          </ScrollView>
        </View>
      </View>
    </ReporterShell>
  );
}

export function DoneScreen({ guide, onBack, ...chrome }: Chrome & { guide: string; onBack: () => void }) {
  const exit = useActivityExit();
  const { doneScript } = useReporterScripts();
  const { k } = useKidScale();
  return (
    <ReporterShell
      label={doneScript.title}
      background={reporterColor.pink100}
      backdrop={<PhotoBackdrop uri={kidAsset(reporterArt.doneBackdrop)} />}
      title={doneScript.title}
      footer={
        <View style={[styles.footer, { gap: k(58) }]}>
          <Text accessibilityLiveRegion="polite" style={[kidText(k, 26, '700'), styles.centerText]}>{guide}</Text>
          <KidCtaButton label={exit.label} onPress={onBack} />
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
  between: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  center: { alignItems: 'center' },
  columns: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'stretch' },
  grow: { flex: 1, minWidth: 0 },
  centerText: { textAlign: 'center' },
  waiting: { opacity: 0.45 },
  viewportSlot: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center' },
  sheet: { backgroundColor: kidColor.ivory, borderColor: kidColor.neutral500 },
});
