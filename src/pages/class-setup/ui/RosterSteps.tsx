import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { borderWidth, radius, semanticColors, space, TextareaField, textStyles, webColors as W } from '@/shared/ui';
import {
  ClassLinkBanner,
  ClassLinkButton,
  ClassLinkCard,
  ClassLinkStage,
  ClassLinkTextLink,
  CountChip,
  MAX_CLASS_STUDENTS,
  ROSTER_ISSUE_MESSAGE,
  SegmentTabs,
  duplicateRosterNames,
  emptyRosterRow,
  isFilledRow,
  parseRosterText,
  rosterRowIssues,
  rosterTemplateCsv,
  useClassLinkCompact,
  type RosterDraftRow,
  type RosterRowIssue,
} from '@/widgets/class-link';

const L = semanticColors.light;

type InputTab = 'direct' | 'file' | 'paste';
/** 확인 화면에서 처음부터 보여 줄 줄 수 - 확인이 필요한 줄은 이와 상관없이 다 보인다. */
const REVIEW_PREVIEW_ROWS = 4;

/** 불러온 줄을 붙인다 - 지금 표의 빈 줄은 버리고 적힌 줄 뒤에 잇는다. */
function mergeRows(current: RosterDraftRow[], imported: RosterDraftRow[]) {
  return [...current.filter(isFilledRow), ...imported];
}

function downloadTemplate() {
  if (typeof document === 'undefined') return;
  const blob = new Blob([rosterTemplateCsv()], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'Q-Story-반-명단-양식.csv';
  anchor.click();
  URL.revokeObjectURL(url);
}

/** CLS-02 우리 반 아이들을 등록해 주세요 - 직접 입력·파일·붙여넣기. */
export function RegisterStep({
  rows,
  onChange,
  existingCount,
  onBack,
  onNext,
}: {
  rows: RosterDraftRow[];
  onChange: (rows: RosterDraftRow[]) => void;
  existingCount: number;
  onBack: () => void;
  onNext: () => void;
}) {
  const [tab, setTab] = useState<InputTab>('direct');
  const [pasted, setPasted] = useState('');
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const compact = useClassLinkCompact();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const filledCount = rows.filter(isFilledRow).length;

  function applyImport(text: string) {
    const imported = parseRosterText(text);
    if (imported.length === 0) {
      setImportNotice('불러올 줄을 찾지 못했어요. 이름, 뒷자리, 출생연도 순서로 적혀 있는지 확인해 주세요.');
      return;
    }
    onChange(mergeRows(rows, imported));
    setImportNotice(`${imported.length}명을 불러왔어요. 표에서 확인해 주세요.`);
    setPasted('');
    setTab('direct');
  }

  return (
    <ClassLinkStage
      title="우리 반 아이들을 등록해 주세요"
      subtitle="이름과 보호자 연락처 뒤 4자리만 있으면 돼요. 뒷자리는 보호자 확인용으로만 쓰여요."
      onBack={onBack}
      footer={<ClassLinkButton label="등록 내용 확인하기 →" onPress={onNext} disabled={filledCount === 0} />}
    >
      <ClassLinkCard style={!compact && styles.registerCardWide}>
        <View style={styles.toolbar}>
          <SegmentTabs
            accessibilityLabel="등록 방법"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'direct', label: '직접 입력' },
              { value: 'file', label: '엑셀 파일로 한 번에' },
              { value: 'paste', label: '명단 붙여넣기' },
            ]}
          />
          <ClassLinkTextLink label="엑셀 양식 내려받기 ↓" onPress={downloadTemplate} />
        </View>
        {importNotice ? <ClassLinkBanner tone="info" title={importNotice} /> : null}
        {tab === 'direct' ? (
          <>
            <RosterTable
              rows={rows}
              existingCount={existingCount}
              onChange={onChange}
              showIssues={false}
              birthYearLabel="출생연도"
              rowGap={8}
            />
            <Pressable
              accessibilityRole="button"
              onPress={() => onChange([...rows, emptyRosterRow()])}
              style={({ pressed }) => [styles.addRow, !compact && styles.addRowWide, pressed && styles.addRowPressed]}
            >
              <Text style={[styles.addRowLabel, !compact && styles.addRowLabelWide]}>+ 한 줄 추가</Text>
            </Pressable>
          </>
        ) : tab === 'file' ? (
          <View style={styles.importBox}>
            <Text style={styles.importText}>
              엑셀에서 다른 이름으로 저장 › CSV(쉼표로 분리)로 저장한 파일을 올려 주세요. 칸 순서는 번호, 아이 이름, 보호자 연락처 뒤
              4자리, 출생연도예요.
            </Text>
            <ClassLinkButton label="CSV 파일 고르기" variant="secondary" onPress={() => fileRef.current?.click()} />
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.txt,text/csv,text/plain"
              style={{ display: 'none' }}
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = '';
                if (file) {
                  void file.text().then(applyImport, () => setImportNotice('파일을 읽지 못했어요. 다시 골라 주세요.'));
                }
              }}
            />
          </View>
        ) : (
          <View style={styles.importBox}>
            <TextareaField
              label="명단 붙여넣기"
              description="엑셀이나 한글 표에서 이름, 뒷자리, 출생연도 칸을 그대로 복사해 붙여 넣어 주세요. 한 줄에 한 명이에요."
              value={pasted}
              onChangeText={setPasted}
              placeholder={'김서연\t5821\t2020\n박지호\t1194\t2020'}
            />
            <ClassLinkButton label="붙여넣은 명단 불러오기" variant="secondary" onPress={() => applyImport(pasted)} disabled={pasted.trim() === ''} />
          </View>
        )}
        <Text style={[styles.footnote, !compact && styles.footnoteWide]}>
          {`지금 ${filledCount}명 입력 · 한 반에 ${MAX_CLASS_STUDENTS}명까지 등록할 수 있어요. 보호자에게는 이름 가운데 글자가 가려져 보여요 (예: 김*연).`}
        </Text>
      </ClassLinkCard>
    </ClassLinkStage>
  );
}

