import { Image, StyleSheet } from 'react-native';

type BrandLockupProps = {
  /** header 높이 48(보호자 상단바 시안), default 40, compact 32(대시보드 머리), mini 22(리더 상단 바). */
  size?: 'header' | 'default' | 'compact' | 'mini';
  /** 정해진 크기 대신 높이를 직접 줄 때(웹 머리 막대처럼 화면 비율에 맞춰 키울 때). */
  height?: number;
};

/** 워드마크 원본(public/brand/qstory-wordmark.png = 랜딩 qstory-logo.png) 비율. */
const WORDMARK_ASPECT = 899 / 301;

/**
 * Q-Story 워드마크(Q 캐릭터 + "story"). 홈/플레이어/리더/온보딩/대시보드 머리 등 여러 화면이 공유한다.
 * 밝은 바탕·어두운 바탕 모두 같은 그림이다(리더처럼 삽화 위에 얹을 때는 부르는 쪽이 ivory 틀을 깐다).
 */
export function BrandLockup({ size = 'default', height }: BrandLockupProps) {
  return (
    <Image
      source={{ uri: '/brand/qstory-wordmark.png' }}
      resizeMode="contain"
      style={height ? { height, width: height * WORDMARK_ASPECT } : styles[size]}
      accessibilityLabel="Q-Story"
    />
  );
}

const styles = StyleSheet.create({
  header: { height: 48, width: 48 * WORDMARK_ASPECT },
  default: { height: 40, width: 40 * WORDMARK_ASPECT },
  compact: { height: 32, width: 32 * WORDMARK_ASPECT },
  mini: { height: 22, width: 22 * WORDMARK_ASPECT },
});
