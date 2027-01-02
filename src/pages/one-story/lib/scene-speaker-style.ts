const avatar = (name: string) => `${import.meta.env?.BASE_URL ?? '/'}avatars/${name}.webp`;

/**
 * 자막 바에 말하는 등장인물을 보여 주는 표.
 * 피그마 「수정화면1: 스토리 낭독자 구분」(2365:6578)의 단이(2367:2665)·두두(2367:2692)와
 * 「자막 바/화자 표시 (헨젤과 그레텔)」 컴포넌트(2427:2721) 값을 그대로 옮겼다.
 * - color: 이름표 바탕과 자막 바 테두리(700). tint: 얼굴 칸 바탕(100, 마녀만 neutral 200).
 * - face가 있으면 자막 바 왼쪽 196 칸에 얼굴을 넣는다. 얼굴은 바 위로 튀어나온다. 없으면 이름표와 테두리 색만 바꾼다.
 * - 해설·큐돌이(-SPK-NARRATOR, -SPK-GUIDE)처럼 표에 없는 화자는 흰 자막 바 그대로다(시안 2365:6494).
 */
export type SceneSpeakerStyle = {
  displayName: string;
  color: string;
  tint: string;
  face?: SpeakerFace;
};

/**
 * 얼굴 그림을 놓는 자리. 치수는 모두 1920 기준이고 자막 바 바깥 왼쪽 아래 모서리(테두리 포함)에서 잰다.
 * - frame: 얼굴을 자르는 칸. 왼쪽 아래만 bottomLeftRadius로 둥글게 자른다.
 * - image: frame 안에서 그림이 놓이는 자리. 없으면 frame을 꽉 채운다. flip이면 좌우를 뒤집는다(시안이 뒤집어 둔 그림).
 */
export type SpeakerFace = (
  | { uri: string }
  // 아이 화면 공용 그림(public/kid) 이름. 실제 주소는 화면에서 kidAsset으로 바꾼다. shared/ui를 여기서 부르면 node 테스트가 react-native를 읽다 멈춘다.
  | { kidImage: string }
) & {
  frame: { left: number; bottom: number; width: number; height: number; bottomLeftRadius: number };
  image?: { left: number; bottom: number; width: number; height: number; flip?: boolean };
};

/**
 * 단이·두두는 시안의 '화자 얼굴' 칸(196×255, 바 윗변보다 111 위에서 시작) 안에
 * 오려 낸 그림을 가운데 두고 바 아랫변에서 6 띄운다. 시안에서 그림을 좌우로 뒤집어 두었다.
 */
const SLEEP_FACE_FRAME = { left: 0, bottom: 0, width: 196, height: 255, bottomLeftRadius: 48 };

/**
 * 헨젤과 그레텔 얼굴은 시안의 캐릭터 시트 그림을 시안 칸(196×221, 마녀 196×233)과 같은 자리로 잘라 둔 것이다.
 * 칸은 바 테두리 안쪽(왼쪽·아래 6)에 붙고 왼쪽 아래를 42로 둥글게 자른다.
 */
const hgFace = (name: string, height = 221): SpeakerFace => ({
  uri: avatar(`hg-${name}-caption`),
  frame: { left: 6, bottom: 6, width: 196, height, bottomLeftRadius: 42 },
});

// 피그마 변수 값(shared/ui/design-tokens의 primitives와 같다). lint 규칙상 primitive를 직접 import하지 않고 값만 둔다.
const green = { 100: '#dcf7e8', 700: '#45996c' };
const pink = { 100: '#ffe0e8', 700: '#bc3857' };
const orange = { 100: '#ffe5d4', 700: '#b84e0d' };
const skyblue = { 100: '#ddf1ff', 700: '#2f7cb0' };
const neutral = { 200: '#e8e2ee', 700: '#5a5062' };
// 모험대 얼굴 칸은 neutral 100을 쓴다.
const snNeutral = { 100: '#f3f0f7', 700: neutral[700] };

const SCENE_SPEAKERS: Record<string, SceneSpeakerStyle> = {
  'SLEEP-SPK-DANI': {
    displayName: '단이',
    color: skyblue[700],
    tint: skyblue[100],
    face: {
      uri: avatar('sleep-dani-caption'),
      frame: SLEEP_FACE_FRAME,
      image: { left: 9.57, bottom: 6, width: 176.86, height: 205.74, flip: true },
    },
  },
  'SLEEP-SPK-DUDU': {
    displayName: '두두',
    color: green[700],
    tint: green[100],
    face: {
      uri: avatar('sleep-dudu-caption'),
      frame: SLEEP_FACE_FRAME,
      image: { left: 20.14, bottom: 6, width: 155.72, height: 206.15, flip: true },
    },
  },
  'HG-SPK-HANSEL': { displayName: '헨젤', color: green[700], tint: green[100], face: hgFace('hansel') },
  'HG-SPK-GRETEL': { displayName: '그레텔', color: pink[700], tint: pink[100], face: hgFace('gretel') },
  'HG-SPK-FATHER': { displayName: '아버지', color: orange[700], tint: orange[100], face: hgFace('father') },
  'HG-SPK-STEPMOTHER': { displayName: '새엄마', color: skyblue[700], tint: skyblue[100], face: hgFace('stepmother') },
  'HG-SPK-WITCH': { displayName: '마녀', color: neutral[700], tint: neutral[200], face: hgFace('witch', 233) },
  // 노파와 마녀는 같은 인물이라 같은 얼굴과 색을 쓴다.
  'HG-SPK-OLD_WOMAN': { displayName: '할머니', color: neutral[700], tint: neutral[200], face: hgFace('witch', 233) },
};

