// @ts-nocheck -- Node test assertions intentionally drive runtime union states.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  transitionStoryRuntime,
  validateStoryManifest,
  type StoryRuntimeState,
} from '@/entities/story-runtime';

import {
  hanselGretelManifest,
  hanselGretelPresentation,
} from './manifest';
import { buildCaptionTrack } from '@/entities/narration';
import packageData from '../../../content/stories/hansel-gretel/generated/story-package.generated.json';

// 분기 진입 브릿지 대사는 route-context.yaml의 acknowledgementText/bridgeAudioId가 단일 원본이다(40쪽판에는 없음).
const branchInteractionEntries = Object.values(packageData.routeContext.anchors).flatMap(
  (anchor) =>
    anchor.actionFamilies.map((family) => ({
      audioId: family.bridgeAudioId,
      text: family.acknowledgementText,
    })),
);

const SCENE_ASSETS = [
  'p01-home-table',
  'p02-night-plan',
  'p03-night-plan',
  'p04-first-walk-pebbles',
  'p05-forest-waiting',
  'p06-moonlit-return',
  'p07-locked-door-night',
  'p08-second-walk-breadcrumbs',
  'p09-deep-forest-waiting',
  'p10-birds-eat-breadcrumbs',
  'p11-morning-song',
  'p12-candy-house-reveal',
  'p13-old-woman-door',
  'p14-old-woman-door',
  'p15-candy-house-interior',
  'p16-kitchen-door-locked',
  'p17-witch-reveal',
  'p18-witch-reveal',
  'p19-gretel-watches-keys',
  'p20-gretel-whispers-keys',
  'p21-witch-cooking-keys',
  'p22-witch-cooking-keys',
  'p23-wait-and-take-keys',
  'p24-witch-shelf-keys-taken',
  'p25-cage-unlock-oven-secured',
  'p26-black-key-side-door',
  'p27-black-key-side-door',
  'p28-corridor-lock-door',
  'p29-escape-corridor',
  'p30-packing-food',
  'p31-candy-house-exit',
  'p32-waterway-obstacle',
  'p33-water-return',
  'p34-water-return',
  'p35-marked-return-path',
  'p36-father-runs-home',
  'p37-home-promise',
  'p38-home-promise',
  'p39-window-epilogue',
];

function utteranceTexts(sceneId: string) {
  const scene = hanselGretelPresentation.scenes.find(
    (candidate) => candidate.id === sceneId,
  );
  assert.ok(scene, `missing ${sceneId}`);
  return scene.segments
    .filter((segment) => segment.kind === 'utterance')
    .map((segment) => segment.text);
}

test('40-page renewal generates seven chapters with two conversation-only questions', () => {
  assert.deepEqual(
    hanselGretelPresentation.scenes.map((scene) => scene.id),
    ['HG-F01', 'HG-F02', 'HG-F03', 'HG-F04', 'HG-F05', 'HG-F06', 'HG-F07'],
  );
  assert.equal(
    hanselGretelPresentation.scenes.reduce((total, scene) => total + scene.visuals.length, 0),
    SCENE_ASSETS.length,
  );
  assert.deepEqual(
    hanselGretelPresentation.scenes.flatMap((scene) => scene.questionSlots),
    ['A', 'B'],
  );
  // 행동 분기 없이 대화만 하고, 대화가 끝나면 정해 둔 곳에서 이어 읽는다.
  assert.deepEqual(hanselGretelManifest.fallbackFamilies, []);
  assert.deepEqual(hanselGretelPresentation.fallbacks, []);
  // 대화만 하는 질문은 합류 지점 없이 이어 읽는다. A는 2장 끝이라 3장 처음으로 넘어가고(null),
  // B는 6장 중간이라 초대 바로 다음 대사(오리가 등을 낮추는 쪽)부터 읽는다.
  assert.deepEqual(hanselGretelManifest.rejoinAnchors, []);
  const [anchorA, anchorB] = hanselGretelManifest.questionAnchors;
  assert.equal(anchorA.resumeAudioGroupId, null);
  assert.ok(anchorB.resumeAudioGroupId);
  assert.deepEqual(
    hanselGretelManifest.questionAnchors.map((anchor) => [anchor.id, anchor.sceneId, anchor.defaultFallbackFamilyId]),
    [
      ['HG-Q-A', 'HG-F02', null],
      ['HG-Q-B', 'HG-F06', null],
    ],
  );
});