/** CLS-03 N명을 확인해 주세요 - 확인이 필요한 줄만 고치면 바로 등록. */
export function ReviewStep({
  rows,
  onChange,
  existingCount,
  submitting,
  error,
  onBack,
  onSubmit,
}: {
  rows: RosterDraftRow[];
  onChange: (rows: RosterDraftRow[]) => void;
  existingCount: number;
  submitting: boolean;
  error: string | null;
  onBack: () => void;
  onSubmit: (ready: RosterDraftRow[]) => void;
}) {
  const compact = useClassLinkCompact();
  const [expanded, setExpanded] = useState(false);
  const filled = rows.filter(isFilledRow);
  const issuesByKey = new Map(filled.map((row) => [row.key, rosterRowIssues(row)]));
  const issueCount = filled.filter((row) => (issuesByKey.get(row.key) ?? []).length > 0).length;
  const readyCount = filled.length - issueCount;
  const duplicates = duplicateRosterNames(filled);
  const duplicateNames = new Set(duplicates.map((entry) => entry.name));
  const overCapacity = existingCount + filled.length > MAX_CLASS_STUDENTS;

  // 확인이 필요한 줄과 같은 이름 줄은 늘 보이고, 나머지는 앞에서부터 몇 줄만 보인다.
  const important = (row: RosterDraftRow) =>
    (issuesByKey.get(row.key) ?? []).length > 0 || duplicateNames.has(row.name.replace(/\s+/g, ''));
  const importantCount = filled.filter(important).length;
  const visibleKeys = new Set<string>();
  let shownPlain = 0;
  for (const row of filled) {
    if (expanded || important(row)) {
      visibleKeys.add(row.key);
    } else if (shownPlain < REVIEW_PREVIEW_ROWS - importantCount) {
      visibleKeys.add(row.key);
      shownPlain += 1;
    }
  }
  const hiddenCount = filled.length - visibleKeys.size;

  return (
    <ClassLinkStage
      title={`${filled.length}명을 확인해 주세요`}
      subtitle="확인이 필요한 줄만 고치면 바로 등록할 수 있어요."
      onBack={onBack}
      footer={
        <>
          <ClassLinkButton
            label={`${filled.length}명 등록하기 →`}
            onPress={() => onSubmit(filled)}
            disabled={issueCount > 0 || overCapacity || filled.length === 0}
            loading={submitting}
          />
          <ClassLinkButton label="다시 고치기" variant="secondary" onPress={onBack} disabled={submitting} />
        </>
      }
    >
      <ClassLinkCard style={!compact && styles.reviewCardWide}>
        <View style={styles.chips}>
          <CountChip tone="brand" label={`전체 ${filled.length}명`} />
          <CountChip label={`바로 등록 가능 ${readyCount}명`} />
          {issueCount > 0 ? <CountChip tone="error" label={`확인 필요 ${issueCount}건`} /> : null}
        </View>
        {duplicates.map((entry) => (
          <ClassLinkBanner
            key={entry.name}
            tone="info"
            title={`같은 이름이 ${entry.numbers.length}명 있어요 · ${entry.name} (${entry.numbers.map((n) => `${existingCount + n}번`).join(', ')})`}
            body="출석번호와 보호자 연락처 뒷자리가 달라서 각각 등록돼요. 보호자 화면에서는 번호로 구분해요."
          />
        ))}
        {overCapacity ? (
          <ClassLinkBanner
            tone="error"
            title={`한 반에 ${MAX_CLASS_STUDENTS}명까지 등록할 수 있어요`}
            body={`지금 반에 ${existingCount}명이 있어요. ${MAX_CLASS_STUDENTS - existingCount}명까지만 더 등록해 주세요.`}
          />
        ) : null}
        {error ? <ClassLinkBanner tone="error" title={error} /> : null}
        <RosterTable
          rows={filled}
          existingCount={existingCount}
          visibleKeys={visibleKeys}
          onChange={(next) => onChange(next)}
          showIssues
          birthYearLabel="출생연도 (선택)"
          rowGap={16}
        />
        {hiddenCount > 0 ? <ClassLinkTextLink label={`나머지 ${hiddenCount}명 펼쳐 보기 ▾`} onPress={() => setExpanded(true)} /> : null}
      </ClassLinkCard>
    </ClassLinkStage>
  );
}

