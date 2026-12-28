import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigate } from 'react-router-dom';

import { Icon, webColors as C, type IconName } from '@/shared/ui';
import { ChildAvatar, useChildren } from '@/entities/child';
import {
  adventureChildLine,
  adventureChildSummary,
  adventureBookPath,
  adventureReportPath,
  adventureWeekPath,
  currentAdventureWeek,
  dottedDate,
  fetchAdventureProgress,
  formatWon,
  todayKst,
  winterPassRecord,
  winterProductName,
  type AdventureChildProgress,
  type MyWinterPass,
} from '@/entities/winter-order';
import { MT, MyButton, MyCard, MyCardHeading, useCompact } from '@/widgets/mypage-layout';

/**
 * 모험대 이용권 화면(시안 MY-19 이용 중 · MY-20 이용이 끝난 뒤).
 * 주문은 useMyWinterPass로 받고, 아이별 기록은 fetchAdventureProgress로 받는다.
 */

// webColors에 없는 시안 색. design-tokens의 primitives(skyblue 900, orange 50)와 같은 값이다.
const SKY_900 = '#184563';
const ORANGE_50 = '#fff5ef';
const ROW_BG = '#f8f8fa';
const CHILD_ACCESS_NOTE = '이 계정에 등록한 아이는 모두 참여할 수 있어요. 기록은 아이마다 따로 남아요.';
const PASS_CONTENTS = '그림책 4편 · 활동 12회 · 주간 리포트 · 디지털 모험록';
// 주문 상세와 환불 요청은 겨울 주문 화면(WinterOrderCard)에서 한다.
const ORDER_PATH = '/winter?step=buy';

export function WinterPassSections({ pass, token }: { pass: MyWinterPass; token: string }) {
  const navigate = useNavigate();
  const [progress, setProgress] = useState<AdventureChildProgress[] | null>(null);
  const ended = pass.summary.state === 'ended';
  const week = pass.schedule ? currentAdventureWeek(pass.schedule) : 1;

  useEffect(() => {
    let alive = true;
    fetchAdventureProgress(token)
      .then((result) => { if (alive) setProgress(result.children); })
      .catch(() => { if (alive) setProgress([]); });
    return () => { alive = false; };
  }, [token]);

  return (
    <>
      <MyCard>
        <MyCardHeading title="이용권 상태" />
        <PassTicket pass={pass} />
        {ended ? null : (
          <View style={styles.actions}>
            <MyButton size="md" label="모험하러 가기" arrow onPress={() => navigate('/parent')} />
            <MyButton size="md" variant="secondary" label="모험 일정 보기" onPress={() => navigate(adventureWeekPath(week))} />
          </View>
        )}
      </MyCard>

      {ended ? (
        <RecordCard pass={pass} progress={progress} />
      ) : (
        <>
          <ChildrenCard pass={pass} progress={progress} />
          <ContentsCard />
        </>
      )}

      <MyCard>
        <MyCardHeading title="결제 내역" />
        <OrderRow pass={pass} />
      </MyCard>
    </>
  );
}

/* -------------------------------------------------------------- 티켓 */

