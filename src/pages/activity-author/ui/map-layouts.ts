import { kidColor } from '@/shared/ui';

/**
 * 「나만의 동화 지도」 동화별 배치.
 * 지도 컴포넌트(StoryMap)는 배치만 받아 그리고, 길·섬·회차 자리 같은 동화마다 다른 것은 여기서 정한다.
 * 좌표는 모두 1920×1080 시안 기준이다. 새 동화는 MapLayout 하나를 만들어 LAYOUTS 에 storyId 로 넣으면 된다.
 * 따로 없는 동화는 회차를 한 줄로 늘어놓는 기본 배치(헨젤과 그레텔 시안)를 쓴다.
 */

export type MapRect = { left: number; top: number; width: number; height: number };
/** 코드로 그리는 둥근 막대(기본 배치의 길). */
export type MapBar = MapRect & { radius: number; color: string };
/** 길·섬·이름표 그림. 회차와 장면 자리 아래에 깔린다. */
export type MapPicture = MapRect & { asset: string; opacity?: number };
/** 그림이 없는 이름표. 말풍선 그림 위에 글자를 얹는다. */
export type MapNameTag = MapRect & { bubble: string; text: string };
/** 장면 자리. 원(120) 왼쪽 위 좌표와 이름이 붙는 곳. below 는 장면 그림 원 아래에 이름, inside 는 그림 없이 원 가운데에 이름이다. */
export type MapSpot = { left: number; top: number; label: 'below' | 'inside' };

export type MapGeometry = {
  bars: MapBar[];
  pictures: MapPicture[];
  nameTags: MapNameTag[];
  /** 원래 이야기 회차 원(120) 왼쪽 위. future 는 아직 안 간 회차(흐린 원)다. */
  chapters: { left: number; top: number; future?: boolean }[];
  /** [장면 1, 장면 2] 자리. */
  stops: [MapSpot, MapSpot];
  /** 늘 물음표로 남는 자리(그 다음 이야기). */
  extras: { left: number; top: number }[];
  /** 지금 볼(만들) 장면 자리에 보라 빛을 깐다. */
  glow: boolean;
};

export type MapInput = {
  /** activity-context 의 scenes 개수. */
  chapters: number;
  /** 장면 1이 갈라지는 회차(0부터). */
  branchAt: number;
  /** 아이가 고른 장면 2 테마(섬 이름 등). 고르기 전이면 없다. */
  destination?: string;
};

export type MapLayout = {
  /** 지도의 장면 자리 이름. [장면 1, 장면 2] */
  stopLabels: [string, string];
  /** 팝업 태그. [장면 1, 장면 2] */
  tags: [string, string];
  /** 팝업 아래 "○○의 마지막 장면이야", "○○ 1/3" 에 들어갈 이름. */
  captions: [string, string];
  geometry: (input: MapInput) => MapGeometry;
};

const DISC = 120;

/**
 * 기본 배치(헨젤과 그레텔 지도 1896:3958 · 1896:3810).
 * 회차를 가로 한 줄 길에 고르게 놓고, 장면 1은 고른 회차 아래로, 장면 2는 마지막 회차 뒤로 단다.
 */
const straightLayout: MapLayout = {
  stopLabels: ['바꾼 이야기', '뒷이야기'],
  tags: ['바꾼 이야기', '뒷이야기'],
  captions: ['바꾼 이야기', '뒷이야기'],
  geometry: ({ chapters, branchAt }) => {
    const left = 260;
    const y = 440;
    const count = Math.max(1, chapters);
    const gap = count > 1 ? 1200 / (count - 1) : 0;
    const xOf = (index: number) => left + gap * index;
    const branchX = xOf(Math.min(Math.max(0, branchAt), count - 1));
    const endX = xOf(count - 1);
    return {
      bars: [
        { left, top: 426, width: endX - left, height: 28, radius: 14, color: kidColor.ivory },
        { left: endX, top: 430, width: 240, height: 20, radius: 10, color: kidColor.purple300 },
        { left: branchX - 4, top: 500, width: 8, height: 130, radius: 4, color: kidColor.purple300 },
      ],
      pictures: [],
      nameTags: [],
      chapters: Array.from({ length: count }, (_, index) => ({ left: xOf(index) - DISC / 2, top: y - DISC / 2 })),
      stops: [
        { left: branchX - DISC / 2, top: 640, label: 'below' },
        { left: endX + 240 - DISC / 2, top: 384, label: 'below' },
      ],
      extras: [],
      glow: false,
    };
  },
};

