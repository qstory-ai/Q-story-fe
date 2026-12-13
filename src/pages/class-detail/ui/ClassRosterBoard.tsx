import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { borderWidth, radius, semanticColors, space, textStyles, webColors as W } from '@/shared/ui';
import type { ClassLinkRequest, ClassStudentResponse } from '@/entities/auth';
import {
  ClassLinkBanner,
  ClassLinkButton,
  ClassLinkCard,
  ClassLinkTextLink,
  Seat,
  SeatGrid,
  SegmentTabs,
  useClassLinkCompact,
} from '@/widgets/class-link';

const L = semanticColors.light;

type Filter = 'all' | 'connected' | 'waiting';

/**
 * 반 관리 출석표(반 연동 시안 CLS-05) - 보호자 연결 현황을 출석 자리로 보여 주고, 자리를 누르면 그 학생 상세·보호자
 * 연결 해제를 고른다. 오른쪽에는 반 리포트 안내와 아이 추가 버튼, 위에는 보호자가 보낸 연결 요청(수락·거절)이 붙는다.
 */
export function ClassRosterBoard({
  students,
  readOnly,
  canOpenStudent,
  linkRequests,
  decidingRequestId,
  requestError,
  onDecideRequest,
  onOpenStudent,
  onUnlink,
  onResendInvite,
  onOpenReports,
  onEditRoster,
}: {
  students: ClassStudentResponse[];
  readOnly: boolean;
  canOpenStudent: boolean;
  linkRequests: ClassLinkRequest[];
  decidingRequestId: string | null;
  requestError: string | null;
  onDecideRequest: (request: ClassLinkRequest, decision: 'accept' | 'reject') => void;
  onOpenStudent: (studentId: string) => void;
  onUnlink: (student: ClassStudentResponse) => void;
  onResendInvite: (() => void) | null;
  onOpenReports: () => void;
  onEditRoster: (() => void) | null;
}) {
  const compact = useClassLinkCompact();
  const [filter, setFilter] = useState<Filter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const numbered = students.map((student, index) => ({ student, number: index + 1 }));
  const connected = numbered.filter(({ student }) => student.status === 'CONFIRMED');
  const waitingCount = numbered.length - connected.length;
  const visible =
    filter === 'connected'
      ? connected
      : filter === 'waiting'
        ? numbered.filter(({ student }) => student.status !== 'CONFIRMED')
        : numbered;
  const selected = numbered.find(({ student }) => student.id === selectedId) ?? null;

  return (
    <ClassLinkCard style={[styles.split, compact ? styles.splitCompact : styles.splitWide]}>
      <View style={styles.main}>
        {linkRequests.length > 0 ? (
          <View style={styles.requests}>
            <Text accessibilityRole="header" style={styles.requestsTitle}>
              {`보호자 연결 요청 ${linkRequests.length}건`}
            </Text>
            {linkRequests.map((request) => (
              <View key={request.id} style={styles.requestRow}>
                <Text style={styles.requestText}>
                  {`${request.parentDisplayName ?? '보호자'}님이 ${request.studentName} 학생과 연결을 요청했어요`}
                  {request.childName && request.childName !== request.studentName ? ` (아이 이름 ${request.childName})` : ''}
                </Text>
                <View style={styles.requestActions}>
                  <ClassLinkButton
                    label="수락"
                    onPress={() => onDecideRequest(request, 'accept')}
                    loading={decidingRequestId === request.id}
                    disabled={decidingRequestId !== null}
                    accessibilityLabel={`${request.studentName} 연결 요청 수락`}
                  />
                  <ClassLinkButton
                    label="거절"
                    variant="secondary"
                    onPress={() => onDecideRequest(request, 'reject')}
                    disabled={decidingRequestId !== null}
                    accessibilityLabel={`${request.studentName} 연결 요청 거절`}
                  />
                </View>
              </View>
            ))}
            {requestError ? <ClassLinkBanner tone="error" title={requestError} /> : null}
          </View>
        ) : null}
        <View style={[styles.toolbar, !compact && styles.toolbarWide]}>
          <SegmentTabs
            accessibilityLabel="보호자 연결 상태로 보기"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: `전체 ${numbered.length}` },
              { value: 'connected', label: `연결됨 ${connected.length}` },
              { value: 'waiting', label: `대기 ${waitingCount}` },
            ]}
          />
          {onResendInvite && waitingCount > 0 ? (
            <ClassLinkTextLink label="대기 중인 보호자에게 안내 다시 보내기 →" onPress={onResendInvite} />
          ) : null}
        </View>
        {numbered.length === 0 ? (
          <Text style={styles.empty}>아직 출석표에 아이가 없어요. 오른쪽 아이 추가로 우리 반 아이들을 등록해 주세요.</Text>
        ) : visible.length === 0 ? (
          <Text style={styles.empty}>{filter === 'connected' ? '아직 연결된 보호자가 없어요.' : '모든 보호자가 연결됐어요.'}</Text>
        ) : (
          <SeatGrid accessibilityLabel="우리 반 출석표">
            {visible.map(({ student, number }) => {
              const isConnected = student.status === 'CONFIRMED';
              return (
                <Seat
                  key={student.id}
                  number={number}
                  name={student.name}
                  status={isConnected ? '연결됨 ✓' : '대기 중'}
                  tone={student.id === selectedId ? 'selected' : isConnected ? 'connected' : 'waiting'}
                  onPress={() => setSelectedId((current) => (current === student.id ? null : student.id))}
                  accessibilityLabel={`${number}번 ${student.name}, ${isConnected ? '보호자 연결됨' : '보호자 대기 중'}`}
                />
              );
            })}
          </SeatGrid>
        )}
        {selected ? (
          <View style={styles.selected} accessibilityLiveRegion="polite">
            <View style={styles.selectedText}>
              <Text style={styles.selectedTitle}>{`${selected.number}번 ${selected.student.name} · ${selected.student.ageBand}`}</Text>
              <Text style={styles.selectedMeta}>
                {selected.student.parentDisplayName ? `보호자 ${selected.student.parentDisplayName}` : '아직 보호자가 들어오지 않았어요'}
                {selected.student.guardianPhoneLast4 ? ` · 보호자 번호 뒷자리 ${selected.student.guardianPhoneLast4}` : ''}
              </Text>
            </View>
            <View style={styles.selectedActions}>
              {canOpenStudent ? (
                <ClassLinkButton label="학생 상세 보기" variant="secondary" onPress={() => onOpenStudent(selected.student.id)} />
              ) : null}
              {/* 반 코드로 남의 아이를 골라 이을 수 있어 담임·원장이 잘못된 연결을 끊는다(be#43). 지난 반·지난 담임은 못 끊는다. */}
              {!readOnly && selected.student.status === 'CONFIRMED' && selected.student.parentDisplayName ? (
                <ClassLinkButton label="보호자 연결 해제" variant="quiet" onPress={() => onUnlink(selected.student)} />
              ) : null}
            </View>
          </View>
        ) : null}
      </View>
      <View style={[styles.side, compact ? styles.sideCompact : styles.sideWide]}>
        <View style={[styles.reportPanel, !compact && styles.reportPanelWide]}>
          <Text accessibilityRole="header" style={[styles.reportTitle, !compact && styles.reportTitleWide]}>
            반 리포트 보내기
          </Text>
          <Text style={[styles.reportBody, !compact && styles.reportBodyWide]}>
            {`연결된 보호자 ${connected.length}명에게 반 전체 소식과 아이마다 다른 개인 리포트를 한 번에 보내요.`}
          </Text>
          <Text style={[styles.reportCheck, !compact && styles.reportCheckWide]}>✓ 반 전체 소식 · 모두 같은 내용</Text>
          <Text style={[styles.reportCheck, !compact && styles.reportCheckWide]}>✓ 아이별 개인 리포트 · 그 아이 보호자에게만</Text>
          <ClassLinkButton label="리포트 보내기 →" onPress={onOpenReports} />
        </View>
        {waitingCount > 0 ? (
          <Text style={[styles.sideNote, !compact && styles.sideNoteWide]}>{`대기 중인 ${waitingCount}명은 연결되면 지난 리포트도 받아볼 수 있어요.`}</Text>
        ) : null}
        {onEditRoster ? <ClassLinkButton label="아이 추가 · 정보 수정" variant="secondary" onPress={onEditRoster} /> : null}
      </View>
    </ClassLinkCard>
  );
}