function PassTicket({ pass }: { pass: MyWinterPass }) {
  const compact = useCompact();
  const { summary } = pass;
  const ended = summary.state === 'ended';
  const upcoming = summary.state === 'upcoming';
  const rightLine = ended
    ? `${summary.totalDays}일을 모두 마쳤어요`
    : upcoming
      ? `${summary.totalDays}일 이용권`
      : `${summary.totalDays}일 중 ${summary.dayIndex}일째`;
  const panel = ended
    ? { title: '이용 종료', big: `${summary.totalDays}일 완료`, note: '기록은 다시 볼 수 있어요' }
    : upcoming
      ? { title: '이용 전', big: `${summary.totalDays}일`, note: summary.untilLabel }
      : { title: '이용 중', big: `${summary.daysLeft}일 남음`, note: summary.untilLabel };

  return (
    <View style={[styles.ticket, compact && styles.ticketCompact]}>
      <View style={[styles.ticketInfo, compact && styles.ticketInfoCompact]}>
        <View style={styles.ticketNames}>
          <Text style={styles.cohort}>그림책 모험대 1기</Text>
          <Text style={styles.passName}>{summary.productLabel}</Text>
          <Text style={styles.passContents}>{PASS_CONTENTS}</Text>
        </View>
        <View style={styles.period}>
          <View style={styles.periodRow}>
            <Text style={styles.periodRange}>{summary.rangeLabel}</Text>
            <Text style={styles.periodRight}>{rightLine}</Text>
          </View>
          <View style={styles.track}>
            <View style={[styles.fill, ended && styles.fillEnded, { width: `${Math.round(summary.progress * 100)}%` }]} />
          </View>
        </View>
      </View>
      <View style={[styles.panel, ended && styles.panelEnded, compact && styles.panelCompact]}>
        <Text style={[styles.panelTitle, ended && styles.panelTextEnded]}>{panel.title}</Text>
        <Text style={[styles.panelBig, ended && styles.panelTextEnded]}>{panel.big}</Text>
        <Text style={[styles.panelNote, ended && styles.panelTextEnded]}>{panel.note}</Text>
      </View>
      {compact ? null : (
        <>
          <View style={styles.perforation} />
          <View style={[styles.notch, styles.notchTop]} />
          <View style={[styles.notch, styles.notchBottom]} />
        </>
      )}
    </View>
  );
}

/* -------------------------------------------------------------- 함께하는 아이 */

function ChildrenCard({ pass, progress }: { pass: MyWinterPass; progress: AdventureChildProgress[] | null }) {
  const navigate = useNavigate();
  const compact = useCompact();
  const { children } = useChildren();

  return (
    <MyCard>
      <View style={styles.headingBlock}>
        <MyCardHeading title="함께하는 아이" />
        <Text style={styles.subtle}>{CHILD_ACCESS_NOTE}</Text>
      </View>
      <View style={styles.childRows}>
        {children.map((child) => {
          const done = progress?.find((row) => row.childId === child.id)?.done ?? [];
          const summary = adventureChildSummary(pass.schedule, done);
          const line = adventureChildLine(summary);
          return (
            <View key={child.id} style={[styles.childRow, compact && styles.childRowCompact]}>
              <View style={styles.childWho}>
                <ChildAvatar avatarKey={child.avatarKey} size="md" />
                <View style={styles.childText}>
                  <Text style={styles.childName}>{child.name}</Text>
                  <Text style={styles.subtle}>{line ?? '아직 첫 모험을 시작하지 않았어요.'}</Text>
                </View>
              </View>
              {line ? (
                <MyButton size="md" variant="secondary" label="리포트 보기" onPress={() => navigate(adventureReportPath(summary.week, child.id))} />
              ) : (
                <MyButton size="md" variant="secondary" label="첫 모험 시작하기" onPress={() => navigate('/parent')} />
              )}
            </View>
          );
        })}
      </View>
    </MyCard>
  );
}

/* -------------------------------------------------------------- 이용권에 담긴 것 */

const CONTENTS: { icon: IconName; bg: string; fg: string; value: string; label: string }[] = [
  { icon: 'book', bg: C.pink50, fg: C.pink700, value: '4편', label: '그림책' },
  { icon: 'calendarDays', bg: C.skyblue50, fg: C.skyblue700, value: '12회', label: '월·수·금 활동' },
  { icon: 'report', bg: C.green50, fg: C.green700, value: '매주', label: '보호자 리포트' },
  { icon: 'book', bg: ORANGE_50, fg: C.orange700, value: '1권', label: '디지털 모험록' },
];

function ContentsCard() {
  const compact = useCompact();
  return (
    <MyCard>
      <MyCardHeading title="이용권에 담긴 것" />
      <View style={[styles.tiles, compact && styles.tilesCompact]}>
        {CONTENTS.map((item) => (
          <View key={item.label} style={[styles.tile, compact && styles.tileCompact, { backgroundColor: item.bg }]}>
            <Icon name={item.icon} size={28} color={item.fg} />
            <Text style={[styles.tileValue, { color: item.fg }]}>{item.value}</Text>
            <Text style={styles.tileLabel}>{item.label}</Text>
          </View>
        ))}
      </View>
    </MyCard>
  );
}

