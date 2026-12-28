import { Platform } from 'react-native';

/**
 * 보호자 리포트 개편 시안(Figma TR-06 · PAR-10~11)의 기본 색과 글자 크기.
 * 시안 primitive 색을 그대로 옮겼다. 공용 토큰(shared/ui)에는 아직 없는 단계(skyblue 50, pink 50 등)가 많아
 * 리포트 위젯 안에서만 쓴다.
 */
export const RP = {
  white: '#ffffff',
  purple50: '#f5f1fd',
  purple100: '#eae2fa',
  purple200: '#d5c5f5',
  purple500: '#7550d3',
  purple600: '#6340c0',
  neutral50: '#faf8fc',
  neutral100: '#f3f0f7',
  neutral200: '#e8e2ee',
  neutral300: '#d6cedf',
  neutral400: '#b5abbf',
  neutral500: '#94889f',
  neutral600: '#766b80',
  neutral700: '#5a5062',
  neutral800: '#3f3846',
  neutral900: '#27222d',
  sky50: '#f1f9ff',
  sky100: '#ddf1ff',
  sky200: '#bfe4ff',
  sky300: '#97d2fd',
  sky500: '#5eb6f6',
  sky600: '#4299d8',
  sky700: '#2f7cb0',
  sky800: '#236089',
  pink50: '#fff2f5',
  pink100: '#ffe0e8',
  pink300: '#ff9cb2',
  pink500: '#ff6685',
  pink600: '#e34e6e',
  green50: '#f1fcf6',
  green100: '#dcf7e8',
  green500: '#7bd9a6',
  green600: '#5fbe8a',
  orange50: '#fff5ef',
  orange100: '#ffe5d4',
  orange300: '#ffa66b',
  orange500: '#fd7b26',
  orange600: '#e06414',
  yellow50: '#fffcef',
  yellow100: '#fff6d2',
  yellow200: '#ffeea8',
  yellow500: '#ffd447',
} as const;

/** 시안 글자 단계(NanumSquareRound). 웹 폰트는 앱이 이미 불러 둔다. */
export const RT = {
  h1: { fontSize: 52, lineHeight: 64, fontWeight: '700' as const },
  h2: { fontSize: 44, lineHeight: 56, fontWeight: '700' as const },
  h3: { fontSize: 32, lineHeight: 42, fontWeight: '800' as const },
  h4: { fontSize: 26, lineHeight: 36, fontWeight: '800' as const },
  bodyL: { fontSize: 22, lineHeight: 32, fontWeight: '700' as const },
  bodyM: { fontSize: 20, lineHeight: 30, fontWeight: '700' as const },
  bodyS: { fontSize: 17, lineHeight: 26, fontWeight: '700' as const },
  bodySRegular: { fontSize: 17, lineHeight: 26, fontWeight: '400' as const },
  caption: { fontSize: 14, lineHeight: 20, fontWeight: '700' as const },
};

/** 웹에서만 되는 스타일(sticky 등)을 RN 타입에 맞춰 넘긴다. */
export function webOnly<T extends object>(style: T): object {
  return Platform.OS === 'web' ? style : {};
}

/** 리포트 위젯이 내려받아 둔 시안 에셋(public/report). */
export const reportAsset = (name: string) => `${import.meta.env.BASE_URL}report/${name}`;