test('question A closes chapter 2 and question B comes right before the duck helps', () => {
  const f02 = hanselGretelPresentation.scenes.find((scene) => scene.id === 'HG-F02');
  const lastUtterance = f02.segments.filter((segment) => segment.kind === 'utterance').at(-1);
  assert.match(lastUtterance.role, /^QUESTION_INVITE:A/);

  const f06 = utteranceTexts('HG-F06').join(' ');
  const invite = f06.indexOf('어떻게 도와주고 싶어?');
  assert.ok(invite > f06.indexOf('큰 흰 오리가 다가왔어요'));
  assert.ok(invite < f06.indexOf('오리가 등을 낮췄어요'));
});

test('question invites are fixed lines without the listener name', () => {
  const utterances = hanselGretelPresentation.scenes.flatMap((scene) =>
    scene.segments.filter((segment) => segment.kind === 'utterance'),
  );
  assert.equal(
    utterances.filter((segment) => /\{child_(call|name)\}/.test(segment.text)).length,
    0,
  );
});

test('the two keys open their own doors in order', () => {
  const f04 = utteranceTexts('HG-F04').join(' ');
  assert.ok(f04.indexOf('큰 검은 열쇠로 부엌 문을 잠갔어요') < f04.indexOf('작은 은색 열쇠를 썼어요'));
  const f05 = utteranceTexts('HG-F05').join(' ');
  assert.ok(f05.indexOf('은색 열쇠를 쇠창살 문에 넣었어요') < f05.indexOf('검은 열쇠로 잠갔어요'));
  const all = hanselGretelPresentation.scenes.flatMap((scene) => utteranceTexts(scene.id)).join(' ');
  for (const retired of [/나뭇가지를 대신 내밀/, /살이 올랐는지/, /장부/, /깃털/, /도끼/]) {
    assert.doesNotMatch(all, retired);
  }
});

test('question anchors take their prompts from the tagged script', () => {
  const inviteTexts = hanselGretelPresentation.scenes.flatMap((scene) =>
    scene.segments.flatMap((segment) =>
      segment.kind === 'utterance' && segment.role.startsWith('QUESTION_INVITE:') ? [segment.text] : [],
    ),
  );
  const prompts = hanselGretelManifest.questionAnchors.map((anchor) => anchor.prompt);
  assert.deepEqual(prompts, inviteTexts);
  assert.deepEqual(prompts, [
    '“너라면 빵 대신 어떤 걸로 길을 표시했을 것 같아?”',
    '“남매 앞에 다리도 배도 없는 물길이 있네. 네가 동화 속 남매를 도와준다면 어떻게 도와주고 싶어?”',
  ]);
  assert.ok(hanselGretelManifest.questionAnchors.every((anchor) => anchor.promptSpeakerId === 'HG-SPK-GUIDE'));
  assert.ok(prompts.every((prompt) => prompt.length <= 85));
});

test('generated story manifest passes shared contract validation', () => {
  const result = validateStoryManifest(hanselGretelManifest);
  assert.equal(
    result.ok,
    true,
    result.ok
      ? undefined
      : result.issues.map((issue) => issue.message).join('\n'),
  );
});

test('question-free fixed route reaches F07 complete without a loop', () => {
  let state: StoryRuntimeState = {
    status: 'idle',
    storyId: hanselGretelManifest.storyId,
  };
  let transition = transitionStoryRuntime(hanselGretelManifest, state, {
    type: 'START',
  });
  assert.equal(transition.ok, true);
  if (!transition.ok) {
    return;
  }
  state = transition.state;

  let steps = 0;
  while (state.status !== 'complete' && steps < 500) {
    steps += 1;
    if (state.status === 'playing-fixed') {
      const group = hanselGretelManifest.audioGroups.find(
        (candidate) => candidate.id === state.audioGroupId,
      );
      const clip = group?.clips[state.clipIndex];
      assert.ok(clip);
      transition = transitionStoryRuntime(hanselGretelManifest, state, {
        type: 'AUDIO_ENDED',
        clipId: clip.id,
      });
    } else if (state.status === 'awaiting-question') {
      transition = transitionStoryRuntime(hanselGretelManifest, state, {
        type: 'CONTINUE_SELECTED',
      });
    } else {
      assert.fail(`Unexpected state in question-free route: ${state.status}`);
    }

    assert.equal(transition.ok, true);
    if (!transition.ok) {
      return;
    }
    state = transition.state;
  }

  assert.ok(steps < 500, 'fixed route exceeded the termination guard');
  assert.equal(state.status, 'complete');
  if (state.status === 'complete') {
    assert.equal(state.completedSceneId, 'HG-F07');
  }
});

