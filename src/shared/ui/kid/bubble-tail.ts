import { useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';

export type BubbleTailSide = 'left' | 'right' | 'down';

/**
 * 시안에서 내려받은 꼬리 SVG 한 장의 모양(디자인 단위).
 * 꼬리는 밑변 없이 두 변만 그은 선이고, 밑변 쪽이 말풍선 안으로 조금 들어가 겹친다.
 * - depth/along: SVG의 바깥 방향 길이와 변을 따라가는 길이(옆 꼬리면 width/height, 아래 꼬리면 height/width)
 * - tip: 꼭짓점 바깥 여유, gap: 밑변 안쪽 여유, cross: 밑변 양 끝 여유(모두 선 두께 때문에 생긴 여백)
 * - reach: 말풍선 바깥 테두리에서 꼭짓점까지 거리, offset: 꼬리 SVG가 놓이는 변 위치(시안 좌표)
 */
export type BubbleTailSpec = {
  side: BubbleTailSide;
  offset: number;
  reach: number;
  depth: number;
  along: number;
  tip: number;
  gap: number;
  cross: number;
};

/**
 * 꼬리를 그릴 자리와, 꼬리 선이 말풍선 바깥 테두리를 지나는 구간을 계산한다.
 * k는 화면 배율, line은 실제 테두리 두께(px)다.
 */
export function bubbleTailGeometry(spec: BubbleTailSpec, k: (value: number) => number, line: number) {
  const { side, offset, reach, depth, along, tip, gap, cross } = spec;
  const run = depth - tip - gap; // 밑변에서 꼭짓점까지
  const half = along / 2 - cross; // 밑변 반 길이
  const inside = run - reach; // 밑변이 바깥 테두리보다 안으로 들어간 깊이
  const center = offset - cross + along / 2; // 꼬리 밑변 가운데
  // 꼬리 선이 바깥 테두리를 지나는 곳. 여기서부터 꼬리가 말풍선 밖으로 나간다.
  const halfAtEdge = (half * reach) / run;
  const start = k(center - halfAtEdge) - line / 2;
  const length = k(halfAtEdge * 2) + line;
  // 위치는 테두리 안쪽(padding box) 기준이다.
  const out = -k(reach + tip) - line;
  const at = k(offset - cross) - line;
  const image = side === 'left' ? { left: out, top: at } : side === 'right' ? { right: out, top: at } : { bottom: out, left: at };
  const size = side === 'down' ? { width: k(along), height: k(depth) } : { width: k(depth), height: k(along) };
  // 꼬리 선 중 테두리 안쪽까지 들어온 토막을 말풍선 바탕색으로 덮는다.
  const patchDepth = Math.max(0, k(inside) - line) + line;
  const patchAt = k(center - half) - line - line;
  const patchLength = k(half * 2) + line * 2;
  const patch =
    side === 'left' ? { left: 0, top: patchAt, width: patchDepth, height: patchLength }
      : side === 'right' ? { right: 0, top: patchAt, width: patchDepth, height: patchLength }
        : { bottom: 0, left: patchAt, height: patchDepth, width: patchLength };
  return { image: { ...size, ...image }, patch, start, length };
}

export type BubbleTailGeometry = ReturnType<typeof bubbleTailGeometry>;

/**
 * 꼬리가 붙는 쪽의 모서리 둥글기.
 * 꼬리가 둥근 모서리에 걸치면 꼬리 끝과 모서리 곡선 사이가 움푹 패여 말풍선이 깨져 보인다.
 * 그래서 꼬리 쪽 모서리는 꼬리가 시작하는 곳까지만 둥글린다.
 * start는 바깥 테두리 모서리부터 꼬리가 시작하는 거리, length는 꼬리가 테두리를 차지하는 길이다.
 * extent는 꼬리가 붙는 변의 길이다(옆 꼬리면 높이, 아래 꼬리면 너비). 아직 모르면 null이다.
 */
export function bubbleTailCorners(side: BubbleTailSide, radius: number, start: number, length: number, extent: number | null) {
  const before = Math.max(0, Math.min(radius, start));
  const after = extent == null ? radius : Math.max(0, Math.min(radius, extent - start - length));
  if (side === 'left') return { borderTopLeftRadius: before, borderBottomLeftRadius: after };
  if (side === 'right') return { borderTopRightRadius: before, borderBottomRightRadius: after };
  return { borderBottomLeftRadius: before, borderBottomRightRadius: after };
}

/** 말풍선 크기를 재서 꼬리 쪽 모서리 둥글기를 준다. 말풍선 View에 onLayout과 corners를 붙인다. */
export function useBubbleTail(spec: BubbleTailSpec, k: (value: number) => number, line: number, radius: number) {
  const [extent, setExtent] = useState<number | null>(null);
  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    const next = spec.side === 'down' ? width : height;
    setExtent((prev) => (prev === next ? prev : next));
  };
  const geometry = bubbleTailGeometry(spec, k, line);
  const corners = bubbleTailCorners(spec.side, radius, geometry.start, geometry.length, extent);
  return { onLayout, corners, geometry };
}
