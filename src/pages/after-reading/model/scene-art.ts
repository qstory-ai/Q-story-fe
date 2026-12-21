/**
 * 완독 화면(ACT-01) 바탕에 깔 마지막 장면 그림.
 * 앱에 묶어 둔 그림 목록(story-assets.generated)이 있으면 그 마지막 그림을 쓴다. 목록은 장면 순서대로 적혀 있다.
 * 없으면 이야기 본문(GET /v1/stories/{id}/content)의 마지막 장면에 걸린 마지막 그림을 쓴다.
 * 둘 다 없으면 null이라 화면은 예전처럼 표지를 깐다.
 */
export function lastGeneratedArt(images: Readonly<Record<string, { uri?: unknown }>> | undefined): string | null {
  const last = images ? Object.values(images).at(-1) : undefined;
  return typeof last?.uri === 'string' && last.uri ? last.uri : null;
}

export function lastSceneArt(
  scenes: ReadonlyArray<{ visuals: ReadonlyArray<{ assetId: string }> }>,
  illustrationFor: (assetId: string) => { uri?: unknown } | null | undefined,
): string | null {
  for (let index = scenes.length - 1; index >= 0; index -= 1) {
    const assetId = scenes[index].visuals.at(-1)?.assetId;
    if (!assetId) continue;
    const uri = illustrationFor(assetId)?.uri;
    return typeof uri === 'string' && uri ? uri : null;
  }
  return null;
}