/** 등록 표 - 번호 / 아이 이름 * / 보호자 연락처 뒤 4자리 * / 출생연도 / 삭제(또는 확인할 점). */
function RosterTable({
  rows,
  existingCount,
  visibleKeys,
  onChange,
  showIssues,
  birthYearLabel,
  rowGap,
}: {
  rows: RosterDraftRow[];
  existingCount: number;
  visibleKeys?: Set<string>;
  onChange: (rows: RosterDraftRow[]) => void;
  showIssues: boolean;
  birthYearLabel: string;
  /** 넓은 화면에서 줄 사이 간격(시안: 등록 8, 확인 16). */
  rowGap: number;
}) {
  const compact = useClassLinkCompact();
  if (!compact) {
    return <RosterTableWide rows={rows} existingCount={existingCount} visibleKeys={visibleKeys} onChange={onChange} showIssues={showIssues} birthYearLabel={birthYearLabel} rowGap={rowGap} />;
  }
  const update = (key: string, patch: Partial<RosterDraftRow>) =>
    onChange(rows.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  const remove = (key: string) => onChange(rows.filter((row) => row.key !== key));

  return (
    <View accessibilityRole="list" style={styles.table}>
      <View style={styles.headerRow}>
        <Text style={[styles.headerCell, styles.numberCell]}>번호</Text>
        <Text style={[styles.headerCell, styles.nameCell]}>아이 이름 *</Text>
        <Text style={[styles.headerCell, styles.phoneCell]}>보호자 연락처 뒤 4자리 *</Text>
        <Text style={[styles.headerCell, styles.yearCell]}>{birthYearLabel}</Text>
        <View style={[styles.actionCell, compact && styles.actionCellCompact]} />
      </View>
      {rows.map((row, index) => {
        if (visibleKeys && !visibleKeys.has(row.key)) return null;
        const number = existingCount + index + 1;
        const issues: RosterRowIssue[] = showIssues ? rosterRowIssues(row) : [];
        const has = (issue: RosterRowIssue) => issues.includes(issue);
        return (
          <View key={row.key} accessibilityRole="none" style={[styles.row, issues.length > 0 && styles.rowIssue]}>
            <Text style={[styles.cellText, styles.numberCell, issues.length > 0 && styles.issueText]}>{number}</Text>
            <TextInput
              accessibilityLabel={`${number}번 아이 이름`}
              value={row.name}
              onChangeText={(name) => update(row.key, { name })}
              placeholder="이름"
              maxLength={20}
              style={[styles.input, styles.nameCell, has('name') && styles.inputIssue]}
            />
            <TextInput
              accessibilityLabel={`${number}번 보호자 연락처 뒤 4자리`}
              value={row.phoneLast4}
              onChangeText={(text) => update(row.key, { phoneLast4: text.replace(/\D/g, '').slice(0, 4) })}
              placeholder="1234"
              keyboardType="number-pad"
              inputMode="numeric"
              maxLength={4}
              style={[styles.input, styles.phoneCell, has('phoneLast4') && styles.inputIssue]}
            />
            <TextInput
              accessibilityLabel={`${number}번 출생연도`}
              value={row.birthYear}
              onChangeText={(text) => update(row.key, { birthYear: text.replace(/\D/g, '').slice(0, 4) })}
              placeholder="2020"
              keyboardType="number-pad"
              inputMode="numeric"
              maxLength={4}
              style={[styles.input, styles.yearCell, has('birthYear') && styles.inputIssue]}
            />
            <View style={[styles.actionCell, compact && styles.actionCellCompact]}>
              {issues.length > 0 ? (
                <Text style={styles.issueMessage}>{ROSTER_ISSUE_MESSAGE[issues[0]]}</Text>
              ) : (
                <Pressable accessibilityRole="button" accessibilityLabel={`${number}번 줄 삭제`} hitSlop={8} onPress={() => remove(row.key)}>
                  {({ pressed }) => <Text style={[styles.remove, pressed && styles.removePressed]}>삭제</Text>}
                </Pressable>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** 넓은 화면 등록 표 - 시안 CLS/학생 행(1.2배): 칸 폭 360 · 288 · 216, 높이 57.6. */
function RosterTableWide({
  rows,
  existingCount,
  visibleKeys,
  onChange,
  showIssues,
  birthYearLabel,
  rowGap,
}: {
  rows: RosterDraftRow[];
  existingCount: number;
  visibleKeys?: Set<string>;
  onChange: (rows: RosterDraftRow[]) => void;
  showIssues: boolean;
  birthYearLabel: string;
  rowGap: number;
}) {
  const update = (key: string, patch: Partial<RosterDraftRow>) =>
    onChange(rows.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  const remove = (key: string) => onChange(rows.filter((row) => row.key !== key));

  return (
    <View accessibilityRole="list" style={[wide.table, { gap: rowGap }]}>
      <View style={wide.headerRow}>
        <Text style={[wide.headerCell, wide.numberHead]}>번호</Text>
        <Text style={[wide.headerCell, wide.nameHead]}>아이 이름 *</Text>
        <Text style={[wide.headerCell, wide.phoneHead]}>보호자 연락처 뒤 4자리 *</Text>
        <Text style={[wide.headerCell, wide.yearHead]}>{birthYearLabel}</Text>
      </View>
      {rows.map((row, index) => {
        if (visibleKeys && !visibleKeys.has(row.key)) return null;
        const number = existingCount + index + 1;
        const issues: RosterRowIssue[] = showIssues ? rosterRowIssues(row) : [];
        const has = (issue: RosterRowIssue) => issues.includes(issue);
        return (
          <View key={row.key} accessibilityRole="none" style={[wide.row, issues.length > 0 && wide.rowIssue]}>
            <View style={wide.numberBox}>
              <Text style={[wide.number, issues.length > 0 && wide.issueText]}>{number}</Text>
            </View>
            <TextInput
              accessibilityLabel={`${number}번 아이 이름`}
              value={row.name}
              onChangeText={(name) => update(row.key, { name })}
              placeholder="이름"
              placeholderTextColor={W.neutral500}
              maxLength={20}
              style={[wide.input, wide.nameInput, has('name') && wide.inputIssue]}
            />
            <TextInput
              accessibilityLabel={`${number}번 보호자 연락처 뒤 4자리`}
              value={row.phoneLast4}
              onChangeText={(text) => update(row.key, { phoneLast4: text.replace(/\D/g, '').slice(0, 4) })}
              placeholder="1234"
              placeholderTextColor={W.neutral500}
              keyboardType="number-pad"
              inputMode="numeric"
              maxLength={4}
              style={[wide.input, wide.phoneInput, has('phoneLast4') && wide.inputIssue]}
            />
            <TextInput
              accessibilityLabel={`${number}번 출생연도`}
              value={row.birthYear}
              onChangeText={(text) => update(row.key, { birthYear: text.replace(/\D/g, '').slice(0, 4) })}
              placeholder="2020"
              placeholderTextColor={W.neutral500}
              keyboardType="number-pad"
              inputMode="numeric"
              maxLength={4}
              style={[wide.input, wide.yearInput, has('birthYear') && wide.inputIssue]}
            />
            <View style={wide.action}>
              {issues.length > 0 ? (
                <Text style={wide.issueMessage}>{ROSTER_ISSUE_MESSAGE[issues[0]]}</Text>
              ) : (
                <Pressable accessibilityRole="button" accessibilityLabel={`${number}번 줄 삭제`} hitSlop={8} onPress={() => remove(row.key)}>
                  {({ pressed }) => <Text style={[wide.remove, pressed && styles.removePressed]}>삭제</Text>}
                </Pressable>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const ROW_GAP = 14.4;
const wide = StyleSheet.create({
  table: { width: '100%' },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: space[16], paddingHorizontal: space[16], height: 28.8 },
  headerCell: { fontSize: 17, lineHeight: 26, fontWeight: '700', color: W.neutral700 },
  numberHead: { width: 57.6, textAlign: 'center' },
  nameHead: { width: 360, paddingLeft: space[20] },
  phoneHead: { width: 288, paddingLeft: space[20] },
  yearHead: { width: 216, paddingLeft: space[20] },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ROW_GAP,
    paddingHorizontal: ROW_GAP,
    paddingVertical: 4.8,
    borderRadius: 28.8,
  },
  rowIssue: { backgroundColor: W.orange100 },
  numberBox: { width: 57.6, alignItems: 'center' },
  number: { fontSize: 24, lineHeight: 36, fontWeight: '700', color: W.neutral700 },
  issueText: { color: W.orange700 },
  input: {
    height: 57.6,
    paddingHorizontal: 19.2,
    borderRadius: radius.rounded,
    borderWidth: 1.2,
    borderColor: W.neutral200,
    backgroundColor: W.neutral50,
    fontSize: 24,
    lineHeight: 36,
    color: W.neutral900,
  },
  nameInput: { width: 360 },
  phoneInput: { width: 288 },
  yearInput: { width: 216 },
  inputIssue: { borderWidth: borderWidth[2], borderColor: W.orange700, color: W.orange700 },
  action: { flex: 1, minWidth: 0, alignItems: 'flex-end' },
  issueMessage: { fontSize: 20.4, lineHeight: 31.2, fontWeight: '700', color: W.orange700, textAlign: 'right' },
  remove: { fontSize: 20.4, lineHeight: 31.2, fontWeight: '700', color: W.neutral500 },
});

const styles = StyleSheet.create({
  toolbar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space[16] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[8] },
  table: { gap: space[12] },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: space[12], paddingHorizontal: space[12] },
  headerCell: { ...textStyles.desktop.bodySmall, fontWeight: '600', color: L.text.secondary },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[12], paddingHorizontal: space[12], paddingVertical: space[4], borderRadius: radius.rounded },
  rowIssue: { backgroundColor: L.bg.errorSubtle },
  numberCell: { width: space[40], textAlign: 'center' },
  nameCell: { flex: 3, minWidth: 0 },
  phoneCell: { flex: 2.4, minWidth: 0 },
  yearCell: { flex: 1.8, minWidth: 0 },
  actionCell: { flex: 2.4, minWidth: 0, alignItems: 'flex-end' },
  actionCellCompact: { flex: 1.6 },
  cellText: { ...textStyles.desktop.bodyLarge, color: L.text.secondary },
  input: {
    height: space[56],
    paddingHorizontal: space[16],
    borderRadius: radius.rounded,
    borderWidth: borderWidth[1],
    borderColor: L.border.secondary,
    backgroundColor: L.bg.secondary,
    ...textStyles.desktop.bodyLarge,
    color: L.text.primary,
  },
  inputIssue: { borderColor: L.border.error, borderWidth: borderWidth[2], backgroundColor: L.bg.primary, color: L.text.error },
  issueText: { color: L.text.error },
  issueMessage: { ...textStyles.desktop.bodySmall, fontWeight: '700', color: L.text.error, textAlign: 'right' },
  remove: { ...textStyles.desktop.bodySmall, color: L.text.tertiary },
  removePressed: { color: L.text.primary },
  addRow: {
    alignSelf: 'flex-start',
    paddingHorizontal: space[20],
    paddingVertical: space[8],
    borderRadius: radius.rounded,
    borderWidth: borderWidth[2],
    borderStyle: 'dashed',
    borderColor: L.border.brandSubtle,
  },
  addRowPressed: { backgroundColor: L.bg.brandSubtle },
  addRowLabel: { ...textStyles.desktop.bodySmall, fontWeight: '700', color: L.text.link },
  importBox: { gap: space[16], alignItems: 'flex-start' },
  importText: { ...textStyles.desktop.body, color: L.text.secondary },
  footnote: { ...textStyles.desktop.bodySmall, color: L.text.tertiary },
  // 넓은 화면(시안 CLS-02·03) 카드 여백과 간격.
  registerCardWide: { paddingHorizontal: space[48], paddingVertical: space[40], gap: space[8] },
  reviewCardWide: { gap: space[16] },
  addRowWide: { paddingHorizontal: space[24], borderColor: W.neutral300 },
  addRowLabelWide: { fontSize: 17, lineHeight: 26, color: W.purple600 },
  footnoteWide: { fontSize: 17, lineHeight: 26, color: W.neutral500 },
});
