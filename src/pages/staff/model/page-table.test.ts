import assert from 'node:assert/strict';
import test from 'node:test';

import type { GeneratedStoryScene, GeneratedVisual } from '@/entities/story';

import { buildPageTable } from './page-table';

function visual(id: string, assetId: string): GeneratedVisual {
  return {
    id,
    assetId,
    mode: assetId,
    time: 'day',
    location: 'yard',
    characters: [],
    entryState: 'a',
    requiredAction: 'b',
    exitState: 'c',
    exception: null,
  };
}

function scene(id: string, title: string, segments: GeneratedStoryScene['segments']): GeneratedStoryScene {
  return {
    id,
    title,
    visuals: [],
    segments,
    questionSlots: [],
    anchors: [],
    rejoins: [],
    checkpointId: `${id}-cp`,
  } as unknown as GeneratedStoryScene;
}

test('그림마다 한 쪽이 되고 문장과 질문이 그 쪽에 붙는다', () => {
  const rows = buildPageTable([
    scene('S-C01', '첫 장면', [
      { kind: 'visual', ...visual('V1', 'p01-a') },
      { kind: 'utterance', visualId: 'V1', speaker: 'NARRATOR', role: 'FIXED', text: '하나' },
      { kind: 'visual', ...visual('V2', 'p02-b') },
      { kind: 'utterance', visualId: null, speaker: 'YEOREUM', role: 'FIXED', text: '둘' },
      { kind: 'interaction', visualId: 'V2', slot: 'Q1' },
      { kind: 'utterance', visualId: 'V1', speaker: 'NARRATOR', role: 'FIXED', text: '다시 하나' },
    ]),
    scene('S-C02', '둘째 장면', [
      { kind: 'checkpoint', id: 'cp' },
      { kind: 'visual', ...visual('V3', 'p03-c') },
    ]),
  ]);
  assert.deepEqual(
    rows.map((row) => [row.page, row.sceneId, row.assetId, row.lines.map((line) => line.text), row.questionSlots]),
    [
      [1, 'S-C01', 'p01-a', ['하나', '다시 하나'], []],
      [2, 'S-C01', 'p02-b', ['둘'], ['Q1']],
      [3, 'S-C02', 'p03-c', [], []],
    ],
  );
});

test('그림 전에 나온 문장은 버린다', () => {
  const rows = buildPageTable([
    scene('S', 't', [{ kind: 'utterance', visualId: null, speaker: 'NARRATOR', role: 'FIXED', text: '고아' }]),
  ]);
  assert.deepEqual(rows, []);
});
