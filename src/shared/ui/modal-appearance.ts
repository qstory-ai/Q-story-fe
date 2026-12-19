import { borderWidth, overlay, radius, semanticColors, shadow } from './tokens';

/** 딤은 배경색에만 적용한다. 창·버튼까지 흐려지는 부모 opacity는 사용하지 않는다. */
export const modalBackdropStyle = { backgroundColor: overlay.backdrop } as const;

/** 큐돌이가 먼저 묻는 질문(개입 질문) 때 쓰는 50% 딤. */
export const focusBackdropStyle = { backgroundColor: overlay.focus } as const;

/** 일반 확인창·입력창·리포트 시트의 공통 표면. 크기와 배치는 각 창에서 정한다. */
export const modalSurfaceStyle = {
  backgroundColor: semanticColors.light.bg.primary,
  borderRadius: radius[32],
  borderWidth: borderWidth[1],
  borderColor: semanticColors.light.border.secondary,
  ...shadow(5),
} as const;