/**
 * 눈사람은 여름에 뭘 할까? 얼굴은 모험대 읽기 화면(adventure-step reading-kit SPEAKER_VARIANTS)과 같은 그림·자리를 쓴다.
 * 칸은 196×243이고 그림은 214 정사각형을 칸 안에서 x만큼 옮겨 둔다.
 */
const snFace = (name: string, x: number): SpeakerFace => ({
  kidImage: `adventure/speakers/${name}.png`,
  frame: { left: 6, bottom: 6, width: 196, height: 243, bottomLeftRadius: 42 },
  image: { left: x, bottom: 0, width: 214, height: 214 },
});

const sn = (displayName: string, tone: { 100: string; 700: string }, face?: SpeakerFace): SceneSpeakerStyle => ({
  displayName,
  color: tone[700],
  tint: tone[100],
  ...(face ? { face } : {}),
});

/** 장(SN-C05의 5)에 따라 옷차림·인물이 바뀐다. 장을 모르면 기본 모습을 쓴다. 모험대 speakerVariant와 같은 규칙이다. */
function snowmanSpeaker(speakerId: string, chapter: number | null): SceneSpeakerStyle | null {
  const ch = chapter ?? 0;
  switch (speakerId) {
    case 'SN-SPK-DONGGLE':
      if (chapter !== null && ch <= 2) return sn('동글이', skyblue, snFace('donggle-noscarf', -28.26));
      if (ch === 5 || ch === 6) return sn('동글이', skyblue, snFace('donggle-apron', -32.54));
      if (ch === 12) return sn('동글이', skyblue, snFace('donggle-partyhat', -23.98));
      return sn('동글이', skyblue, snFace('donggle', -26.12));
    case 'SN-SPK-YEOREUM':
      return chapter !== null && ch <= 3
        ? sn('여름이', pink, snFace('yeoreum-winter', -9))
        : sn('여름이', pink, snFace('yeoreum', -10.07));
    case 'SN-SPK-MOM':
      return sn('여름이 엄마', orange, snFace('mom', -11.14));
    case 'SN-SPK-DRIVER':
      return sn('트럭 운전사', green, snFace('driver', -11.14));
    case 'SN-SPK-KID':
      if (ch === 4) return sn('아이들', orange, snFace('icecream-customer', -13.28));
      if (ch === 6) return sn('아이들', green, snFace('bingsu-kid', -11.14));
      if (ch === 8) return sn('아이들', green, snFace('rink-kid-1', -9));
      // 10장 친구들은 모험대에서 세 얼굴을 겹쳐 그린다. 여기서는 이름표와 색만 바꾼다.
      return sn('아이들', green);
    case 'SN-SPK-STAFF':
      return ch === 7 ? sn('가게 직원', snNeutral, snFace('rink-staff', -9)) : sn('가게 직원', orange, snFace('bingsu-staff', -9));
    case 'SN-SPK-CUSTOMER':
      return ch === 6 ? sn('손님들', pink, snFace('bingsu-grandma', -9)) : sn('손님들', snNeutral, snFace('bingsu-man', -11.14));
    default:
      return null;
  }
}

const chapterOf = (sceneId: string | null | undefined) => {
  const match = sceneId ? /-C(\d{2})\b/.exec(sceneId) : null;
  return match ? Number(match[1]) : null;
};

/**
 * 지금 줄을 말하는 화자의 자막 바 꾸밈. 이름은 이야기 데이터에 있는 이름을 먼저 쓴다.
 * sceneId는 장마다 얼굴이 바뀌는 이야기(눈사람)에서만 쓴다.
 */
export function sceneSpeakerStyle(
  speakerId: string | null | undefined,
  displayName?: string | null,
  sceneId?: string | null,
): SceneSpeakerStyle | null {
  const found = speakerId ? (SCENE_SPEAKERS[speakerId] ?? snowmanSpeaker(speakerId, chapterOf(sceneId))) : undefined;
  if (!found) return null;
  const name = displayName?.trim();
  return name ? { ...found, displayName: name } : found;
}
