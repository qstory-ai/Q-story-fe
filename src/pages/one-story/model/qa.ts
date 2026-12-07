type QaScene = { id: string; questionSlots: readonly string[] };

/** QA 단계가 어느 장면에서 시작하는지. 시작 화면이면 아무것도 넘기지 않는다. */
export function qaReaderEntry(scenes: readonly QaScene[], step: string): { entry?: 'start'; startSceneId?: string } {
  if (step === 'start') return {};
  const target = step === 'question' ? scenes.find((scene) => scene.questionSlots.length > 0)
    : step === 'last' ? scenes[scenes.length - 1] : undefined;
  // 첫 장면은 장을 고르지 않고 처음부터 읽는다.
  return target && target.id !== scenes[0]?.id ? { entry: 'start', startSceneId: target.id } : { entry: 'start' };
}

/** 플레이어 상태를 QA 단계로 옮긴다. 다 읽은 뒤처럼 단계에 없는 화면이면 null. */
export function qaReaderStep(scenes: readonly QaScene[], status: string, sceneId: string | null): string | null {
  if (status === 'idle') return 'start';
  if (status === 'complete' || !sceneId) return null;
  if (sceneId === scenes[scenes.length - 1]?.id) return 'last';
  if (sceneId === scenes[0]?.id) return 'play';
  return sceneId === scenes.find((scene) => scene.questionSlots.length > 0)?.id ? 'question' : null;
}