/**
 * 나 대신 좀 자 줘!(두두와 단이) 배치(피그마 02 1565:2448, 13 1565:2300).
 * 1~8장이 구불구불한 길을 지나고, 9~11장은 소파섬으로 가는 흐린 길에 남는다.
 * 8장 뒤로 새 장면 두 자리가 갈라지고, 그 다음 물음표가 고른 섬(과자 섬 등)으로 이어진다.
 * 길 그림이 8장 갈림에 맞춰 그려져 있어 회차 자리는 고정이다.
 */
const SLEEP_CHAPTERS: [number, number][] = [
  [130, 760], [350, 760], [570, 760], [570, 540], [360, 540], [160, 540], [270, 310], [480, 310], [800, 260], [1020, 260], [1240, 260],
];
const SLEEP_BRANCH = 7;
/** 섬 그림이 있는 테마. 없는 섬은 분홍 말풍선에 이름만 쓴다. */
const SLEEP_ISLANDS: Record<string, { label: string }> = {
  '과자 섬': { label: 'activity-author/map-sleep-label-candy.webp' },
};

const sleepLayout: MapLayout = {
  stopLabels: ['새 장면', '새 장면'],
  tags: ['나의 동화', '나의 동화'],
  captions: ['이야기', '이야기'],
  geometry: ({ chapters, destination }) => {
    const island = destination ? SLEEP_ISLANDS[destination] : undefined;
    const pictures: MapPicture[] = [
      { asset: 'activity-author/map-sleep-path.svg', left: 0, top: 0, width: 1920, height: 1080 },
      { asset: 'activity-author/map-sleep-sofa-island.webp', left: 1446.02, top: 22.28, width: 659.13, height: 659.13 },
      { asset: 'activity-author/map-sleep-label-sofa.webp', left: 1495, top: 340, width: 133, height: 109 },
    ];
    // 섬을 고르기 전에는 과자 섬을 흐리게 깔아 둔다(시안 02). 고른 뒤 과자 섬이면 진하게 이름표까지 단다.
    if (!destination || island) pictures.push({ asset: 'activity-author/map-sleep-candy-island.webp', left: 1300, top: 615, width: 820, height: 546.67, opacity: island ? 1 : 0.25 });
    if (island) pictures.push({ asset: island.label, left: 1370, top: 789, width: 224, height: 109 });
    const nameTags: MapNameTag[] = destination && !island
      ? [{ bubble: 'activity-author/map-bubble-pink.svg', text: destination, left: 1366.67, top: 785.47, width: 230.4, height: 115.71 }]
      : [];
    return {
      bars: [],
      pictures,
      nameTags,
      chapters: SLEEP_CHAPTERS.slice(0, Math.max(1, chapters)).map(([left, top], index) => ({ left, top, future: index > SLEEP_BRANCH })),
      stops: [
        { left: 760, top: 420, label: 'inside' },
        { left: 990, top: 420, label: 'inside' },
      ],
      extras: [{ left: 1240, top: 580 }],
      glow: true,
    };
  },
};

const LAYOUTS: Record<string, MapLayout> = {
  SLEEP: sleepLayout,
};

export function mapLayoutOf(storyId: string | undefined): MapLayout {
  return (storyId && LAYOUTS[storyId]) || straightLayout;
}
