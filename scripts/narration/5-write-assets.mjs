// 5단계: clips-split.json으로 audio/fixed-narration-metadata.json을 쓰고 assets.json의 NARRATION 기록을 바꾼다.
// 그림 기록(SCENE_ART, BRANCH_ART)은 그대로 둔다. integrity는 비워 두고 끝에 content:fix가 다시 계산한다.
// 사용: node scripts/narration/5-write-assets.mjs --story <slug> --out <작업 폴더> [--method "<설명>"]
// 다음: npm run content:fix && npm run content:validate
import { readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { TTS_MODEL, loadStory, parseArgs, readJson } from './common.mjs';

const options = parseArgs();
const { pkgDir, story, cast, audioDir, sourceDigest } = loadStory(options.story);
const clips = readJson(join(options.out, 'clips-split.json'));
const missing = clips.filter((clip) => !clip.fileName);
if (missing.length > 0) throw new Error(`fileName 없는 줄: ${missing.map((clip) => clip.clipId).join(', ')} (3단계 먼저)`);

const DEFAULT_METHOD = 'speaker-continuous-take-split: 화자마다 줄을 한 번에 이어 읽게 하고, 받아 적기 경계 근처 무음 한가운데서 잘랐다. -17 LUFS, 24kHz mono 96k mp3.';
const metadata = {
  contentVersion: story.contentVersion,
  model: TTS_MODEL,
  castVersion: cast.castVersion,
  sourceDigest,
  method: options.method ?? DEFAULT_METHOD,
  clips: clips.map((clip) => {
    const voice = cast.speakers[clip.speaker];
    return {
      clipId: clip.clipId,
      sceneId: clip.sceneId,
      speaker: clip.speaker,
      text: clip.text,
      fileName: clip.fileName,
      model: TTS_MODEL,
      voice: voice.voice,
      castVersion: cast.castVersion,
      performanceProfile: voice.profile,
      byteSize: clip.byteSize,
    };
  }),
};
writeFileSync(join(audioDir, 'fixed-narration-metadata.json'), `${JSON.stringify(metadata, null, 2)}\n`);

const assetsPath = join(pkgDir, 'assets.json');
const assets = readJson(assetsPath);
const kept = assets.assets.filter((record) => record.category !== 'NARRATION');
const narration = clips.map((clip) => ({ slug: clip.clipId, category: 'NARRATION', file: `audio/${clip.fileName}`, integrity: '' }));
assets.assets = [...kept, ...narration];
writeFileSync(assetsPath, `${JSON.stringify(assets, null, 2)}\n`);

// 쓰이지 않는 mp3(대사가 바뀌어 이름이 달라진 옛 파일)는 알려만 준다. 지우지는 않는다.
const used = new Set(clips.map((clip) => clip.fileName));
const stale = readdirSync(audioDir).filter((name) => name.endsWith('.mp3') && !used.has(name));
console.log(`metadata clips=${clips.length}, assets NARRATION=${narration.length}, 그림 기록 유지=${kept.length}`);
if (stale.length > 0) console.log(`쓰이지 않는 mp3 ${stale.length}개: ${stale.join(', ')}`);
