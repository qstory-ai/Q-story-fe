import { useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { Icon, kidAsset, kidWebColor, webColors as C } from '@/shared/ui';
import type { IssuedCredential } from '@/entities/credential';
import { CredentialCard } from '@/widgets/credential';
import { DashCard, DashCover, dashText } from '@/widgets/parent-dashboard-kit';

import {
  credentialSubtitle,
  credentialTitle,
  formatWorkDate,
  workCaption,
  workChipTone,
  workMadeLine,
  type LibraryView,
  type LibraryWork,
  type WorkPaper,
} from '../model/my-works';

export type MyWork = LibraryWork<IssuedCredential>;

/** 시안 색 가운데 공용 색표에 같은 이름이 없는 것. */
const TONE = {
  sky: { bg: '#f1f9ff', fg: '#4299d8' },
  pink: { bg: '#fff2f5', fg: '#ff6685' },
  orange: { bg: '#fff5ef', fg: kidWebColor.orange600 },
  gray: { bg: '#f3f0f7', fg: kidWebColor.neutral600 },
} as const;
const PURPLE200 = '#d5c5f5';

const VIEWS: ReadonlyArray<{ value: LibraryView; label: string }> = [
  { value: 'shelf', label: '책장' },
  { value: 'works', label: '내 작품' },
];

/** 머리 카드 오른쪽 「책장 | 내 작품」 전환(시안 WEB/전환 탭 · 서재 3028:5683). */
export function LibraryViewSwitch({ view, onChange }: { view: LibraryView; onChange: (view: LibraryView) => void }) {
  return (
    <View accessibilityRole="tablist" accessibilityLabel="서재 보기" style={styles.switch}>
      {VIEWS.map((entry) => {
        const selected = entry.value === view;
        return (
          <Pressable
            key={entry.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(entry.value)}
            style={[styles.switchItem, selected && styles.switchItemActive]}
          >
            <Text style={[styles.switchLabel, selected && styles.switchLabelActive]}>{entry.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Chip({ label, tone }: { label: string; tone: keyof typeof TONE }) {
  return (
    <View style={[styles.chip, { backgroundColor: TONE[tone].bg }]}>
      <Text style={[styles.chipText, { color: TONE[tone].fg }]}>{label}</Text>
    </View>
  );
}

/** 작품이 없을 때(시안 LIB-06). 큐돌이 · 안내 · 「동화 고르러 가기」. */
export function MyWorksEmpty({ compact, onPickStory }: { compact: boolean; onPickStory: () => void }) {
  return (
    <DashCard style={[styles.emptyCard, compact && styles.cardCompact]}>
      <Image source={{ uri: kidAsset('activity-author/qdori-celebrate.png') }} accessibilityIgnoresInvertColors style={styles.emptyArt} />
      <Text style={styles.emptyTitle}>아직 만든 작품이 없어요</Text>
      <Text style={styles.emptyBody}>동화를 끝까지 읽고 독후활동을 하면 신문, 동화, 로봇이 여기에 모여요.</Text>
      <Pressable accessibilityRole="button" onPress={onPickStory} style={({ pressed }) => [styles.bigPrimary, pressed && styles.pressed]}>
        <Text style={styles.bigPrimaryText}>동화 고르러 가기</Text>
      </Pressable>
    </DashCard>
  );
}

/**
 * 작품 목록(시안 LIB-07). 제목 「{아이}의 작품 N개」 아래 작품 카드가 한 줄에 셋씩 놓인다.
 * 쪽 번호는 부르는 쪽(LibraryPage)이 들고 있다. 창 폭이 넓은 화면 기준을 넘으면 AppNavShell이 틀을 바꿔 이 목록을
 * 새로 그리는데, 여기 state로 두면 그때마다 1쪽으로 돌아갔다.
 */
export function MyWorksList({ works, childName, width, compact, page, onPageChange, onOpen }: {
  works: MyWork[];
  childName: string | null;
  width: number;
  compact: boolean;
  page: number;
  onPageChange: (page: number) => void;
  onOpen: (work: MyWork) => void;
}) {
  const columns = width >= 1100 ? 3 : width >= 700 ? 2 : 1;
  const inner = width - (compact ? 40 : 88) - 2;
  const cardWidth = Math.floor((inner - WORK_GAP * (columns - 1)) / columns);
  const pageCount = Math.max(1, Math.ceil(works.length / WORKS_PER_PAGE));
  const current = Math.min(page, pageCount - 1);
  const shown = works.slice(current * WORKS_PER_PAGE, (current + 1) * WORKS_PER_PAGE);
  return (
    <DashCard style={[styles.listCard, compact && styles.cardCompact]}>
      <View style={styles.listHeadRow}>
        <View style={styles.listHead}>
          <Text accessibilityRole="header" style={styles.listTitle}>{childName ? `${childName}의 작품` : '내 작품'}</Text>
          <Text style={styles.listCount}>{`${works.length}개`}</Text>
        </View>
        {pageCount > 1 ? <WorksPager page={current} pageCount={pageCount} onChange={onPageChange} /> : null}
      </View>
      <View style={styles.workGrid}>
        {shown.map((work) => (
          <WorkCard key={work.id} work={work} width={cardWidth} onPress={() => onOpen(work)} />
        ))}
      </View>
    </DashCard>
  );
}

const WORKS_PER_PAGE = 3;

/** 작품 넘기기(시안 WEB/작품 넘기기 3305:11554). 작품이 4개 이상이면 제목 오른쪽에 놓이고 3개씩 넘긴다. 첫 쪽 · 마지막 쪽에서는 그쪽 버튼이 꺼진다. */
function WorksPager({ page, pageCount, onChange }: { page: number; pageCount: number; onChange: (page: number) => void }) {
  const canPrev = page > 0;
  const canNext = page < pageCount - 1;
  return (
    <View style={styles.pager}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="이전 작품"
        accessibilityState={{ disabled: !canPrev }}
        disabled={!canPrev}
        onPress={() => onChange(page - 1)}
        style={({ pressed }) => [styles.pagerButton, !canPrev && styles.pagerButtonOff, pressed && styles.pressed]}
      >
        <Icon name="chevronLeft" size={24} color={canPrev ? kidWebColor.purple600 : C.neutral400} />
      </Pressable>
      <Text style={styles.pagerText}>{`${page + 1} / ${pageCount}`}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="다음 작품"
        accessibilityState={{ disabled: !canNext }}
        disabled={!canNext}
        onPress={() => onChange(page + 1)}
        style={({ pressed }) => [styles.pagerButton, !canNext && styles.pagerButtonOff, pressed && styles.pressed]}
      >
        <Icon name="chevronRight" size={24} color={canNext ? kidWebColor.purple600 : C.neutral400} />
      </Pressable>
    </View>
  );
}

/** 작품 카드(시안 WEB/작품 카드). 그림 · 칩(활동, 자격증 있음) · 제목 · 책 이름과 날짜. 누르면 크게 보기로 간다. */
function WorkCard({ work, width, onPress }: { work: MyWork; width: number; onPress: () => void }) {
  const artHeight = Math.round(Math.min(300, ((width - 40) * 300) / 458));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${work.title} 크게 보기`}
      onPress={onPress}
      style={({ pressed }) => [styles.workCard, { width }, pressed && styles.pressed]}
    >
      <DashCover uri={work.imageUrl} width={width - 42} height={artHeight} radius={16} label={`${work.title} 그림`} />
      <View style={styles.chips}>
        <Chip label={work.label} tone={workChipTone(work.kind)} />
        {work.credential ? <Chip label="자격증 있음" tone="gray" /> : null}
      </View>
      <Text numberOfLines={2} style={styles.workTitle}>{work.title}</Text>
      <Text numberOfLines={1} style={styles.workCaption}>{workCaption(work.bookTitle, work.createdAt)}</Text>
    </Pressable>
  );
}

/**
 * 작품 크게 보기(시안 LIB-08 신문 · LIB-09 동화 · LIB-10 로봇).
 * 왼쪽 1200 칸에 작품, 오른쪽 400 칸에 정보 · 내려받기 · 인쇄하기 · 자격증 · 한 번 더 만들기가 놓인다. 좁으면 위아래로 쌓는다.
 */
export function WorkDetail({ work, owner, width, onBack, onDownload, onPrint, onAgain }: {
  work: MyWork;
  owner: string;
  width: number;
  onBack: () => void;
  onDownload: () => void;
  onPrint: () => void;
  onAgain: () => void;
}) {
  const [credentialOpen, setCredentialOpen] = useState(false);
  const stacked = width < 1100;
  const areaWidth = stacked ? width : Math.min(1200, width - 400 - 32);
  return (
    <View style={styles.detail}>
      <Pressable accessibilityRole="link" accessibilityLabel="내 작품으로 돌아가기" onPress={onBack} style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
        <Icon name="chevronLeft" size={22} color={kidWebColor.purple600} />
        <Text style={styles.backText}>내 작품</Text>
      </Pressable>
      <View style={[styles.detailRow, stacked && styles.detailRowStacked]}>
        <View style={{ width: areaWidth, maxWidth: '100%' }}>
          {work.paper ? (
            <PaperSheet paper={work.paper} title={work.title} body={work.body} bookTitle={work.bookTitle} imageUrl={work.imageUrl} owner={owner} createdAt={work.createdAt} width={areaWidth} />
          ) : (
            <WorkSheet work={work} width={areaWidth} />
          )}
        </View>
        <View style={[styles.info, stacked ? styles.infoStacked : null]}>
          <View style={styles.chips}>
            <Chip label={work.label} tone={workChipTone(work.kind)} />
          </View>
          <Text style={styles.infoTitle}>{work.title}</Text>
          <Text style={styles.infoCaption}>{`${workMadeLine(work.bookTitle)}\n${formatWorkDate(work.createdAt)}`}</Text>
          <View style={styles.infoButtons}>
            <Pressable accessibilityRole="button" onPress={onDownload} style={({ pressed }) => [styles.widePrimary, pressed && styles.pressed]}>
              <Text style={styles.widePrimaryText}>내려받기</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={onPrint} style={({ pressed }) => [styles.wideSecondary, pressed && styles.pressed]}>
              <Text style={styles.wideSecondaryText}>인쇄하기</Text>
            </Pressable>
          </View>
          {work.credential ? (
            <View style={styles.credentialBox}>
              <Text style={styles.credentialTitle}>{credentialTitle(work.kind, work.credential.rendered.cardTitle)}</Text>
              <Text style={styles.credentialBody}>이 작품을 만들고 받았어요.</Text>
              <Pressable accessibilityRole="button" onPress={() => setCredentialOpen(true)} style={({ pressed }) => [styles.midSecondary, pressed && styles.pressed]}>
                <Text style={styles.midSecondaryText}>자격증 보기</Text>
              </Pressable>
            </View>
          ) : null}
          <Pressable accessibilityRole="button" onPress={onAgain} style={({ pressed }) => [styles.again, pressed && styles.pressed]}>
            <Text style={styles.againText}>한 번 더 만들기</Text>
            <Icon name="chevronRight" size={18} color={kidWebColor.purple600} />
          </Pressable>
        </View>
      </View>
      {work.credential ? (
        <CredentialPopup
          visible={credentialOpen}
          credential={work.credential}
          title={credentialTitle(work.kind, work.credential.rendered.cardTitle)}
          subtitle={credentialSubtitle(work.kind, work.house)}
          onClose={() => setCredentialOpen(false)}
        />
      ) : null}
    </View>
  );
}

/** 동화 · 로봇 작품 칸(시안 LIB-09 · LIB-10). 그림 1120×630, 제목, 이름표 줄. */
function WorkSheet({ work, width }: { work: MyWork; width: number }) {
  const narrow = width < 700;
  const pad = narrow ? 20 : 40;
  const art = width - pad * 2 - 2;
  return (
    <View style={[styles.sheet, { padding: pad, borderRadius: narrow ? 24 : 32 }]}>
      <DashCover uri={work.imageUrl} width={art} height={Math.round((art * 630) / 1120)} radius={24} label={`${work.title} 그림`} />
      <Text style={styles.sheetTitle}>{work.title}</Text>
      {work.rows.map((row, index) => (
        <View key={`${index}-${row.label}`} style={[styles.row, narrow && styles.rowNarrow]}>
          <Text style={styles.rowLabel}>{row.label}</Text>
          <Text style={styles.rowValue}>{row.value}</Text>
        </View>
      ))}
      {work.rows.length === 0 && work.body ? <Text style={styles.rowValue}>{work.body}</Text> : null}
    </View>
  );
}

/**
 * 신문 지면(시안 LIB-08 큐스토리 어린이신문 2642:1320, 1200 너비).
 * 꼬마 기자단 화면의 PaperSheet와 같은 틀이다. 그 컴포넌트는 기자단 페이지 안에 있어 서재(같은 pages 층)에서 쓸 수 없어서
 * 시안 값으로 다시 그렸다. 칸 너비에 맞춰 글과 여백을 함께 줄인다.
 */
function PaperSheet({ paper, title, body, bookTitle, imageUrl, owner, createdAt, width }: {
  paper: WorkPaper; title: string; body: string; bookTitle: string | null; imageUrl: string | null; owner: string; createdAt: string; width: number;
}) {
  const s = Math.max(0.42, Math.min(1, width / 1200));
  const k = (value: number) => Math.round(value * s * 10) / 10;
  const narrow = width < 700;
  const t = (size: number, weight: '400' | '700' | '800', color: string, lineHeight = 1.3) => ({ fontSize: k(size), lineHeight: k(size * lineHeight), fontWeight: weight, color });
  const rule = (height: number, color: string = C.neutral900) => <View style={{ alignSelf: 'stretch', height: Math.max(1, k(height)), backgroundColor: color }} />;
  const date = formatWorkDate(createdAt).replace(/ \(.\)$/, '');
  const quote = paper.thought
    ? { label: '기자의 생각 한마디', text: paper.thought.startsWith('기자님') ? paper.thought : `“${paper.thought}”`, by: `— ${owner} 기자` }
    : paper.editorComment ? { label: '편집장 한마디', text: `“${paper.editorComment}”`, by: '큐돌이 편집장' } : null;
  const columns = { flexDirection: narrow ? 'column' : 'row' } as const;
  return (
    <View
      accessibilityLabel={`큐스토리 어린이신문. ${title}`}
      style={[
        styles.paper,
        { borderWidth: Math.max(2, k(6)), borderRadius: k(24), paddingTop: k(44), paddingBottom: k(48), paddingHorizontal: narrow ? 16 : k(56), gap: k(22) },
        { boxShadow: `0px ${k(10)}px 0px rgba(0,0,0,0.25)` } as never,
      ]}
    >
      <View style={styles.between}>
        <Text style={t(22, '800', C.purple500)}>Q-STORY PRESS</Text>
        <Text style={t(22, '700', C.neutral500)}>{date}</Text>
      </View>
      <View style={[styles.center, { gap: k(12) }]}>
        <Text accessibilityRole="header" style={[t(narrow ? 60 : 84, '700', C.neutral900, 1.2), styles.centerText]}>큐스토리 어린이신문</Text>
        <Text style={[t(24, '700', C.neutral500), styles.centerText]}>궁금한 이야기를 직접 물어보고 발견해요!</Text>
      </View>
      {rule(5)}
      {bookTitle ? <Text style={t(22, '700', C.neutral800)}>{`《${bookTitle}》 특별호`}</Text> : null}
      {rule(2)}
      <View style={{ alignSelf: 'stretch', backgroundColor: C.purple500, paddingHorizontal: k(20), paddingVertical: k(8) }}>
        <Text style={t(24, '700', C.white)}>1면 · 특별 취재</Text>
      </View>
      <Text style={t(60, '700', C.neutral900, 1.25)}>{title}</Text>
      <View style={[columns, { gap: k(40), alignItems: 'flex-start' }]}>
        <View style={{ width: narrow ? '100%' : k(640), gap: k(12) }}>
          <DashCover uri={imageUrl} width={narrow ? width - 40 : k(640)} height={narrow ? Math.round(((width - 40) * 420) / 640) : k(420)} radius={12} label={paper.caption || title} />
          {paper.caption ? <Text style={t(20, '400', C.neutral500)}>{`▲ ${paper.caption}`}</Text> : null}
        </View>
        <View style={{ flex: narrow ? undefined : 1, gap: k(16), alignSelf: 'stretch' }}>
          {paper.sectionLabel ? <Text style={t(22, '700', C.purple500)}>{paper.sectionLabel}</Text> : null}
          {rule(2, C.purple500)}
          <Text style={t(26, '400', C.neutral900, 1.65)}>{body}</Text>
        </View>
      </View>
      {rule(1, C.neutral300)}
      <Text style={t(30, '800', C.purple500)}>{`${owner} 기자가 ${paper.guestName}에게 물어봤어요!`}</Text>
      <View style={[columns, { gap: k(24) }]}>
        {paper.interviews.map((turn, index) => (
          <View key={`${index}:${turn.question}`} style={{ flex: narrow ? undefined : 1, backgroundColor: C.purple50, borderRadius: k(24), padding: k(24), gap: k(16) }}>
            <Text style={t(20, '700', C.purple500)}>{`Q${index + 1}`}</Text>
            <Text style={t(26, '700', C.neutral900, 1.45)}>{`“${turn.question}”`}</Text>
            <View style={{ backgroundColor: '#dcf7e8', borderRadius: k(12), paddingHorizontal: k(20), paddingVertical: k(16), gap: k(8) }}>
              <Text style={t(20, '800', '#45996c')}>{`A. ${paper.guestName}`}</Text>
              <Text style={t(24, '700', C.neutral900, 1.5)}>{turn.answer}</Text>
            </View>
          </View>
        ))}
      </View>
      <View style={[columns, { gap: k(24) }]}>
        {quote ? (
          <View style={{ flex: narrow ? undefined : 1, backgroundColor: '#ffe5d4', borderRadius: k(24), paddingHorizontal: k(32), paddingVertical: k(28), gap: k(12) }}>
            <Text style={t(22, '800', '#b84e0d')}>{quote.label}</Text>
            <Text style={t(32, '800', C.neutral900, 1.45)}>{quote.text}</Text>
            <Text style={t(22, '700', C.neutral800)}>{quote.by}</Text>
          </View>
        ) : <View style={{ flex: 1 }} />}
        <View style={{ width: narrow ? '100%' : k(360), backgroundColor: C.neutral100, borderRadius: k(24), padding: k(28), gap: k(14) }}>
          <Text style={t(22, '800', C.neutral800)}>이 신문을 만든 사람들</Text>
          {[
            ['취재 기자', owner, C.purple500],
            ['인터뷰', paper.guestName, '#45996c'],
            ['편집장', '큐돌이', C.purple500],
          ].map(([label, name, color]) => (
            <View key={label} style={styles.between}>
              <Text style={t(22, '700', C.neutral500)}>{label}</Text>
              <Text style={t(24, '800', color)}>{name}</Text>
            </View>
          ))}
        </View>
      </View>
      {rule(5)}
      <View style={styles.between}>
        <Text style={t(22, '700', C.neutral500)}>내가 직접 질문하고 완성한 신문</Text>
        <Text style={t(22, '800', C.purple500)}>Q-STORY</Text>
      </View>
    </View>
  );
}

/**
 * 자격증 보기(시안 LIB-11). 화면을 덮는 창 안에 서버가 발급한 자격증 카드를 그대로 보여 준다.
 * 닫으면 작품 크게 보기로 돌아온다.
 */
function CredentialPopup({ visible, credential, title, subtitle, onClose }: {
  visible: boolean; credential: IssuedCredential; title: string; subtitle: string; onClose: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const compact = width < 700;
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.scrim}>
        <Pressable accessibilityLabel="닫기" accessibilityRole="button" onPress={onClose} style={StyleSheet.absoluteFill} />
        <View accessibilityViewIsModal style={[styles.popup, { maxHeight: height - 48, padding: compact ? 24 : 56, borderRadius: compact ? 32 : 48 }]}>
          <ScrollView contentContainerStyle={styles.popupContent}>
            <View style={styles.popupHead}>
              <Text accessibilityRole="header" style={[styles.popupTitle, compact && { fontSize: 30, lineHeight: 40 }]}>{title}</Text>
              <Text style={styles.popupSubtitle}>{subtitle}</Text>
            </View>
            <CredentialCard content={credential.rendered} compact={compact} />
          </ScrollView>
          <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={onClose} style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
            <Icon name="close" size={24} color={C.neutral700} />
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const WORK_GAP = 24;

const styles = StyleSheet.create({
  cardCompact: { paddingHorizontal: 20, paddingVertical: 20, gap: 18, borderRadius: 24 },
  switch: { flexDirection: 'row', gap: 4, padding: 6, borderRadius: 999, backgroundColor: '#f3f0f7' },
  switchItem: { minHeight: 56, justifyContent: 'center', paddingHorizontal: 28, paddingVertical: 13, borderRadius: 999 },
  switchItemActive: { backgroundColor: C.purple500 },
  switchLabel: { ...dashText.bodyM, color: kidWebColor.neutral600 },
  switchLabelActive: { color: C.neutral50 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 999 },
  chipText: { fontSize: 17, lineHeight: 26, fontWeight: '700' },
  emptyCard: { alignItems: 'center', gap: 20, paddingVertical: 72, paddingHorizontal: 44 },
  emptyArt: { width: 220, height: 220 },
  emptyTitle: { ...dashText.h4, color: C.neutral900, textAlign: 'center' },
  emptyBody: { ...dashText.bodyMRegular, color: kidWebColor.neutral600, textAlign: 'center' },
  bigPrimary: { minHeight: 64, justifyContent: 'center', paddingHorizontal: 32, borderRadius: 999, backgroundColor: C.purple500 },
  bigPrimaryText: { ...dashText.bodyLBold, color: C.neutral50 },
  listCard: { gap: 28, paddingTop: 40, paddingBottom: 44, paddingHorizontal: 44 },
  listHead: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  listHeadRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 },
  pager: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  pagerButton: { width: 56, height: 56, borderRadius: 999, borderWidth: 2, borderColor: PURPLE200, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' },
  pagerButtonOff: { borderWidth: 0, backgroundColor: C.neutral100 },
  pagerText: { ...dashText.bodyM, color: C.neutral700 },
  listTitle: { ...dashText.h4, color: C.neutral900 },
  listCount: { ...dashText.bodyMRegular, color: kidWebColor.neutral600 },
  workGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: WORK_GAP },
  workCard: {
    gap: 16,
    paddingTop: 20,
    paddingHorizontal: 20,
    paddingBottom: 24,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: C.neutral200,
    backgroundColor: C.white,
  },
  workTitle: { ...dashText.bodyLBold, color: C.neutral900 },
  workCaption: { ...dashText.bodySRegular, color: kidWebColor.neutral600, marginTop: -8 },
  detail: { gap: 24 },
  back: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, minHeight: 46 },
  backText: { ...dashText.bodyMRegular, color: kidWebColor.purple600 },
  detailRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 32 },
  detailRowStacked: { flexDirection: 'column' },
  sheet: { gap: 24, borderWidth: 1, borderColor: C.neutral200, backgroundColor: C.white },
  sheetTitle: { ...dashText.h3, color: C.neutral900 },
  row: { flexDirection: 'row', gap: 20, paddingHorizontal: 24, paddingVertical: 18, borderRadius: 16, backgroundColor: C.neutral50 },
  rowNarrow: { flexDirection: 'column', gap: 6 },
  rowLabel: { width: 120, ...dashText.bodyM, color: kidWebColor.purple600 },
  rowValue: { flex: 1, ...dashText.bodyM, color: C.neutral800 },
  info: {
    width: 400,
    gap: 16,
    paddingHorizontal: 32,
    paddingVertical: 36,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: C.neutral200,
    backgroundColor: C.white,
  },
  infoStacked: { width: '100%' },
  infoTitle: { ...dashText.h3s, color: C.neutral900 },
  infoCaption: { ...dashText.bodySRegular, color: kidWebColor.neutral600 },
  infoButtons: { gap: 10 },
  widePrimary: { minHeight: 64, alignItems: 'center', justifyContent: 'center', borderRadius: 999, backgroundColor: C.purple500 },
  widePrimaryText: { ...dashText.bodyM, color: C.white },
  wideSecondary: { minHeight: 64, alignItems: 'center', justifyContent: 'center', borderRadius: 999, borderWidth: 2, borderColor: PURPLE200, backgroundColor: C.white },
  wideSecondaryText: { ...dashText.bodyM, color: kidWebColor.purple600 },
  credentialBox: { gap: 12, padding: 20, borderRadius: 20, backgroundColor: C.purple50 },
  credentialTitle: { ...dashText.bodyM, color: C.neutral900 },
  credentialBody: { ...dashText.bodySRegular, color: kidWebColor.neutral600 },
  midSecondary: { minHeight: 56, alignItems: 'center', justifyContent: 'center', borderRadius: 999, borderWidth: 2, borderColor: PURPLE200, backgroundColor: C.white },
  midSecondaryText: { ...dashText.bodyS, color: kidWebColor.purple600 },
  again: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4, paddingTop: 8, minHeight: 44 },
  againText: { ...dashText.bodyS, color: kidWebColor.purple600 },
  paper: { alignSelf: 'stretch', borderColor: C.neutral500, backgroundColor: '#fffdf8' },
  between: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  center: { alignItems: 'center' },
  centerText: { textAlign: 'center' },
  scrim: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: 'rgba(39,34,45,0.55)' },
  popup: { width: 980, maxWidth: '100%', backgroundColor: '#fffcef' },
  popupContent: { alignItems: 'center', gap: 40 },
  popupHead: { alignItems: 'center', gap: 12, paddingHorizontal: 56 },
  popupTitle: { fontSize: 40, lineHeight: 52, fontWeight: '800', color: C.neutral900, textAlign: 'center' },
  popupSubtitle: { ...dashText.bodyL, color: C.neutral700, textAlign: 'center' },
  close: {
    position: 'absolute',
    top: 24,
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#5a5062',
    backgroundColor: C.white,
  },
  pressed: { opacity: 0.9, transform: [{ scale: 0.98 }] },
});
