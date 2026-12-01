import { Image, View } from 'react-native';

import type { BubbleTailGeometry } from './bubble-tail';

/** 말풍선 꼬리 그림과, 테두리 안쪽으로 들어온 꼬리 선을 덮는 바탕 조각. 말풍선 View의 마지막 자식으로 둔다. */
export function KidBubbleTail({ uri, geometry, background }: { uri: string; geometry: BubbleTailGeometry; background: string }) {
  return (
    <>
      <Image source={{ uri }} style={[{ position: 'absolute' }, geometry.image]} />
      <View pointerEvents="none" style={[{ position: 'absolute', backgroundColor: background }, geometry.patch]} />
    </>
  );
}
