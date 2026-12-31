import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigate } from 'react-router-dom';

import { Icon, webColors as C, type IconName } from '@/shared/ui';
import { ChildAvatar, useChildren } from '@/entities/child';
import {
  adventureChildLine,
  adventureChildSummary,
  dottedDate,
  fetchAdventureProgress,
  formatWon,
  monthDay,
  todayKst,
  WINTER_BOOK_STAGES,
  winterBookLocked,
  winterBookProofReady,
  winterBookStage,
  winterPassRecord,
  winterProductName,
  type AdventureChildProgress,
  type MyWinterPass,
  type WinterOrderMine,
} from '@/entities/winter-order';
import { MT, MyButton, MyCard, MyCardHeading, MyToast, useCompact } from '@/widgets/mypage-layout';

import { InfoRows, ORANGE_50, PassTicket, PURPLE_300, shippingAddress, shippingWho, type InfoRow } from './winter-pass-kit';
import { WinterShippingDialog } from './WinterShippingDialog';

/**
 * 모험대 이용권 화면(시안 MY-19 · 19B 이용 중, MY-20 · 20B 이용이 끝난 뒤).
 * 주문은 useMyWinterStanding으로 받고, 아이별 기록은 fetchAdventureProgress로 받는다.
 * 프리미엄은 '우리 아이 모험책' 카드와 '프리미엄에만 담긴 것'이 더 붙는다.
 */

const ROW_BG = '#f8f8fa';
const CHILD_ACCESS_NOTE = '이 계정에 등록한 아이는 모두 참여할 수 있어요. 기록은 아이마다 따로 남아요.';
// 환불 요청은 겨울 주문 화면(WinterOrderCard)에서 한다. 주문 상세·일정·원고 확인은 이 화면의 view다.
export const REFUND_PATH = '/winter?step=buy';
export const SCHEDULE_VIEW = '/mypage/subscription?view=schedule';
export const ORDER_VIEW = '/mypage/subscription?view=order';
export const BOOK_VIEW = '/mypage/subscription?view=book';
// 리포트 목록(RPT-19 · 20)과 서재 작품 탭(LIB-14).
const REPORTS_PATH = '/reports';
const WORKS_PATH = '/library?view=works';

export function WinterPassSections({ pass, token, onChanged }: { pass: MyWinterPass; token: string; onChanged: (mine: WinterOrderMine) => void }) {
  const navigate = useNavigate();
  const [progress, setProgress] = useState<AdventureChildProgress[] | null>(null);
  const ended = pass.summary.state === 'ended';
  const premium = pass.order.product === 'PREMIUM';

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
            <MyButton size="md" label="모험하러 가기" onPress={() => navigate('/parent')} />
            <MyButton size="md" variant="secondary" label="모험 일정 보기" onPress={() => navigate(SCHEDULE_VIEW)} />
          </View>
        )}
      </MyCard>

      {premium ? <BookCard pass={pass} token={token} onChanged={onChanged} /> : null}

      {ended ? (
        <RecordCard pass={pass} progress={progress} />
      ) : (
        <>
          <ChildrenCard pass={pass} progress={progress} />
          <ContentsCard premium={premium} />
        </>
      )}

      <MyCard>
        <MyCardHeading title="결제 내역" />
        <OrderRow pass={pass} />
      </MyCard>
    </>
  );
}

/* -------------------------------------------------------------- 함께하는 아이 */

