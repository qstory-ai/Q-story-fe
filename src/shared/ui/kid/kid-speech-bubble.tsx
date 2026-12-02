import { useState, type ReactNode } from 'react';
import { View, type LayoutChangeEvent, type ViewProps } from 'react-native';

import { kidColor } from './kid-ui';
import { useKidScale } from './use-kid-scale';
import { speechBubblePath, speechBubbleTailPx, type SpeechBubbleTail } from './speech-bubble-path';

/**
 * 꼬리 달린 말풍선. 바탕과 테두리를 몸통과 꼬리가 이어진 SVG 한 장으로 그린다.
 * style에는 크기·안쪽 여백·정렬만 준다. 바탕색, 테두리, 둥글기는 props로 받는다.
 * 안쪽 여백은 테두리 바깥에서부터 잰 값을 그대로 쓴다(테두리가 View 테두리가 아니라서 빼지 않는다).
 * shadow를 켜면 꼬리까지 같은 모양으로 아래 그림자가 진다.
 */
export function KidSpeechBubble({
  tail,
  radius,
  line,
  lineColor,
  background = kidColor.white,
  shadow = false,
  style,
  children,
}: {
  tail: SpeechBubbleTail;
  /** 시안 단위 둥글기 */
  radius: number;
  /** 실제 테두리 두께(px). useKidScale().border()로 구한 값 */
  line: number;
  lineColor: string;
  background?: string;
  shadow?: boolean;
  style?: ViewProps['style'];
  children: ReactNode;
}) {
  const { k } = useKidScale();
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSize((prev) => (prev && prev.w === width && prev.h === height ? prev : { w: width, h: height }));
  };
  // 그림이 꼬리와 그림자까지 담도록 사방으로 넉넉히 키운다.
  const margin = Math.ceil(k(tail.reach) + line + k(12));
  return (
    <View onLayout={onLayout} style={[{ position: 'relative', zIndex: 0 }, style]}>
      {size ? (
        <svg
          aria-hidden
          width={size.w + margin * 2}
          height={size.h + margin * 2}
          style={{
            position: 'absolute',
            left: -margin,
            top: -margin,
            zIndex: -1,
            pointerEvents: 'none',
            overflow: 'visible',
            filter: shadow ? `drop-shadow(0px ${k(10)}px 0px ${kidColor.hardShadow})` : undefined,
          }}
        >
          <path
            transform={`translate(${margin} ${margin})`}
            d={speechBubblePath(size.w, size.h, k(radius), line, tail.side, speechBubbleTailPx(tail, k, size.w, size.h))}
            fill={background}
            stroke={lineColor}
            strokeWidth={line}
            strokeLinejoin="round"
          />
        </svg>
      ) : null}
      {children}
    </View>
  );
}
