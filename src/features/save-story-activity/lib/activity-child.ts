/**
 * 활동 결과를 남길 아이. 보호자가 아니거나 아이를 알 수 없으면 null이고 그때는 저장하지 않는다.
 * 주소에 childId가 있고 내 아이면 그 아이를 쓴다(상세에서 방금 고른 아이). 없으면 지금 선택된 아이다.
 */
export function activityChildId(input: {
  isParent: boolean;
  childIds: readonly string[];
  selectedChildId: string | null | undefined;
  requestedChildId?: string | null;
}): string | null {
  if (!input.isParent) return null;
  if (input.requestedChildId && input.childIds.includes(input.requestedChildId)) return input.requestedChildId;
  return input.selectedChildId && input.childIds.includes(input.selectedChildId) ? input.selectedChildId : null;
}
