import {
  buildStoryRuntimePackage,
  type AudioSource,
  type ImageSource,
  type GeneratedStoryContent,
  type StoryPackageData,
} from '@/entities/story';

import generatedContent from './generated-story-content.json';
import packageData from './story-package.generated.json';

// 2026-12 40쪽 개편 전 헨젤과 그레텔(10장, 질문 셋, 행동 분기) 패키지를 얼려 둔 것이다.
// 지금 HG에는 행동 분기가 없어서, 분기·전략·리포트 같은 공통 기능 테스트는 이 사본으로 돈다.
// 옛 세션 기록(HG-Q-C, 행동 분기)이 서버에 남아 있으니 그 리포트가 계속 만들어지는지도 이걸로 본다.
type LegacyAsset = { slug: string; category: string; url: string };
const assets = (packageData as unknown as { assets: LegacyAsset[] }).assets;
const imageAssets: Record<string, ImageSource> = {};
const audioAssets: Record<string, AudioSource> = {};
for (const asset of assets) {
  if (asset.category === 'SCENE_ART' || asset.category === 'BRANCH_ART') imageAssets[asset.slug] = { uri: asset.url };
  else audioAssets[asset.slug] = { uri: asset.url };
}

export const legacyHanselGretelStoryPackage = buildStoryRuntimePackage({
  generatedContent: generatedContent as unknown as GeneratedStoryContent,
  packageData: packageData as unknown as StoryPackageData,
  imageAssets,
  audioAssets,
});

export { generatedContent as legacyHanselGretelGeneratedContent, packageData as legacyHanselGretelPackageData };