/* -------------------------------------------------------------- 4주 동안 남긴 것 */

function RecordCard({ pass, progress }: { pass: MyWinterPass; progress: AdventureChildProgress[] | null }) {
  const navigate = useNavigate();
  const compact = useCompact();
  const { selectedChild } = useChildren();
  // 지금 보는 아이의 기록을 센다. 고른 아이가 없으면 첫 아이다.
  const row = progress?.find((item) => item.childId === selectedChild?.id) ?? progress?.[0];
  const record = winterPassRecord(row?.done ?? [], pass.schedule);
  const weeks = Math.round(pass.summary.totalDays / 7);
  const stats = [
    { label: '읽은 그림책', value: `${record.books}권` },
    { label: '마친 모험', value: `${record.adventures}회` },
    { label: '만든 작품', value: `${record.works}개` },
    { label: '받은 리포트', value: `${record.reports}개` },
  ];

  return (
    <MyCard>
      <MyCardHeading title={`${weeks}주 동안 남긴 것`} />
      <View style={[styles.stats, compact && styles.statsCompact]}>
        {stats.map((stat, index) => (
          <View key={stat.label} style={[styles.stat, compact && styles.statCompact, !compact && index > 0 && styles.statDivider]}>
            <Text style={styles.statLabel}>{stat.label}</Text>
            <Text style={styles.statValue}>{stat.value}</Text>
          </View>
        ))}
      </View>
      <View style={[styles.links, compact && styles.linksCompact]}>
        <LinkBox title="그림책 모험록" body="아이의 질문과 작품을 모았어요." label="모험록 보기" onPress={() => navigate(adventureBookPath(row?.childId))} />
        <LinkBox
          title="보호자 리포트"
          body="매주 아이가 한 말을 모았어요."
          label="리포트 보기"
          onPress={() => navigate(adventureReportPath(weeks, row?.childId))}
        />
      </View>
    </MyCard>
  );
}

function LinkBox({ title, body, label, onPress }: { title: string; body: string; label: string; onPress: () => void }) {
  return (
    <View style={styles.linkBox}>
      <View style={styles.linkText}>
        <Text style={styles.childName}>{title}</Text>
        <Text style={styles.subtle}>{body}</Text>
      </View>
      <MyButton size="md" variant="secondary" label={label} onPress={onPress} />
    </View>
  );
}

/* -------------------------------------------------------------- 결제 내역 */

