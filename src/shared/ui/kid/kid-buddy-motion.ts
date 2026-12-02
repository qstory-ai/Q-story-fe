import { Platform, StyleSheet } from 'react-native';

/** 완료를 축하하며 제자리에서 뛰는 큐돌이. 바닥 그림자에는 적용하지 않는다. */
const styles = StyleSheet.create({
  jump: Platform.select<object>({
    web: {
      animationKeyframes: [{
        '0%': { transform: 'translateY(0%) scale(1, 1)' },
        '10%': { transform: 'translateY(0%) scale(1.06, 0.92)' },
        '45%': { transform: 'translateY(-14%) scale(0.97, 1.04)' },
        '75%': { transform: 'translateY(0%) scale(1, 1)' },
        '82%': { transform: 'translateY(0%) scale(1.04, 0.95)' },
        '100%': { transform: 'translateY(0%) scale(1, 1)' },
      }],
      animationDuration: '1570ms',
      animationIterationCount: 'infinite',
      animationTimingFunction: 'ease-in-out',
      transformOrigin: '50% 75%',
    },
    default: {},
  }),
});

// 동작 줄이기 설정은 global.css의 prefers-reduced-motion 규칙을 따른다.
export const kidBuddyJumpStyle = styles.jump;
