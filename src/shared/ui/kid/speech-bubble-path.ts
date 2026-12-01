export type SpeechBubbleSide = 'left' | 'right' | 'down';

/**
 * 말풍선 꼬리 모양(시안 단위).
 * - at: 꼬리가 붙는 변의 시작 모서리에서 꼬리 가운데까지 거리. 'center'면 변 가운데
 * - width: 꼬리가 말풍선 바깥 테두리와 만나는 폭
 * - reach: 바깥 테두리에서 꼬리 끝까지 거리
 * 옆 꼬리는 위 모서리부터, 아래 꼬리는 왼쪽 모서리부터 잰다.
 */
export type SpeechBubbleTail = { side: SpeechBubbleSide; at: number | 'center'; width: number; reach: number };

type Px = { center: number; half: number; reach: number };
type Point = [number, number];

/**
 * 몸통과 꼬리를 선 하나로 그리는 SVG path(px).
 * 꼬리를 그림 한 장으로 따로 붙이면 꼬리 쪽 둥근 모서리와 이음매가 어긋나 말풍선이 깨져 보였다.
 * 그래서 테두리 전체를 한 번에 그린다.
 * 선은 가운데 정렬로 그리므로 바깥 테두리가 (0,0)~(w,h)에 오도록 선 두께 반만큼 안으로 들여 그린다.
 * 꼬리가 둥근 모서리에 걸치면 모서리 곡선에서 꼬리 끝으로 접선을 그어 시안처럼 매끄럽게 잇는다.
 *
 * 계산은 꼬리가 오른쪽 변에 있는 모양 하나로 하고, 왼쪽과 아래는 돌려서 쓴다.
 */
export function speechBubblePath(w: number, h: number, radius: number, line: number, side: SpeechBubbleSide, tail: Px) {
  // 오른쪽 꼬리 기준 좌표계. 아래 꼬리는 시계 방향 90도, 왼쪽 꼬리는 180도 돌린다.
  const down = side === 'down';
  const cw = down ? h : w;
  const ch = down ? w : h;
  const flipAt = side === 'right' ? tail.center : (down ? w : h) - tail.center;
  const map = (x: number, y: number): Point => (side === 'right' ? [x, y] : down ? [w - y, x] : [w - x, h - y]);

  const s = line / 2;
  const x0 = s, y0 = s, x1 = cw - s, y1 = ch - s;
  const half = Math.max(0, Math.min(tail.half, ch / 2 - s));
  const center = Math.max(s + half, Math.min(ch - s - half, flipAt));
  const r = Math.max(0, Math.min(radius, cw / 2, ch / 2) - s);
  const tip: Point = [x1 + Math.max(0, tail.reach), center];

  const n = (v: number) => Math.round(v * 100) / 100;
  const p = (x: number, y: number) => {
    const [mx, my] = map(x, y);
    return `${n(mx)} ${n(my)}`;
  };
  const arc = (x: number, y: number) => (r > 0 ? `A ${n(r)} ${n(r)} 0 0 1 ${p(x, y)}` : `L ${p(x, y)}`);

  // 원(중심 c, 반지름 r)에 꼬리 끝에서 그은 접선이 닿는 점. sign은 두 접점 중 어느 쪽인지.
  const tangent = (c: Point, sign: 1 | -1): Point => {
    const dx = tip[0] - c[0], dy = tip[1] - c[1];
    const d = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx) + sign * Math.acos(Math.min(1, r / d));
    return [c[0] + r * Math.cos(angle), c[1] + r * Math.sin(angle)];
  };

  const parts = [`M ${p(x0 + r, y0)}`, `L ${p(x1 - r, y0)}`];
  // 위 모서리에서 꼬리로
  if (r > 0 && center - half < y0 + r) {
    const [tx, ty] = tangent([x1 - r, y0 + r], -1);
    parts.push(arc(tx, ty));
  } else {
    parts.push(arc(x1, y0 + r), `L ${p(x1, center - half)}`);
  }
  parts.push(`L ${p(tip[0], tip[1])}`);
  // 꼬리에서 아래 모서리로
  if (r > 0 && center + half > y1 - r) {
    const [tx, ty] = tangent([x1 - r, y1 - r], 1);
    parts.push(`L ${p(tx, ty)}`, arc(x1 - r, y1));
  } else {
    parts.push(`L ${p(x1, center + half)}`, `L ${p(x1, y1 - r)}`, arc(x1 - r, y1));
  }
  parts.push(`L ${p(x0 + r, y1)}`, arc(x0, y1 - r), `L ${p(x0, y0 + r)}`, arc(x0 + r, y0), 'Z');
  return parts.join(' ');
}

/** 시안 단위 꼬리를 px로 바꾼다. 'center'는 변 길이를 알아야 정해진다. */
export function speechBubbleTailPx(tail: SpeechBubbleTail, k: (value: number) => number, w: number, h: number): Px {
  const extent = tail.side === 'down' ? w : h;
  return { center: tail.at === 'center' ? extent / 2 : k(tail.at), half: k(tail.width) / 2, reach: k(tail.reach) };
}
