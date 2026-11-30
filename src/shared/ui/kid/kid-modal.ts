import { modalBackdropStyle } from '../modal-appearance';
import { kidColor } from './kid-ui';

type Scale = (value: number) => number;

/** 1920px 시안의 아래쪽 10px 그림자. 콘텐츠 카드에서도 같은 규칙을 쓴다. */
export const kidCardShadow = (k: Scale) => ({
  boxShadow: `0px ${k(10)}px 0px ${kidColor.hardShadow}`,
});

/** 아이용 질문·대화·노트 창의 공통 표면. 화면별 치수와 내부 콘텐츠는 별도로 둔다. */
export const kidModalSurface = (k: Scale, border: Scale) => ({
  backgroundColor: kidColor.white,
  borderColor: kidColor.purple500,
  borderWidth: border(6),
  borderRadius: k(48),
  ...kidCardShadow(k),
});

/** 줄바꿈된 버튼 줄도 화면 중앙에 놓는다(RNW의 기본 alignContent는 flex-start). */
export const kidPauseOverlayStyle = {
  ...modalBackdropStyle,
  zIndex: 60,
  flexDirection: 'row',
  flexWrap: 'wrap',
  alignItems: 'center',
  alignContent: 'center',
  justifyContent: 'center',
} as const;