const styles = StyleSheet.create({
  split: { flexDirection: 'row', alignItems: 'flex-start', gap: space[32] },
  splitCompact: { flexDirection: 'column', alignItems: 'stretch' },
  main: { flex: 1, minWidth: 0, gap: space[20] },
  toolbar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space[12] },
  empty: { ...textStyles.desktop.body, color: L.text.tertiary },
  requests: {
    gap: space[12],
    padding: space[20],
    borderRadius: radius[24],
    borderWidth: borderWidth[2],
    borderColor: L.border.brandSubtle,
    backgroundColor: L.bg.brandSubtle,
  },
  requestsTitle: { ...textStyles.desktop.bodyLarge, fontWeight: '700', color: L.text.interactive.selected },
  requestRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space[12] },
  requestText: { flex: 1, minWidth: 220, ...textStyles.desktop.body, color: L.text.primary },
  requestActions: { flexDirection: 'row', gap: space[8] },
  selected: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[16],
    padding: space[20],
    borderRadius: radius[24],
    backgroundColor: L.bg.secondary,
  },
  selectedText: { flex: 1, minWidth: 220, gap: space[4] },
  selectedTitle: { ...textStyles.desktop.bodyLarge, fontWeight: '700', color: L.text.primary },
  selectedMeta: { ...textStyles.desktop.bodySmall, color: L.text.secondary },
  selectedActions: { flexDirection: 'row', flexWrap: 'wrap', gap: space[8] },
  side: { width: 340, gap: space[16] },
  sideCompact: { width: '100%' },
  reportPanel: {
    gap: space[12],
    padding: space[24],
    borderRadius: radius[24],
    borderWidth: borderWidth[2],
    borderColor: L.border.interactive.primary.default,
    backgroundColor: L.bg.brandSubtle,
  },
  reportTitle: { ...textStyles.desktop.heading4, fontWeight: '700', color: L.text.primary },
  reportBody: { ...textStyles.desktop.bodySmall, color: L.text.secondary },
  reportCheck: { ...textStyles.desktop.bodySmall, fontWeight: '600', color: L.text.primary },
  sideNote: { ...textStyles.desktop.bodySmall, color: L.text.tertiary },

  // 넓은 화면(시안 CLS-05): 왼쪽 출석표 960, 오른쪽 332, 리포트 상자는 옅은 보라에 보라 테두리 2.
  splitWide: { gap: 48 },
  toolbarWide: { marginBottom: 6 },
  sideWide: { width: 332, gap: 20 },
  reportPanelWide: { gap: 8, padding: 28, borderRadius: 32, borderColor: W.purple500, backgroundColor: W.purple50 },
  reportTitleWide: { fontSize: 24, lineHeight: 34, fontWeight: '700', color: W.neutral900 },
  reportBodyWide: { fontSize: 17, lineHeight: 26, color: W.neutral700 },
  reportCheckWide: { fontSize: 17, lineHeight: 26, fontWeight: '700', color: W.neutral900 },
  sideNoteWide: { fontSize: 17, lineHeight: 26, color: W.neutral500 },
});