function OrderRow({ pass }: { pass: MyWinterPass }) {
  const navigate = useNavigate();
  const compact = useCompact();
  const { order, summary } = pass;
  const paidOn = order.paidAt ? dottedDate(todayKst(new Date(order.paidAt))) : dottedDate(order.accessStartsOn);
  const ended = summary.state === 'ended';

  return (
    <View style={[styles.order, compact && styles.orderCompact]}>
      <View style={styles.orderText}>
        <Text style={styles.childName}>{`그림책 모험대 1기 · ${Math.round(summary.totalDays / 7)}주 ${winterProductName(order.product)}`}</Text>
        <Text style={styles.orderMeta}>{`${paidOn} · 계좌이체 · 주문 ${order.orderNo}`}</Text>
      </View>
      <View style={styles.orderRight}>
        <Text style={styles.childName}>{formatWon(order.amount)}</Text>
        <MyButton size="md" variant="secondary" label="주문 상세" onPress={() => navigate(ORDER_PATH)} />
        {ended ? null : <MyButton size="md" variant="text" label="환불 요청" onPress={() => navigate(ORDER_PATH)} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },

  ticket: {
    flexDirection: 'row',
    minHeight: 212,
    borderWidth: 1,
    borderColor: C.neutral300,
    borderRadius: 24,
    backgroundColor: '#ffffff',
    overflow: 'hidden',
  },
  ticketCompact: { flexDirection: 'column' },
  ticketInfo: { flex: 1, minWidth: 0, justifyContent: 'center', gap: 16, paddingHorizontal: 32, paddingVertical: 28 },
  ticketInfoCompact: { paddingHorizontal: 20, paddingVertical: 20 },
  ticketNames: { gap: 4 },
  cohort: { ...MT.bodySBold, color: C.neutral600 },
  passName: { fontSize: 32, lineHeight: 42, fontWeight: '800', color: C.neutral900 },
  passContents: { ...MT.bodyS, color: C.neutral700 },
  period: { gap: 8 },
  periodRow: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  periodRange: { ...MT.bodySBold, color: C.neutral800 },
  periodRight: { ...MT.bodyS, color: C.neutral700 },
  track: { height: 8, borderRadius: 999, backgroundColor: C.neutral200, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 999, backgroundColor: C.skyblue600 },
  fillEnded: { backgroundColor: C.neutral500 },
  panel: { width: 264, alignItems: 'center', justifyContent: 'center', gap: 4, backgroundColor: C.skyblue100, paddingVertical: 20 },
  panelCompact: { width: '100%' },
  panelEnded: { backgroundColor: C.neutral100 },
  panelTitle: { ...MT.bodyMBold, color: SKY_900 },
  panelBig: { fontSize: 32, lineHeight: 42, fontWeight: '800', color: SKY_900 },
  panelNote: { ...MT.bodyS, color: SKY_900 },
  panelTextEnded: { color: C.neutral700 },
  // 절취선과 위아래 반원 홈. 시안은 오른쪽 263에 점선, 249에 28 원을 둔다.
  perforation: { position: 'absolute', top: 19, bottom: 19, right: 263, borderLeftWidth: 2, borderStyle: 'dashed', borderColor: C.purple200 },
  notch: { position: 'absolute', right: 249, width: 28, height: 28, borderRadius: 14, backgroundColor: '#ffffff', borderWidth: 1, borderColor: C.neutral300 },
  notchTop: { top: -15 },
  notchBottom: { bottom: -15 },

  headingBlock: { gap: 8 },
  subtle: { ...MT.bodyS, color: C.neutral700 },
  childRows: { gap: 12 },
  childRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    backgroundColor: ROW_BG,
    borderRadius: 24,
    paddingHorizontal: 24,
    paddingVertical: 20,
  },
  childRowCompact: { flexDirection: 'column', alignItems: 'flex-start', paddingHorizontal: 18 },
  childWho: { flexDirection: 'row', alignItems: 'center', gap: 16, flexShrink: 1 },
  childText: { gap: 2, flexShrink: 1 },
  childName: { ...MT.bodyMBold, color: C.neutral900 },

  tiles: { flexDirection: 'row', gap: 16 },
  tilesCompact: { flexWrap: 'wrap', gap: 12 },
  tile: { flex: 1, alignItems: 'center', gap: 8, borderRadius: 24, paddingHorizontal: 16, paddingVertical: 24 },
  tileCompact: { flexBasis: '45%' },
  tileValue: { fontSize: 24, lineHeight: 32, fontWeight: '700' },
  tileLabel: { ...MT.bodySBold, color: C.neutral800, textAlign: 'center' },

  stats: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  statsCompact: { flexWrap: 'wrap', rowGap: 16 },
  stat: { flex: 1, alignItems: 'center', gap: 4 },
  statCompact: { flexBasis: '50%' },
  statDivider: { borderLeftWidth: 1, borderLeftColor: C.neutral200 },
  statLabel: { ...MT.bodyS, color: C.neutral700 },
  statValue: { fontSize: 32, lineHeight: 42, fontWeight: '800', color: C.purple600 },
  links: { flexDirection: 'row', gap: 16 },
  linksCompact: { flexDirection: 'column' },
  linkBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 16,
    borderWidth: 1,
    borderColor: C.neutral300,
    borderRadius: 24,
    paddingLeft: 28,
    paddingRight: 20,
    paddingVertical: 24,
  },
  linkText: { flex: 1, minWidth: 160, gap: 4 },

  order: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  orderCompact: { flexDirection: 'column', alignItems: 'flex-start' },
  orderText: { gap: 4, flexShrink: 1 },
  orderMeta: { ...MT.bodyS, color: C.neutral600 },
  orderRight: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 16 },
});