test('all visual beats use registered assets and one-breath fixed captions', () => {
  const illustrationRegistryPath = fileURLToPath(
    new URL('../../entities/story/model/story-assets.generated.ts', import.meta.url),
  );
  const illustrationRegistry = readFileSync(illustrationRegistryPath, 'utf8');
  const sceneAssetIds = hanselGretelPresentation.scenes.flatMap((scene) =>
    scene.visuals.map((visual) => visual.assetId),
  );

  assert.equal(new Set(sceneAssetIds).size, SCENE_ASSETS.length);
  assert.deepEqual(sceneAssetIds, SCENE_ASSETS);
  for (const assetId of sceneAssetIds) {
    assert.ok(
      illustrationRegistry.includes(assetId),
      `${assetId} is missing from the illustration registry`,
    );
  }

  for (const scene of hanselGretelPresentation.scenes) {
    const visualIds = new Set(scene.visuals.map((visual) => visual.id));
    const utteranceCountByVisual = new Map(
      scene.visuals.map((visual) => [visual.id, 0]),
    );
    for (const segment of scene.segments) {
      if (segment.kind !== 'utterance') {
        continue;
      }
      utteranceCountByVisual.set(
        segment.visualId!,
        (utteranceCountByVisual.get(segment.visualId!) ?? 0) + 1,
      );
      assert.ok(
        segment.visualId && visualIds.has(segment.visualId),
        `${scene.id} utterance has an orphan visual`,
      );
      if (segment.role.startsWith('QUESTION_INVITE:')) {
        assert.ok(
          segment.text.length <= 120,
          `${scene.id} question invite exceeds 120 characters`,
        );
      } else {
        // Q-32: 문장 중간에서 끊긴 녹음을 한 문장 한 클립으로 합쳤다(PM 피드백 - 끊겨 들림).
        // 긴 문장은 캡션이 두 큐로 나뉘어 차례로 보인다(caption-sync).
        assert.ok(
          segment.text.length <= 64,
          `${scene.id} fixed line exceeds 64 characters: ${segment.text}`,
        );
        assert.ok(
          buildCaptionTrack(segment.text).cues.length <= 2,
          `${scene.id} fixed line produced more than two caption cues: ${segment.text}`,
        );
      }
    }
    for (const visual of scene.visuals) {
      assert.ok(visual.time, `${visual.id} has no time contract`);
      assert.ok(visual.location, `${visual.id} has no location contract`);
      assert.ok(visual.characters.length > 0, `${visual.id} has no characters`);
      assert.ok(visual.entryState, `${visual.id} has no entry state`);
      assert.ok(visual.requiredAction, `${visual.id} has no required action`);
      assert.ok(visual.exitState, `${visual.id} has no exit state`);
      const utteranceCount = utteranceCountByVisual.get(visual.id) ?? 0;
      assert.ok(utteranceCount > 0, `${visual.id} has no utterance`);
      assert.ok(
        utteranceCount <= 4 || Boolean(visual.exception),
        `${visual.id} exceeds four utterances without an exception`,
      );
    }
  }
});

