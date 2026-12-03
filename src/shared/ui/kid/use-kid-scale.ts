import { useMemo } from 'react';
import { useKidViewport } from './kid-viewport';

import { kidBorder, kidPx, kidScale } from './kid-scale';

/** 지금 창 크기에 맞춘 시안 치수 변환기. 순수 계산은 kid-scale.ts에 있다(테스트가 react-native 없이 돌도록 나눴다). */
export type KidScale = { scale: number; k: (value: number) => number; border: (value: number) => number };

export function useKidScale(): KidScale {
  const { width, height } = useKidViewport();
  const scale = kidScale(width, height, width >= 900);
  return useMemo(
    () => ({ scale, k: (value: number) => kidPx(value, scale), border: (value: number) => kidBorder(value, scale) }),
    [scale],
  );
}
