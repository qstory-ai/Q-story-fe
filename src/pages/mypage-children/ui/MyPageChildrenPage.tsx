import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { EmptyState, ErrorState, Icon, LoadingState, Modal, webColors as C } from '@/shared/ui';
import { messageForError } from '@/shared/api';
import { useAuth, useRoleGuard } from '@/entities/auth';
import { ChildAvatar, formatChildAge, useChildren, type Child } from '@/entities/child';
import { MT, MyButton, MyCard, MyCardHeading, MyPageFrame, myText } from '@/widgets/mypage-layout';

import { ChildEditorCard } from './ChildEditorCard';

type Editor = { mode: 'new' } | { mode: 'edit'; child: Child } | null;

/**
 * IA "[4] 마이페이지 > 아이 관리" 전용 화면. 아이 목록/추가/편집/삭제 네 액션이 모두 여기에
 * 모인다. 모든 CRUD는 ChildrenProvider의 훅을 통과하므로 성공 즉시 이 화면(과 홈의 아이
 * 선택기)이 동시에 리렌더된다.
 *
 * 추가·편집은 온보딩 PAR-01(1783:707)과 같은 카드(ChildEditorCard)를 목록 위에 펼쳐서 한다.
 * 삭제만 확인 모달을 쓴다 - "선택되어 있던 아이를 지우면 첫 아이가 자동 선택"되는 것도
 * ChildrenProvider 안에서 이미 처리된다.
 */
export function MyPageChildrenPage() {
  const navigate = useNavigate();
  const { state } = useAuth();
  const { children, load, removeChild, reload } = useChildren();
  // 마이페이지 홈의 "아이 추가" 칸은 /mypage/children?add=1로 온다. 그때는 추가 카드를 펼친 채로 연다.
  const [searchParams] = useSearchParams();
  const [editor, setEditor] = useState<Editor>(() => (searchParams.get('add') === '1' ? { mode: 'new' } : null));
  const [deleting, setDeleting] = useState<Child | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletingInFlight, setDeletingInFlight] = useState(false);

  useRoleGuard(navigate, ['PARENT']);

  if (state.status !== 'authenticated') return null;

  async function confirmDelete() {
    if (!deleting) return;
    setDeleteError(null);
    setDeletingInFlight(true);
    try {
      await removeChild(deleting.id);
      if (editor?.mode === 'edit' && editor.child.id === deleting.id) setEditor(null);
      setDeleting(null);
    } catch (error: unknown) {
      setDeleteError(messageForError(error, '아이 프로필을 삭제하지 못했어요.'));
    } finally {
      setDeletingInFlight(false);
    }
  }

  const openAdd = () => setEditor({ mode: 'new' });

  return (
    <MyPageFrame
      user={state.user}
      layout={{ kind: 'menu', active: 'children' }}
      title="아이 관리"
      subtitle="아이 프로필을 추가하고 이름, 나이, 아바타와 사진을 바꿀 수 있어요."
      headerRight={editor?.mode === 'new' ? undefined : <MyButton label="아이 추가" icon="plus" onPress={openAdd} />}
      onBack={() => navigate('/mypage')}
    >
      {editor ? (
        <ChildEditorCard
          // 다른 아이를 고르거나 새로 추가로 바꾸면 폼을 remount해 입력과 저장 에러를 함께 초기화한다.
          key={editor.mode === 'edit' ? editor.child.id : 'new'}
          editing={editor.mode === 'edit' ? editor.child : null}
          onClose={() => setEditor(null)}
        />
      ) : null}

      {load.status === 'loading' ? (
        <LoadingState label="아이 프로필을 불러오는 중이에요…" />
      ) : load.status === 'error' ? (
        <ErrorState message={load.message} onRetry={() => { void reload(); }} />
      ) : children.length === 0 ? (
        editor ? null : (
          <EmptyState
            title="등록된 아이가 없어요"
            body="“아이 추가” 버튼으로 첫 아이 프로필을 만들어 보세요."
            cta={{ label: '아이 추가', onPress: openAdd }}
          />
        )
      ) : (
        <MyCard>
          <MyCardHeading title="우리 아이" right={<Text style={myText.muted}>{`${children.length}명`}</Text>} />
          <View style={styles.list}>
            {children.map((child) => (
              <ChildRow
                key={child.id}
                child={child}
                editing={editor?.mode === 'edit' && editor.child.id === child.id}
                onEdit={() => setEditor({ mode: 'edit', child })}
                onDelete={() => {
                  setDeleteError(null);
                  setDeleting(child);
                }}
              />
            ))}
          </View>
        </MyCard>
      )}

      <Modal
        visible={deleting !== null}
        accessibilityLabel="아이 프로필 삭제 확인"
        title={deleting ? `${deleting.name} 프로필을 삭제할까요?` : '아이 프로필 삭제'}
        positiveAction={{
          label: deletingInFlight ? '삭제 중…' : '삭제',
          onPress: confirmDelete,
          disabled: deletingInFlight,
          loading: deletingInFlight,
        }}
        negativeAction={{
          label: '취소',
          onPress: () => setDeleting(null),
          disabled: deletingInFlight,
        }}
      >
        <Text style={styles.deleteBody}>
          이 아이의 프로필과 홈 큐레이션 기록이 함께 정리돼요. 되돌릴 수 없어요.
        </Text>
        {deleteError ? <Text style={styles.errorText}>{deleteError}</Text> : null}
      </Modal>
    </MyPageFrame>
  );
}

/* -------------------------------------------------------------- row */

function ChildRow({
  child,
  editing,
  onEdit,
  onDelete,
}: {
  child: Child;
  editing: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <View style={[styles.row, editing && styles.rowEditing]}>
      <ChildAvatar avatarKey={child.avatarKey} size="sm" />
      <View style={styles.rowBody}>
        <Text style={styles.rowName} numberOfLines={1}>{child.name}</Text>
        <Text style={styles.rowMeta} numberOfLines={1}>{formatChildAge(child)}</Text>
      </View>
      <View style={styles.rowActions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${child.name} 편집`}
          onPress={onEdit}
          style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}
        >
          <Icon name="pencil" size={17} color={C.purple500} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${child.name} 삭제`}
          onPress={onDelete}
          style={({ pressed }) => [styles.actionButton, styles.actionDanger, pressed && styles.pressed]}
        >
          <Icon name="close" size={17} color={C.error} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 72,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: C.neutral200,
    backgroundColor: C.white,
  },
  rowEditing: { borderColor: C.purple500, backgroundColor: C.purple50 },
  rowBody: { flex: 1, minWidth: 0, gap: 2 },
  rowName: { ...MT.bodySBold, color: C.neutral900 },
  rowMeta: { ...MT.caption, fontSize: 14, color: C.neutral500 },
  rowActions: { flexDirection: 'row', gap: 8 },
  actionButton: {
    width: 44,
    height: 44,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.purple50,
  },
  actionDanger: { backgroundColor: C.neutral100 },
  pressed: { opacity: 0.7 },
  deleteBody: { ...MT.bodyS, color: C.neutral700, textAlign: 'center' },
  errorText: { ...MT.caption, color: C.error, textAlign: 'center' },
});