test('all versioned master illustrations and every fixed narration clip are packaged', () => {
  const audioDirectory = fileURLToPath(
    new URL('../../../assets/story/hansel-gretel/audio/', import.meta.url),
  );
  // Driven by assets.json rather than a hand-written copy of it.
  const packagedAssets = JSON.parse(
    readFileSync(
      fileURLToPath(
        new URL(
          '../../../content/stories/hansel-gretel/assets.json',
          import.meta.url,
        ),
      ),
      'utf8',
    ),
  );
  const appRoot = fileURLToPath(new URL('../../../', import.meta.url));
  const onDisk = (relativePath: string) => `${appRoot}${relativePath}`;

  // Only illustration originals live in the repo. Narration/bridge audio originals were removed
  // (the Supabase bucket is their only copy - see scripts/upload-story-assets-to-supabase.mjs),
  // so on-disk existence is asserted for images only; audio completeness is checked below
  // against fixed-narration-metadata.json instead.
  const LOCAL_CATEGORIES = new Set(['SCENE_ART', 'BRANCH_ART']);
  for (const asset of packagedAssets.assets) {
    if (!LOCAL_CATEGORIES.has(asset.category)) continue;
    assert.ok(
      existsSync(onDisk(`${packagedAssets.root}${asset.file}`)),
      `${asset.slug} file is missing`,
    );
  }

  // Branch art is fetched mid-question on a phone, so it stays inside the mobile WebP size band.
  const branchArt = packagedAssets.assets.filter(
    (asset) => asset.category === 'BRANCH_ART' && asset.panel === 1,
  );
  assert.equal(branchArt.length, hanselGretelManifest.fallbackFamilies.length);
  for (const asset of branchArt) {
    const size = statSync(onDisk(`${packagedAssets.root}${asset.file}`)).size;
    assert.ok(
      size > 100_000 && size < 800_000,
      `${asset.slug} is outside the mobile branch-illustration size band`,
    );
  }
  const audioFileBySlug = new Map(
    packagedAssets.assets
      .filter((asset) => asset.category === 'NARRATION' || asset.category === 'BRIDGE')
      .map((asset) => [asset.slug, `${packagedAssets.root}${asset.file}`]),
  );

  const narrationMetadata = JSON.parse(
    readFileSync(
      `${audioDirectory}fixed-narration-metadata.json`,
      'utf8',
    ),
  );
  if (narrationMetadata.contentVersion !== hanselGretelManifest.contentVersion) {
    // 새 원고를 아직 녹음하지 않은 상태. 이때는 release.yaml의 audio 승인이 꺼져 있어야 하고,
    // assets.json에는 원고와 상관없는 큐돌이 "생각 중" 채움말만 남아 있어야 한다.
    // 앱은 녹음이 없는 대사를 실시간 TTS로 읽는다.
    assert.equal(packageData.release.approvals.audio, false, 'narration is not recorded for this content version');
    assert.deepEqual(
      [...audioFileBySlug.keys()].filter((slug) => !slug.startsWith('dialogue-thinking-')),
      [],
    );
    return;
  }
  const expectedFixedClipCount =
    hanselGretelPresentation.scenes.reduce(
      (count, scene) =>
        count +
        scene.segments.filter(
          (segment) =>
            segment.kind === 'utterance' &&
            !segment.text.includes('{child_name}') &&
            !segment.text.includes('{child_call}'),
        ).length,
      0,
    ) +
    hanselGretelPresentation.fallbacks.reduce(
      (count, fallback) =>
        count +
        fallback.segments.filter(
          (segment) => segment.kind === 'utterance',
        ).length,
      0,
    );
  // 큐돌이 도움·이어 보기 대사도 미리 녹음한다 - use-dialogue가 같은 id로 고정 음성을 찾는다.
  const dialogueLines = Object.entries(packageData.story.inviteHelp ?? {}).flatMap(([anchorId, help]) => [
    ...help.steps.map((text, index) => ({ clipId: `dialogue-${anchorId}-help-${index + 1}`, text })),
    ...(help.continueLine ? [{ clipId: `dialogue-${anchorId}-continue`, text: help.continueLine }] : []),
  ]).concat(
    // 큐돌이 "생각 중" 채움말도 미리 녹음한다 - use-dialogue가 dialogue-thinking-<번호>로 찾고, 없으면 소리 없이 넘어간다.
    (packageData.story.thinkingFillers ?? []).map((text, index) => ({ clipId: `dialogue-thinking-${index + 1}`, text })),
  );
  assert.equal(
    narrationMetadata.clips.length,
    expectedFixedClipCount + branchInteractionEntries.length + dialogueLines.length,
  );
  for (const line of dialogueLines) {
    const clip = narrationMetadata.clips.find((candidate) => candidate.clipId === line.clipId);
    assert.equal(clip?.text, line.text, `${line.clipId} has no matching recording`);
    assert.equal(clip?.speaker, 'GUIDE');
    assert.equal(clip?.voice, 'Fenrir');
    assert.equal(audioFileBySlug.get(line.clipId), `${packagedAssets.root}audio/${clip.fileName}`);
  }
  const metadataByClipId = new Map(
    narrationMetadata.clips.map((clip) => [clip.clipId, clip]),
  );
  const normalizedText = (text: string) =>
    text.replaceAll('\n', ' ').replace(/\s+/g, ' ').trim();
  for (const [clipId, utterance] of Object.entries(
    hanselGretelPresentation.utteranceByClipId,
  )) {
    if (
      utterance.text.includes('{child_name}') ||
      utterance.text.includes('{child_call}')
    ) {
      continue;
    }
    const metadataClip = metadataByClipId.get(clipId);
    assert.ok(metadataClip, `${clipId} is missing fixed narration metadata`);
    assert.equal(
      metadataClip.text,
      normalizedText(utterance.text),
      `${clipId} narration text does not match its runtime caption`,
    );
    assert.equal(
      audioFileBySlug.get(clipId),
      `assets/story/hansel-gretel/audio/${metadataClip.fileName}`,
      `${clipId} points to a different narration file`,
    );
  }
  assert.equal(branchInteractionEntries.length, hanselGretelManifest.fallbackFamilies.length);
  assert.ok(
    branchInteractionEntries.every((entry) =>
      narrationMetadata.clips.some(
        (clip) =>
          clip.clipId === entry.audioId &&
          clip.speaker === 'GRETEL' &&
          clip.voice === 'Leda' &&
          clip.text === entry.text,
      ),
    ),
  );
  // The mp3 originals are not on disk any more (bucket-only), so instead of stat-ing files we
  // assert that every clip the metadata knows about is registered in assets.json - that is what
  // the runtime and the upload script actually read.
  const packagedAudioFiles = new Set(audioFileBySlug.values());
  for (const clip of narrationMetadata.clips) {
    assert.ok(
      packagedAudioFiles.has(`assets/story/hansel-gretel/audio/${clip.fileName}`),
      `${clip.clipId} (${clip.fileName}) is in fixed-narration-metadata.json but not in assets.json`,
    );
  }
  assert.equal(narrationMetadata.castVersion, 'hg-gemini-tts-cast-v3-qdori-guide-v1-qdori-all-fenrir-v1');
  const expectedVoiceBySpeaker = {
    NARRATOR: 'Fenrir',
    GUIDE: 'Fenrir',
    HANSEL: 'Fenrir',
    GRETEL: 'Leda',
    FATHER: 'Charon',
    STEPMOTHER: 'Kore',
    OLD_WOMAN: 'Gacrux',
    WITCH: 'Gacrux',
  };
  assert.ok(
    narrationMetadata.clips.every(
      (clip) => expectedVoiceBySpeaker[clip.speaker] === clip.voice,
    ),
    'at least one fixed clip does not match the locked speaker voice',
  );
  assert.equal(
    narrationMetadata.clips.some((clip) => clip.voice === 'Orus'),
    false,
  );
  assert.ok(
    hanselGretelPresentation.scenes
      .flatMap((scene) => scene.segments)
      .filter(
        (segment) =>
          segment.kind === 'utterance' &&
          (segment.role === 'DIALOGUE' ||
            segment.role.startsWith('QUESTION_INVITE:')),
      )
      .every((segment) => segment.speaker !== 'NARRATOR'),
    'character dialogue or question invite is tagged as narrator',
  );
});

test('visual states chain from one picture to the next across the whole book', () => {
  const visuals = hanselGretelPresentation.scenes.flatMap((scene) => scene.visuals);
  for (let index = 1; index < visuals.length; index += 1) {
    assert.equal(visuals[index - 1].exitState, visuals[index].entryState, `${visuals[index - 1].id} -> ${visuals[index].id}`);
  }
  const byAsset = Object.fromEntries(visuals.map((visual) => [visual.assetId, visual]));
  assert.ok(byAsset['p32-waterway-obstacle'].characters.includes('WHITE_DUCK'));
  assert.ok(byAsset['p36-father-runs-home'].characters.includes('FATHER'));
  assert.ok(visuals.every((visual) => !/twig|ledger|evidence|pebble-and-feather/.test(visual.requiredAction)));
});