function ChildrenCard({ pass, progress }: { pass: MyWinterPass; progress: AdventureChildProgress[] | null }) {
  const navigate = useNavigate();
  const compact = useCompact();
  const { children, selectChild } = useChildren();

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
          // RPT-20 리포트 목록은 고른 아이 기준이라, 그 아이를 먼저 고르고 연다.
          const openReports = (childId: string) => {
            selectChild(childId);
            navigate(REPORTS_PATH);
          };
          return (
            <View key={child.id} style={[styles.childRow, compact && styles.childRowCompact]}>
              <View style={styles.childWho}>
                <ChildAvatar avatarKey={child.avatarKey} size="md" />
                <View style={styles.childText}>
                  <Text style={styles.childName}>{child.name}</Text>
                  <Text style={styles.subtle}>{line ? `${line}.` : '아직 첫 모험을 시작하지 않았어요.'}</Text>
                </View>
              </View>
              {line ? (
                <MyButton size="md" variant="secondary" label="리포트 보기" onPress={() => openReports(child.id)} />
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

const PREMIUM_ONLY = [
  { title: '맞춤 PDF 1개', body: '아이의 4주 이야기를 따로 편집해 드려요.' },
  { title: '실물 모험책 1권', body: '국내 기본 배송까지 들어 있어요.' },
];

function ContentsCard({ premium }: { premium: boolean }) {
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
      {premium ? (
        <View style={[styles.premiumOnly, compact && styles.premiumOnlyStack]}>
          {PREMIUM_ONLY.map((item) => (
            <View key={item.title} style={styles.premiumItem}>
              <View style={styles.premiumText}>
                <Text style={styles.premiumTitle}>{item.title}</Text>
                <Text style={styles.premiumBody}>{item.body}</Text>
              </View>
              <View style={styles.premiumChip}>
                <Text style={styles.premiumChipText}>프리미엄</Text>
              </View>
            </View>
          ))}
        </View>
      ) : null}
    </MyCard>
  );
}

/* -------------------------------------------------------------- 우리 아이 모험책 */

/**
 * 프리미엄 실물 모험책 카드(MY-19B 이용 중 · MY-20B 끝난 뒤). 제작 단계 다섯 칸과 받는 곳을 보인다.
 * 원고가 올라온 확인 단계면 '원고 확인하기'(MY-25)가, 인쇄 전이면 '배송 정보 바꾸기'(MY-24)가 보인다.
 */
function BookCard({ pass, token, onChanged }: { pass: MyWinterPass; token: string; onChanged: (mine: WinterOrderMine) => void }) {
  const navigate = useNavigate();
  const compact = useCompact();
  const [editing, setEditing] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const { order, summary } = pass;
  const ended = summary.state === 'ended';
  const stage = winterBookStage(order, summary.state);
  const current = WINTER_BOOK_STAGES.findIndex((item) => item.stage === stage);
  const book = order.book;
  const name = order.bookChildName ?? '아이';
  const rows: InfoRow[] = [];
  if (!ended && order.bookChildName) rows.push({ label: '책을 만들 아이', value: order.bookChildName });
  if (order.shipping) {
    rows.push({ label: '받는 분', value: shippingWho(order.shipping) });
    rows.push({ label: '받을 주소', value: shippingAddress(order.shipping) });
  }
  if (ended) {
    if (book?.proofDueOn) rows.push({ label: '원고 확인 마감일', value: monthDay(book.proofDueOn) });
  } else if (book?.proofDueOn || book?.shipExpectedOn) {
    const parts = [book.proofDueOn ? `원고 ${monthDay(book.proofDueOn)}` : null, book.shipExpectedOn ? `배송 ${monthDay(book.shipExpectedOn)}` : null];
    rows.push({ label: '원고 확인·배송 예정일', value: parts.filter(Boolean).join(' · ') });
  }
  const proofReady = winterBookProofReady(order);
  const locked = winterBookLocked(order);

  return (
    <MyCard>
      <View style={styles.headingBlock}>
        <MyCardHeading title="우리 아이 모험책" />
        <Text style={styles.subtle}>
          {ended
            ? `${name}의 4주 이야기를 책으로 엮었어요. 인쇄하기 전에 한 번 확인해 주세요.`
            : '주문할 때 고른 아이의 기록으로 만들어요. 지금 보는 아이를 바꿔도 그대로예요.'}
        </Text>
      </View>
      <View style={[styles.stages, compact && styles.stagesCompact]} accessibilityLabel={`제작 단계 ${WINTER_BOOK_STAGES[current].label}`}>
        {WINTER_BOOK_STAGES.map((item, index) => {
          const done = index < current;
          const now = index === current;
          return (
            <View key={item.stage} style={[styles.stage, compact && styles.stageCompact]}>
              <View style={[styles.stageBar, done && styles.stageBarDone, now && styles.stageBarNow]} />
              <Text style={[styles.stageLabel, done && styles.stageLabelDone, now && styles.stageLabelNow]}>{item.label}</Text>
              {now ? <Text style={styles.stageNow}>지금 단계</Text> : null}
            </View>
          );
        })}
      </View>
      {rows.length > 0 ? <InfoRows rows={rows} /> : null}
      {proofReady || !locked ? (
        <View style={styles.actions}>
          {proofReady ? <MyButton size="md" label="원고 확인하기" onPress={() => navigate(BOOK_VIEW)} /> : null}
          {locked ? null : <MyButton size="md" variant="secondary" label="배송 정보 바꾸기" onPress={() => setEditing((n) => n + 1)} />}
        </View>
      ) : null}
      {editing > 0 ? (
        <WinterShippingDialog
          key={editing}
          visible
          order={order}
          token={token}
          onClose={() => setEditing(0)}
          onSaved={(mine) => {
            setEditing(0);
            setToast('배송 정보를 바꿨어요.');
            onChanged(mine);
          }}
        />
      ) : null}
      <MyToast message={toast} onHide={() => setToast(null)} />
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
        <LinkBox title="그림책 모험록" body="아이의 질문과 작품을 모았어요." label="모험록 보기" onPress={() => navigate(WORKS_PATH)} />
        <LinkBox
          title="보호자 리포트"
          body="매주 아이가 한 말을 모았어요."
          label="리포트 보기"
          onPress={() => navigate(REPORTS_PATH)}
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
        <MyButton size="md" variant="secondary" label="주문 상세" onPress={() => navigate(ORDER_VIEW)} />
        {ended ? null : <MyButton size="md" variant="text" label="환불 요청" onPress={() => navigate(REFUND_PATH)} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },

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
  tile: { flex: 1, alignItems: 'flex-start', gap: 6, borderRadius: 24, paddingLeft: 24, paddingRight: 16, paddingVertical: 24 },
  tileCompact: { flexBasis: '45%' },
  tileValue: { fontSize: 24, lineHeight: 34, fontWeight: '700' },
  tileLabel: { ...MT.bodySBold, color: C.neutral800 },
  premiumOnly: { flexDirection: 'row', gap: 16 },
  premiumOnlyStack: { flexDirection: 'column', gap: 12 },
  premiumItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    borderWidth: 2,
    borderColor: C.purple500,
    borderRadius: 24,
    padding: 24,
  },
  premiumText: { flexShrink: 1, gap: 4 },
  premiumTitle: { fontSize: 24, lineHeight: 34, fontWeight: '700', color: C.purple600 },
  premiumBody: { ...MT.bodyS, color: C.neutral800 },
  premiumChip: { height: 28, paddingHorizontal: 14, borderRadius: 999, backgroundColor: C.purple500, justifyContent: 'center' },
  premiumChipText: { ...MT.caption, fontWeight: '700', color: C.white },

  stages: { flexDirection: 'row', gap: 12 },
  stagesCompact: { flexWrap: 'wrap', rowGap: 16 },
  stage: { flex: 1, minWidth: 0, gap: 12 },
  stageCompact: { flexBasis: '30%' },
  stageBar: { height: 8, borderRadius: 999, backgroundColor: C.neutral200 },
  stageBarDone: { backgroundColor: C.purple500 },
  stageBarNow: { backgroundColor: PURPLE_300 },
  stageLabel: { ...MT.bodySBold, color: C.neutral600 },
  stageLabelDone: { color: C.neutral900 },
  stageLabelNow: { color: C.purple600 },
  stageNow: { ...MT.bodyS, color: C.purple600 },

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
