import { kidAsset, kidCardShadow } from '@/shared/ui';

/** 공통 색에 없는 시안 색 */
export const robotColor = {
  purple400: '#9979e1',
  purple700: '#512fa8',
  neutral50: '#faf8fc',
  neutral100: '#f3f0f7',
  neutral600: '#766b80',
  skyblue50: '#f1f9ff',
  skyblue100: '#ddf1ff',
  skyblue600: '#4299d8',
  yellow50: '#fffcef',
  yellow500: '#ffd447',
  yellow600: '#e6bb2f',
  yellow800: '#967415',
  pink100: '#ffe0e8',
  pink500: '#ff6685',
  pink600: '#e34e6e',
  // 로봇 만듦 설계도 종이
  skyblue300: '#97d2fd',
  skyblue400: '#5eb6f6',
  skyblue700: '#2f7cb0',
  tape: '#ffeea8',
} as const;

export const robotAsset = (name: string) => kidAsset(`activity-robot/${name}`);
/** KidIcon은 이름 뒤에 .svg를 붙인다. */
export const robotIcon = (name: string) => `activity-robot/${name}`;

type Scale = (value: number) => number;

/** 시안 글자 크기에 맞춘 줄 높이(기본 1.5)와 자간(-2%) */
export const kidType = (k: Scale, size: number, lineHeight = 1.5) => ({
  fontSize: k(size),
  lineHeight: k(size * lineHeight),
  letterSpacing: k(size * -0.02),
});

export const hardShadow = kidCardShadow;
